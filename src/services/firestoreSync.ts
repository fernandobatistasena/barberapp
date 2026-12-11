import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { db, getSlotDocId, handleFirestoreError, OperationType } from '../firebase';
import {
  AppState,
  AppointmentItem,
  AppointmentStatus,
  BankAccountItem,
  BarberItem,
  ClientItem,
  ExpenseItem,
  FinancialEntryItem,
  ServiceItem,
  ShopSettings,
} from '../types/barber';
import { roundCurrency } from '../data/defaultState';

export interface BusySlotItem {
  id: string;
  barberId: string;
  date: string;
  time: string;
  status: 'Confirmado' | 'Em Atendimento' | 'Concluído';
}

export interface PublicBookingDoc {
  id: string;
  clientName: string;
  clientPhone: string;
  serviceId: string;
  serviceName: string;
  price: number;
  barberId: string;
  barberName: string;
  date: string;
  time: string;
  notes?: string;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export function sanitizeFirestoreId(rawId: string, prefix = 'id'): string {
  const cleaned = String(rawId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  if (cleaned && VALID_ID_REGEX.test(cleaned)) return cleaned;
  return `${prefix}_${Date.now()}`;
}

function clampStr(val: string | undefined, max: number): string {
  return String(val ?? '').slice(0, max);
}

function sanitizeDateStr(val: string | undefined): string {
  const str = String(val ?? '').slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  return new Date().toISOString().split('T')[0];
}

function sanitizeTimeStr(val: string | undefined): string {
  const str = String(val ?? '').slice(0, 5);
  if (/^\d{2}:\d{2}$/.test(str)) return str;
  return '09:00';
}

export function serializeShopPublic(settings: ShopSettings) {
  return {
    name: clampStr(settings.name.trim() || 'FSena Barber', 120),
    slogan: clampStr(settings.slogan, 240),
    phone: clampStr(settings.phone, 30),
    logo: clampStr(settings.logo, 400000),
    cep: clampStr(settings.cep, 20),
    street: clampStr(settings.street, 160),
    number: clampStr(settings.number, 30),
    neighborhood: clampStr(settings.neighborhood, 120),
    city: clampStr(settings.city, 120),
    state: clampStr(settings.state, 10),
    mapsUrl: clampStr(settings.mapsUrl, 500),
    hours: Array.isArray(settings.hours) ? settings.hours.slice(0, 7) : [],
    initialized: true,
    updatedAt: serverTimestamp(),
  };
}

export function serializeShopPrivate(
  settings: ShopSettings,
  expenseCategories: string[],
  incomeCategories: string[]
) {
  const expCats = expenseCategories.filter((c) => c.trim()).slice(0, 60);
  const incCats = incomeCategories.filter((c) => c.trim()).slice(0, 60);
  return {
    adminUser: clampStr(settings.adminUser.trim() || 'admin', 80),
    adminPass: clampStr(settings.adminPass || '1234', 80),
    expenseCategories: expCats.length > 0 ? expCats : ['Outros'],
    incomeCategories: incCats.length > 0 ? incCats : ['Receita Diversa'],
    updatedAt: serverTimestamp(),
  };
}

export function serializeService(s: ServiceItem) {
  const id = sanitizeFirestoreId(s.id, 's');
  return {
    id,
    name: clampStr(s.name.trim() || 'Serviço', 120),
    price: Math.min(100000, Math.max(0, roundCurrency(Number(s.price) || 0))),
    duration: Math.min(600, Math.max(5, Math.round(Number(s.duration) || 30))),
    desc: clampStr(s.desc, 400),
    updatedAt: serverTimestamp(),
  };
}

export function serializeBarber(b: BarberItem) {
  const id = sanitizeFirestoreId(b.id, 'b');
  return {
    id,
    name: clampStr(b.name.trim() || 'Barbeiro', 120),
    role: clampStr(b.role, 120),
    commission: Math.min(100, Math.max(0, Number(b.commission) || 0)),
    active: Boolean(b.active),
    updatedAt: serverTimestamp(),
  };
}

export function serializeClient(c: ClientItem) {
  const id = sanitizeFirestoreId(c.id, 'c');
  return {
    id,
    name: clampStr(c.name.trim() || 'Cliente', 120),
    phone: clampStr(c.phone.trim() || 'Não informado', 30),
    visits: Math.min(100000, Math.max(0, Math.round(Number(c.visits) || 0))),
    lastVisit: clampStr(c.lastVisit, 20),
    updatedAt: serverTimestamp(),
  };
}

export function serializeAppointment(a: AppointmentItem) {
  const id = sanitizeFirestoreId(a.id, 'a');
  const docData: Record<string, unknown> = {
    id,
    clientId: sanitizeFirestoreId(a.clientId, 'c'),
    clientName: clampStr(a.clientName.trim() || 'Cliente', 120),
    clientPhone: clampStr(a.clientPhone.trim() || 'Não informado', 30),
    serviceId: sanitizeFirestoreId(a.serviceId, 's'),
    serviceName: clampStr(a.serviceName.trim() || 'Serviço', 120),
    price: Math.min(100000, Math.max(0, roundCurrency(Number(a.price) || 0))),
    barberId: sanitizeFirestoreId(a.barberId, 'b'),
    barberName: clampStr(a.barberName.trim() || 'Barbeiro', 120),
    date: sanitizeDateStr(a.date),
    time: sanitizeTimeStr(a.time),
    status: a.status,
    payment: a.payment || 'PIX',
    updatedAt: serverTimestamp(),
  };
  if (a.notes && a.notes.trim()) {
    docData.notes = clampStr(a.notes.trim(), 500);
  }
  if (a.bankAccountId && a.bankAccountId.trim()) {
    docData.bankAccountId = sanitizeFirestoreId(a.bankAccountId, 'bk');
  }
  if (a.bankAccountName && a.bankAccountName.trim()) {
    docData.bankAccountName = clampStr(a.bankAccountName.trim(), 120);
  }
  return docData;
}

export function serializeBankAccount(bk: BankAccountItem) {
  const id = sanitizeFirestoreId(bk.id, 'bk');
  return {
    id,
    name: clampStr(bk.name.trim() || 'Conta', 120),
    type: bk.type === 'Dinheiro / Caixa' ? 'Dinheiro / Caixa' : 'Conta Corrente',
    balance: Math.min(100000000, Math.max(-10000000, roundCurrency(Number(bk.balance) || 0))),
    updatedAt: serverTimestamp(),
  };
}

export function serializeExpense(exp: ExpenseItem) {
  const id = sanitizeFirestoreId(exp.id, 'ex');
  const docData: Record<string, unknown> = {
    id,
    description: clampStr(exp.description.trim() || 'Conta a pagar', 200),
    category: clampStr(exp.category.trim() || 'Outros', 100),
    amount: Math.min(10000000, Math.max(0.01, roundCurrency(Number(exp.amount) || 0.01))),
    dueDate: sanitizeDateStr(exp.dueDate),
    status: exp.status === 'Pago' ? 'Pago' : 'Pendente',
    updatedAt: serverTimestamp(),
  };
  if (exp.paidDate && exp.status === 'Pago') {
    docData.paidDate = sanitizeDateStr(exp.paidDate);
  }
  if (exp.bankAccountId && exp.status === 'Pago') {
    docData.bankAccountId = sanitizeFirestoreId(exp.bankAccountId, 'bk');
  }
  if (exp.bankAccountName && exp.status === 'Pago') {
    docData.bankAccountName = clampStr(exp.bankAccountName.trim(), 120);
  }
  if (exp.notes && exp.notes.trim()) {
    docData.notes = clampStr(exp.notes.trim(), 500);
  }
  return docData;
}

export function serializeFinancialEntry(entry: FinancialEntryItem) {
  const id = sanitizeFirestoreId(entry.id, 'fe');
  const docData: Record<string, unknown> = {
    id,
    type: entry.type === 'Saída' ? 'Saída' : 'Entrada',
    description: clampStr(entry.description.trim() || 'Lançamento', 200),
    category: clampStr(entry.category.trim() || 'Outros', 100),
    amount: Math.min(10000000, Math.max(0.01, roundCurrency(Number(entry.amount) || 0.01))),
    date: sanitizeDateStr(entry.date),
    payment: entry.payment || 'PIX',
    bankAccountId: sanitizeFirestoreId(entry.bankAccountId, 'bk'),
    bankAccountName: clampStr(entry.bankAccountName.trim() || 'Conta', 120),
    updatedAt: serverTimestamp(),
  };
  if (entry.notes && entry.notes.trim()) {
    docData.notes = clampStr(entry.notes.trim(), 500);
  }
  return docData;
}

type BatchOp =
  | { type: 'set'; path: string; data: Record<string, unknown> }
  | { type: 'delete'; path: string };

export async function commitOperationsInBatches(ops: BatchOp[]): Promise<void> {
  if (ops.length === 0) return;
  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((op) => {
      const segments = op.path.split('/');
      const ref = doc(db, segments[0], segments[1]);
      if (op.type === 'set') {
        batch.set(ref, op.data);
      } else {
        batch.delete(ref);
      }
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, chunk[0]?.path || null);
    }
  }
}

export async function checkCloudInitialized(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'shop_public', 'info'));
    return snap.exists() && snap.data()?.initialized === true;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'shop_public/info');
  }
}

