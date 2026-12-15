import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDoc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { INDIVIDUAL_TENANT_ID } from './data/defaultState';
import { AccessSessionInfo } from './types/barber';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const OWNER_ADMIN_EMAIL = 'fernandobatistasena@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogleAdmin(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function resolveFirebaseAccess(
  user: User | null
): Promise<AccessSessionInfo | null> {
  if (!user || !user.emailVerified || !user.email) return null;
  const emailLower = user.email.trim().toLowerCase();

  if (emailLower === OWNER_ADMIN_EMAIL) {
    return {
      role: 'master',
      companyId: INDIVIDUAL_TENANT_ID,
      companyName: 'Meu Ambiente Pessoal (Master)',
      email: emailLower,
      name: user.displayName || 'Proprietário Master',
    };
  }

  try {
    const accessDoc = await getDoc(doc(db, 'access_users', emailLower));
    if (accessDoc.exists()) {
      const d = accessDoc.data();
      return {
        role: d.role === 'principal' ? 'principal' : 'secundario',
        companyId: String(d.companyId || INDIVIDUAL_TENANT_ID),
        companyName: String(d.companyName || 'Empresa'),
        email: emailLower,
        name: String(d.name || user.displayName || emailLower),
      };
    }

    const legacyAdminDoc = await getDoc(doc(db, 'admins', user.uid));
    if (legacyAdminDoc.exists()) {
      return {
        role: 'secundario',
        companyId: INDIVIDUAL_TENANT_ID,
        companyName: 'Meu Ambiente Pessoal',
        email: emailLower,
        name: user.displayName || emailLower,
      };
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `access_users/${emailLower}`);
  }
}

export async function checkIsFirebaseAdmin(user: User | null): Promise<boolean> {
  const access = await resolveFirebaseAccess(user);
  return access !== null;
}

export function getSlotDocId(barberId: string, date: string, time: string): string {
  return `${barberId}_${date}_${time.replace(':', '-')}`;
}
