import { AppState, BankAccountItem, ExpenseItem } from '../types/barber';

export const STORAGE_KEY = 'fsena_barber_app_v2';
export const AUTH_KEY = 'fsena_admin_auth';
export const INDIVIDUAL_TENANT_ID = 'individual';

export function getTenantStorageKey(tenantId: string): string {
  if (!tenantId || tenantId === INDIVIDUAL_TENANT_ID) return STORAGE_KEY;
  return `${STORAGE_KEY}__${tenantId}`;
}

export function getTodayStr(): string {
  return new Date().toISOString().split('T')[0];
}

export const safeStorage = (() => {
  const mem: Record<string, string> = {};
  return {
    get(key: string): string | null {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return mem[key] ?? null;
      }
    },
    set(key: string, val: string): void {
      try {
        window.localStorage.setItem(key, val);
      } catch {
        mem[key] = val;
      }
    },
    remove(key: string): void {
      try {
        window.localStorage.removeItem(key);
      } catch {
        delete mem[key];
      }
    },
  };
})();

export const safeSession = (() => {
  const mem: Record<string, string> = {};
  return {
    get(key: string): string | null {
      try {
        return window.sessionStorage.getItem(key);
      } catch {
        return mem[key] ?? null;
      }
    },
    set(key: string, val: string): void {
      try {
        window.sessionStorage.setItem(key, val);
      } catch {
        mem[key] = val;
      }
    },
    remove(key: string): void {
      try {
        window.sessionStorage.removeItem(key);
      } catch {
        delete mem[key];
      }
    },
  };
})();

export function getDefaultBankAccounts(): BankAccountItem[] {
  return [
    {
      id: 'bk1',
      name: 'Caixa da Barbearia',
      type: 'Dinheiro / Caixa',
      balance: 250,
    },
    {
      id: 'bk2',
      name: 'Nubank',
      type: 'Conta Corrente',
      balance: 1480,
    },
  ];
}

export function getDefaultExpenseCategories(): string[] {
  return [
    'Aluguel',
    'Energia / Água / Internet',
    'Produtos / Estoque',
    'Manutenção',
    'Impostos',
    'Comissões / Pessoal',
    'Outros',
  ];
}

export function getDefaultIncomeCategories(): string[] {
  return [
    'Venda de Produtos',
    'Serviço Extra',
    'Aporte / Depósito',
    'Receita Diversa',
  ];
}

export function getDefaultExpenses(todayStr: string): ExpenseItem[] {
  return [
    {
      id: 'ex1',
      description: 'Aluguel do Salão',
      category: 'Aluguel',
      amount: 1200,
      dueDate: todayStr,
      status: 'Pendente',
      notes: 'Vencimento mensal do imóvel',
    },
    {
      id: 'ex2',
      description: 'Reposição de Lâminas e Pomadas',
      category: 'Produtos / Estoque',
      amount: 185,
      dueDate: todayStr,
      status: 'Pago',
      paidDate: todayStr,
      bankAccountId: 'bk2',
      bankAccountName: 'Nubank',
      notes: 'Fornecedor local',
    },
  ];
}