export async function seedCloudFromState(state: AppState): Promise<void> {
  const ops: BatchOp[] = [];

  ops.push({
    type: 'set',
    path: 'shop_public/info',
    data: serializeShopPublic(state.settings),
  });

  ops.push({
    type: 'set',
    path: 'shop_private/config',
    data: serializeShopPrivate(
      state.settings,
      state.expenseCategories,
      state.incomeCategories
    ),
  });

  state.services.forEach((s) => {
    const data = serializeService(s);
    ops.push({ type: 'set', path: `services/${data.id}`, data });
  });

  state.barbers.forEach((b) => {
    const data = serializeBarber(b);
    ops.push({ type: 'set', path: `barbers/${data.id}`, data });
  });

  state.clients.forEach((c) => {
    const data = serializeClient(c);
    ops.push({ type: 'set', path: `clients/${data.id}`, data });
  });

  state.appointments.forEach((a) => {
    const data = serializeAppointment(a);
    ops.push({ type: 'set', path: `appointments/${data.id}`, data });
    if (a.status !== 'Cancelado') {
      const slotId = getSlotDocId(String(data.barberId), String(data.date), String(data.time));
      ops.push({
        type: 'set',
        path: `busy_slots/${slotId}`,
        data: {
          barberId: data.barberId,
          date: data.date,
          time: data.time,
          status: a.status,
          createdAt: serverTimestamp(),
        },
      });
    }
  });

  state.bankAccounts.forEach((bk) => {
    const data = serializeBankAccount(bk);
    ops.push({ type: 'set', path: `bank_accounts/${data.id}`, data });
  });

  state.expenses.forEach((exp) => {
    const data = serializeExpense(exp);
    ops.push({ type: 'set', path: `expenses/${data.id}`, data });
  });

  state.financialEntries.forEach((entry) => {
    const data = serializeFinancialEntry(entry);
    ops.push({ type: 'set', path: `financial_entries/${data.id}`, data });
  });

  await commitOperationsInBatches(ops);
}

