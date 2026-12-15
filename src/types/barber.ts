export interface DayHours {
  day: string;
  open: boolean;
  start: string;
  end: string;
  lunchStart: string;
  lunchEnd: string;
}

export interface ShopSettings {
  name: string;
  slogan: string;
  phone: string;
  logo: string;
  cep: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  mapsUrl: string;
  adminUser: string;
  adminPass: string;
  hours: DayHours[];
}

export interface ServiceItem {
  id: string;
  name: string;
  price: number;
  duration: number;
  desc: string;
}

export interface BarberItem {
  id: string;
  name: string;
  role: string;
  commission: number;
  active: boolean;
}

export interface ClientItem {
  id: string;
  name: string;
  phone: string;
  visits: number;
  lastVisit: string;
}

export type AppointmentStatus =
  | 'Aguardando'
  | 'Confirmado'
  | 'Em Atendimento'
  | 'Concluído'
  | 'Cancelado';
export type PaymentMethod =
  | 'PIX'
  | 'Cartão Débito'
  | 'Cartão Crédito'
  | 'Dinheiro'
  | 'Pix'
  | 'Cartão';

export interface AppointmentItem {
  id: string;
  clientId: string;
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
  status: AppointmentStatus;
  payment: PaymentMethod;
  duration?: number;
  bankAccountId?: string;
  bankAccountName?: string;
}

export type AbsencePeriodType =
  | 'Dia Inteiro'
  | 'Manhã'
  | 'Tarde'
  | 'Noite'
  | 'Horário Personalizado';

export interface BarberAbsenceItem {
  id: string;
  barberId: string;
  barberName: string;
  startDate: string;
  endDate: string;
  periodType: AbsencePeriodType;
  startTime: string;
  endTime: string;
  reason: string;
}

export type BankAccountType = 'Conta Corrente' | 'Dinheiro / Caixa';

export interface BankAccountItem {
  id: string;
  name: string;
  type: BankAccountType;
  balance: number;
}

export type ExpenseCategory = string;

export type ExpenseStatus = 'Pendente' | 'Pago';

export interface ExpenseItem {
  id: string;
  description: string;
  category: ExpenseCategory;
  amount: number;
  dueDate: string;
  status: ExpenseStatus;
  paidDate?: string;
  bankAccountId?: string;
  bankAccountName?: string;
  notes?: string;
}

export type FinancialEntryType = 'Entrada' | 'Saída';

export interface FinancialEntryItem {
  id: string;
  type: FinancialEntryType;
  description: string;
  category: string;
  amount: number;
  date: string;
  payment: PaymentMethod;
  bankAccountId: string;
  bankAccountName: string;
  notes?: string;
}

export type CategoryKind = 'Receita' | 'Despesa';

export interface AppState {
  settings: ShopSettings;
  services: ServiceItem[];
  barbers: BarberItem[];
  clients: ClientItem[];
  appointments: AppointmentItem[];
  absences: BarberAbsenceItem[];
  bankAccounts: BankAccountItem[];
  expenses: ExpenseItem[];
  expenseCategories: string[];
  incomeCategories: string[];
  financialEntries: FinancialEntryItem[];
}

export interface BookingDraft {
  service: ServiceItem | null;
  barber: BarberItem | null;
  date: string;
  time: string | null;
}

export type AdminTab =
  | 'dashboard'
  | 'agenda'
  | 'servicos'
  | 'equipe'
  | 'ausencias'
  | 'clientes'
  | 'financeiro'
  | 'empresas'
  | 'configuracoes';

export type CompanyUserRole = 'principal' | 'secundario';
export type UserAccessRole = 'master' | CompanyUserRole;

export interface CompanyItem {
  id: string;
  name: string;
  ownerEmail?: string;
  ownerName?: string;
}

export interface CompanyAccessUser {
  id: string;
  email: string;
  name: string;
  companyId: string;
  companyName: string;
  role: CompanyUserRole;
  createdBy?: string;
}

export interface AccessSessionInfo {
  role: UserAccessRole;
  companyId: string;
  companyName: string;
  email: string;
  name: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error';
}