export function createDefaultState(): AppState {
  const todayStr = getTodayStr();
  return {
    settings: {
      name: 'FSena Barber',
      slogan: 'Cortes clássicos, degradê e barboterapia premium',
      phone: '5538999999999',
      logo: '',
      cep: '39400-000',
      street: 'Av. Deputado Esteves Rodrigues',
      number: '1250',
      neighborhood: 'Centro',
      city: 'Montes Claros',
      state: 'MG',
      mapsUrl: '',
      adminUser: 'admin',
      adminPass: '1234',
      hours: [
        { day: 'Domingo', open: false, start: '09:00', end: '14:00', lunchStart: '', lunchEnd: '' },
        { day: 'Segunda-feira', open: true, start: '09:00', end: '19:00', lunchStart: '12:00', lunchEnd: '13:00' },
        { day: 'Terça-feira', open: true, start: '09:00', end: '19:00', lunchStart: '12:00', lunchEnd: '13:00' },
        { day: 'Quarta-feira', open: true, start: '09:00', end: '19:00', lunchStart: '12:00', lunchEnd: '13:00' },
        { day: 'Quinta-feira', open: true, start: '09:00', end: '20:00', lunchStart: '12:00', lunchEnd: '13:00' },
        { day: 'Sexta-feira', open: true, start: '09:00', end: '20:00', lunchStart: '12:00', lunchEnd: '13:00' },
        { day: 'Sábado', open: true, start: '08:00', end: '18:00', lunchStart: '12:00', lunchEnd: '13:00' },
      ],
    },
    services: [
      { id: 's1', name: 'Corte Degradê / Social', price: 40, duration: 30, desc: 'Acabamento na navalha e finalização com pomada.' },
      { id: 's2', name: 'Barba Completa (Barboterapia)', price: 35, duration: 30, desc: 'Toalha quente, ozônio, óleo hidratante e alinhamento.' },
      { id: 's3', name: 'Combo Corte + Barba', price: 65, duration: 60, desc: 'O pacote completo com sobrancelha de cortesia.' },
      { id: 's4', name: 'Pezinho & Sobrancelha', price: 20, duration: 15, desc: 'Acabamento rápido e design na navalha.' },
    ],
    barbers: [
      { id: 'b1', name: 'Fábio Sena', role: 'Master Barber & Fundador', commission: 60, active: true },
      { id: 'b2', name: 'Lucas Andrade', role: 'Especialista em Degradê', commission: 50, active: true },
      { id: 'b3', name: 'Rafael Costa', role: 'Barboterapia & Clássicos', commission: 50, active: true },
    ],
    clients: [
      { id: 'c1', name: 'João Pedro Almeida', phone: '(38) 99812-3344', visits: 4, lastVisit: todayStr },
      { id: 'c2', name: 'Mateus Oliveira', phone: '(38) 99123-7788', visits: 2, lastVisit: todayStr },
    ],
    appointments: [
      {
        id: 'a1',
        clientId: 'c1',
        clientName: 'João Pedro Almeida',
        clientPhone: '(38) 99812-3344',
        serviceId: 's3',
        serviceName: 'Combo Corte + Barba',
        price: 65,
        barberId: 'b1',
        barberName: 'Fábio Sena',
        date: todayStr,
        time: '10:00',
        status: 'Concluído',
        payment: 'PIX',
        bankAccountId: 'bk2',
        bankAccountName: 'Nubank',
      },
      {
        id: 'a2',
        clientId: 'c2',
        clientName: 'Mateus Oliveira',
        clientPhone: '(38) 99123-7788',
        serviceId: 's1',
        serviceName: 'Corte Degradê / Social',
        price: 40,
        barberId: 'b2',
        barberName: 'Lucas Andrade',
        date: todayStr,
        time: '14:30',
        status: 'Confirmado',
        payment: 'Cartão Débito',
      },
    ],
    absences: [],
    bankAccounts: getDefaultBankAccounts(),
    expenses: getDefaultExpenses(todayStr),
    expenseCategories: getDefaultExpenseCategories(),
    incomeCategories: getDefaultIncomeCategories(),
    financialEntries: [],
  };
}

export function createCompanyStarterState(
  companyName = 'Nova Barbearia',
  ownerName = ''
): AppState {
  const base = createDefaultState();
  return {
    ...base,
    settings: {
      ...base.settings,
      name: companyName.trim() || 'Nova Barbearia',
      slogan: 'Agendamento online e gestão completa',
      phone: '',
      logo: '',
      cep: '',
      street: '',
      number: '',
      neighborhood: '',
      city: '',
      state: '',
      mapsUrl: '',
    },
    barbers: [
      {
        id: 'b1',
        name: ownerName.trim() || 'Barbeiro Principal',
        role: 'Profissional',
        commission: 50,
        active: true,
      },
    ],
    clients: [],
    appointments: [],
    absences: [],
    bankAccounts: [
      {
        id: 'bk1',
        name: 'Caixa da Barbearia',
        type: 'Dinheiro / Caixa',
        balance: 0,
      },
    ],
    expenses: [],
    financialEntries: [],
  };
}