export async function syncBusySlot(
  barberId: string,
  date: string,
  time: string,
  status: AppointmentStatus
): Promise<void> {
  const safeBarberId = sanitizeFirestoreId(barberId, 'b');
  const safeDate = sanitizeDateStr(date);
  const safeTime = sanitizeTimeStr(time);
  const slotId = getSlotDocId(safeBarberId, safeDate, safeTime);
  const slotRef = doc(db, 'busy_slots', slotId);

  if (status === 'Cancelado') {
    try {
      await deleteDoc(slotRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `busy_slots/${slotId}`);
    }
    return;
  }

  try {
    const existingSnap = await getDoc(slotRef);
    if (existingSnap.exists()) {
      await updateDoc(slotRef, {
        barberId: safeBarberId,
        date: safeDate,
        time: safeTime,
        status,
      });
    } else {
      await setDoc(slotRef, {
        barberId: safeBarberId,
        date: safeDate,
        time: safeTime,
        status,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `busy_slots/${slotId}`);
  }
}

export async function submitPublicBookingToCloud(params: {
  bookingId: string;
  clientName: string;
  clientPhone: string;
  notes: string;
  service: ServiceItem;
  barber: BarberItem;
  date: string;
  time: string;
}): Promise<void> {
  const bookingId = sanitizeFirestoreId(params.bookingId, 'pb');
  const serviceId = sanitizeFirestoreId(params.service.id, 's');
  const barberId = sanitizeFirestoreId(params.barber.id, 'b');
  const date = sanitizeDateStr(params.date);
  const time = sanitizeTimeStr(params.time);
  const slotId = getSlotDocId(barberId, date, time);

  const bookingPayload: Record<string, unknown> = {
    id: bookingId,
    clientName: clampStr(params.clientName.trim() || 'Cliente', 120),
    clientPhone: clampStr(params.clientPhone.trim() || 'Não informado', 30),
    serviceId,
    serviceName: clampStr(params.service.name.trim() || 'Serviço', 120),
    price: Math.min(100000, Math.max(0, roundCurrency(Number(params.service.price) || 0))),
    barberId,
    barberName: clampStr(params.barber.name.trim() || 'Barbeiro', 120),
    date,
    time,
    createdAt: serverTimestamp(),
  };
  if (params.notes && params.notes.trim()) {
    bookingPayload.notes = clampStr(params.notes.trim(), 500);
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'public_bookings', bookingId), bookingPayload);
  batch.set(doc(db, 'busy_slots', slotId), {
    barberId,
    date,
    time,
    status: 'Confirmado',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `public_bookings/${bookingId}`);
  }
}

export async function writeSingleDoc(path: string, data: Record<string, unknown>): Promise<void> {
  const [col, docId] = path.split('/');
  try {
    await setDoc(doc(db, col, docId), data);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSingleDoc(path: string): Promise<void> {
  const [col, docId] = path.split('/');
  try {
    await deleteDoc(doc(db, col, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribePublicCloudData(callbacks: {
  onShopPublic: (publicData: Partial<ShopSettings> | null, initialized: boolean) => void;
  onServices: (services: ServiceItem[]) => void;
  onBarbers: (barbers: BarberItem[]) => void;
  onBusySlots: (slots: BusySlotItem[]) => void;
}): Unsubscribe {
  const unsubShop = onSnapshot(
    doc(db, 'shop_public', 'info'),
    (snap) => {
      if (!snap.exists()) {
        callbacks.onShopPublic(null, false);
        return;
      }
      const d = snap.data();
      callbacks.onShopPublic(
        {
          name: String(d.name || 'FSena Barber'),
          slogan: String(d.slogan || ''),
          phone: String(d.phone || ''),
          logo: String(d.logo || ''),
          cep: String(d.cep || ''),
          street: String(d.street || ''),
          number: String(d.number || ''),
          neighborhood: String(d.neighborhood || ''),
          city: String(d.city || ''),
          state: String(d.state || ''),
          mapsUrl: String(d.mapsUrl || ''),
          hours: Array.isArray(d.hours) ? d.hours : [],
        },
        Boolean(d.initialized)
      );
    },
    (error) => handleFirestoreError(error, OperationType.GET, 'shop_public/info')
  );

  const unsubServices = onSnapshot(
    query(collection(db, 'services'), where('price', '>=', 0), limit(100)),
    (snap) => {
      const items: ServiceItem[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          name: String(d.name || ''),
          price: Number(d.price) || 0,
          duration: Number(d.duration) || 30,
          desc: String(d.desc || ''),
        };
      });
      callbacks.onServices(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'services')
  );

  const unsubBarbers = onSnapshot(
    query(collection(db, 'barbers'), where('active', '==', true), limit(100)),
    (snap) => {
      const items: BarberItem[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          name: String(d.name || ''),
          role: String(d.role || ''),
          commission: Number(d.commission) || 0,
          active: Boolean(d.active),
        };
      });
      callbacks.onBarbers(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'barbers')
  );

  const unsubBusySlots = onSnapshot(
    query(
      collection(db, 'busy_slots'),
      where('status', 'in', ['Confirmado', 'Em Atendimento', 'Concluído']),
      limit(500)
    ),
    (snap) => {
      const items: BusySlotItem[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          barberId: String(d.barberId || ''),
          date: String(d.date || ''),
          time: String(d.time || ''),
          status: (d.status as BusySlotItem['status']) || 'Confirmado',
        };
      });
      callbacks.onBusySlots(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'busy_slots')
  );

  return () => {
    unsubShop();
    unsubServices();
    unsubBarbers();
    unsubBusySlots();
  };
}

export function subscribeAdminCloudData(callbacks: {
  onShopPrivate: (data: {
    adminUser: string;
    adminPass: string;
    expenseCategories: string[];
    incomeCategories: string[];
  }) => void;
  onAllBarbers: (barbers: BarberItem[]) => void;
  onClients: (clients: ClientItem[]) => void;
  onAppointments: (appointments: AppointmentItem[]) => void;
  onBankAccounts: (accounts: BankAccountItem[]) => void;
  onExpenses: (expenses: ExpenseItem[]) => void;
  onFinancialEntries: (entries: FinancialEntryItem[]) => void;
  onPublicBookings: (bookings: PublicBookingDoc[]) => void;
}): Unsubscribe {
  const unsubPrivate = onSnapshot(
    doc(db, 'shop_private', 'config'),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      callbacks.onShopPrivate({
        adminUser: String(d.adminUser || 'admin'),
        adminPass: String(d.adminPass || '1234'),
        expenseCategories: Array.isArray(d.expenseCategories) ? d.expenseCategories : [],
        incomeCategories: Array.isArray(d.incomeCategories) ? d.incomeCategories : [],
      });
    },
    (error) => handleFirestoreError(error, OperationType.GET, 'shop_private/config')
  );

  const unsubAllBarbers = onSnapshot(
    query(collection(db, 'barbers'), limit(100)),
    (snap) => {
      const items: BarberItem[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          name: String(d.name || ''),
          role: String(d.role || ''),
          commission: Number(d.commission) || 0,
          active: Boolean(d.active),
        };
      });
      callbacks.onAllBarbers(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'barbers')
  );

  const unsubClients = onSnapshot(
    query(collection(db, 'clients'), limit(500)),
    (snap) => {
      const items: ClientItem[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          name: String(d.name || ''),
          phone: String(d.phone || ''),
          visits: Number(d.visits) || 0,
          lastVisit: String(d.lastVisit || ''),
        };
      });
      callbacks.onClients(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'clients')
  );

  const unsubAppointments = onSnapshot(
    query(collection(db, 'appointments'), limit(500)),
    (snap) => {
      const items: AppointmentItem[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          clientId: String(d.clientId || ''),
          clientName: String(d.clientName || ''),
          clientPhone: String(d.clientPhone || ''),
          serviceId: String(d.serviceId || ''),
          serviceName: String(d.serviceName || ''),
          price: Number(d.price) || 0,
          barberId: String(d.barberId || ''),
          barberName: String(d.barberName || ''),
          date: String(d.date || ''),
          time: String(d.time || ''),
          notes: typeof d.notes === 'string' ? d.notes : undefined,
          status: d.status as AppointmentItem['status'],
          payment: d.payment as AppointmentItem['payment'],
          bankAccountId: typeof d.bankAccountId === 'string' ? d.bankAccountId : undefined,
          bankAccountName: typeof d.bankAccountName === 'string' ? d.bankAccountName : undefined,
        };
      });
      callbacks.onAppointments(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'appointments')
  );

  const unsubAccounts = onSnapshot(
    query(collection(db, 'bank_accounts'), limit(100)),
    (snap) => {
      const items: BankAccountItem[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          name: String(d.name || ''),
          type:
            d.type === 'Dinheiro / Caixa' ? 'Dinheiro / Caixa' : 'Conta Corrente',
          balance: Number(d.balance) || 0,
        };
      });
      callbacks.onBankAccounts(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'bank_accounts')
  );

  const unsubExpenses = onSnapshot(
    query(collection(db, 'expenses'), limit(500)),
    (snap) => {
      const items: ExpenseItem[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          description: String(d.description || ''),
          category: String(d.category || 'Outros'),
          amount: Number(d.amount) || 0,
          dueDate: String(d.dueDate || ''),
          status: d.status === 'Pago' ? 'Pago' : 'Pendente',
          paidDate: typeof d.paidDate === 'string' ? d.paidDate : undefined,
          bankAccountId: typeof d.bankAccountId === 'string' ? d.bankAccountId : undefined,
          bankAccountName: typeof d.bankAccountName === 'string' ? d.bankAccountName : undefined,
          notes: typeof d.notes === 'string' ? d.notes : undefined,
        };
      });
      callbacks.onExpenses(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'expenses')
  );

  const unsubEntries = onSnapshot(
    query(collection(db, 'financial_entries'), limit(500)),
    (snap) => {
      const items: FinancialEntryItem[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          type: d.type === 'Saída' ? 'Saída' : 'Entrada',
          description: String(d.description || ''),
          category: String(d.category || 'Outros'),
          amount: Number(d.amount) || 0,
          date: String(d.date || ''),
          payment: d.payment as FinancialEntryItem['payment'],
          bankAccountId: String(d.bankAccountId || ''),
          bankAccountName: String(d.bankAccountName || ''),
          notes: typeof d.notes === 'string' ? d.notes : undefined,
        };
      });
      callbacks.onFinancialEntries(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'financial_entries')
  );

  const unsubPublicBookings = onSnapshot(
    query(collection(db, 'public_bookings'), limit(100)),
    (snap) => {
      const items: PublicBookingDoc[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          clientName: String(d.clientName || ''),
          clientPhone: String(d.clientPhone || ''),
          serviceId: String(d.serviceId || ''),
          serviceName: String(d.serviceName || ''),
          price: Number(d.price) || 0,
          barberId: String(d.barberId || ''),
          barberName: String(d.barberName || ''),
          date: String(d.date || ''),
          time: String(d.time || ''),
          notes: typeof d.notes === 'string' ? d.notes : undefined,
        };
      });
      callbacks.onPublicBookings(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'public_bookings')
  );

  return () => {
    unsubPrivate();
    unsubAllBarbers();
    unsubClients();
    unsubAppointments();
    unsubAccounts();
    unsubExpenses();
    unsubEntries();
    unsubPublicBookings();
  };
}