export function loadAppState(tenantId: string = INDIVIDUAL_TENANT_ID): AppState {
  const defaults =
    tenantId === INDIVIDUAL_TENANT_ID
      ? createDefaultState()
      : createCompanyStarterState();
  try {
    const saved = safeStorage.get(getTenantStorageKey(tenantId));
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<AppState>;
      return {
        ...defaults,
        ...parsed,
        settings: { ...defaults.settings, ...(parsed.settings || {}) },
        bankAccounts: Array.isArray(parsed.bankAccounts)
          ? parsed.bankAccounts.map((acc) => ({
              id: acc.id,
              name: acc.name,
              type: acc.type === 'Dinheiro / Caixa' ? 'Dinheiro / Caixa' : 'Conta Corrente',
              balance: Number(acc.balance) || 0,
            }))
          : defaults.bankAccounts,
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : defaults.expenses,
        absences: Array.isArray(parsed.absences) ? parsed.absences : defaults.absences,
        expenseCategories:
          Array.isArray(parsed.expenseCategories) && parsed.expenseCategories.length > 0
            ? parsed.expenseCategories
            : defaults.expenseCategories,
        incomeCategories:
          Array.isArray(parsed.incomeCategories) && parsed.incomeCategories.length > 0
            ? parsed.incomeCategories
            : defaults.incomeCategories,
        financialEntries: Array.isArray(parsed.financialEntries)
          ? parsed.financialEntries
          : defaults.financialEntries,
      };
    }
  } catch {
    // fallback to default state
  }
  return defaults;
}

export function roundCurrency(val: number): number {
  return Math.round((Number(val) || 0) * 100) / 100;
}

export function formatBRL(val: number | string | undefined): string {
  return Number(val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function normalizePhoneDigits(phone: string): string {
  return String(phone || '').replace(/\D/g, '');
}

export function formatPhoneInput(raw: string): string {
  const digits = normalizePhoneDigits(raw).slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function timeToMinutes(t: string): number {
  const [h, m] = String(t || '00:00')
    .split(':')
    .map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function generateTimeSlots(
  start: string,
  end: string,
  lunchStart: string,
  lunchEnd: string,
  stepMin: number
): string[] {
  if (!start || !end) return [];
  const toStr = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

  let cur = timeToMinutes(start);
  const endM = timeToMinutes(end);
  const lStart = lunchStart ? timeToMinutes(lunchStart) : -1;
  const lEnd = lunchEnd ? timeToMinutes(lunchEnd) : -1;
  const list: string[] = [];

  while (cur < endM) {
    if (!(lStart >= 0 && lEnd >= 0 && cur >= lStart && cur < lEnd)) {
      list.push(toStr(cur));
    }
    cur += stepMin;
  }

  return list;
}

export interface BusyInterval {
  startMin: number;
  endMin: number;
}

export interface SlotStatusResult {
  time: string;
  available: boolean;
  reason?: 'busy' | 'absence' | 'bounds';
  absenceReason?: string;
}

export function computeSlotStatuses(params: {
  slots: string[];
  serviceDurationMin: number;
  scheduleStart: string;
  scheduleEnd: string;
  lunchStart?: string;
  lunchEnd?: string;
  busyIntervals: BusyInterval[];
  absences: { startTime: string; endTime: string; reason: string }[];
}): SlotStatusResult[] {
  const dur = Math.max(5, Number(params.serviceDurationMin) || 30);
  const openMin = timeToMinutes(params.scheduleStart);
  const closeMin = timeToMinutes(params.scheduleEnd);
  const lStart = params.lunchStart ? timeToMinutes(params.lunchStart) : -1;
  const lEnd = params.lunchEnd ? timeToMinutes(params.lunchEnd) : -1;

  return params.slots.map((time) => {
    const startMin = timeToMinutes(time);
    const endMin = startMin + dur;

    if (startMin < openMin || endMin > closeMin) {
      return { time, available: false, reason: 'bounds' };
    }

    if (lStart >= 0 && lEnd > lStart && startMin < lEnd && endMin > lStart) {
      return { time, available: false, reason: 'bounds' };
    }

    const matchingAbsence = params.absences.find((abs) => {
      const aStart = timeToMinutes(abs.startTime);
      const aEnd = timeToMinutes(abs.endTime);
      return startMin < aEnd && endMin > aStart;
    });
    if (matchingAbsence) {
      return {
        time,
        available: false,
        reason: 'absence',
        absenceReason: matchingAbsence.reason,
      };
    }

    const hasBusyOverlap = params.busyIntervals.some(
      (b) => startMin < b.endMin && endMin > b.startMin
    );
    if (hasBusyOverlap) {
      return { time, available: false, reason: 'busy' };
    }

    return { time, available: true };
  });
}
