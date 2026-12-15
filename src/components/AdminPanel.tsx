import React, { useEffect, useRef, useState } from 'react';
import {
  AccessSessionInfo,
  AdminTab,
  AppState,
  AppointmentItem,
  AppointmentStatus,
  BankAccountItem,
  BarberAbsenceItem,
  BarberItem,
  CategoryKind,
  ClientItem,
  CompanyAccessUser,
  CompanyItem,
  CompanyUserRole,
  ExpenseItem,
  FinancialEntryItem,
  PaymentMethod,
  ServiceItem,
  ShopSettings,
} from '../types/barber';
import {
  INDIVIDUAL_TENANT_ID,
  formatBRL,
  getTodayStr,
} from '../data/defaultState';
import { OWNER_ADMIN_EMAIL } from '../firebase';
import {
  AbsenceModal,
  BankAccountModal,
  BarberModal,
  CompleteAppointmentModal,
  DeleteBarberModal,
  DeleteClientModal,
  ExpenseCategoriesManagerModal,
  ExpenseCategoryModal,
  ExpenseModal,
  FinancialEntryModal,
  NewBookingModal,
  PayExpenseModal,
  ServiceModal,
} from './AdminModals';

interface AdminPanelProps {
  state: AppState;
  onSwitchToClientView: () => void;
  onLogout: () => void;
  onUpdateApptStatus: (id: string, status: AppointmentStatus) => void;
  onCompleteAppointment: (
    appointmentId: string,
    payment: PaymentMethod,
    bankAccountId: string
  ) => void;
  onRevertAppointment: (appointmentId: string) => void;
  onAddManualBooking: (data: {
    clientName: string;
    clientPhone: string;
    service: ServiceItem;
    barber: BarberItem;
    date: string;
    time: string;
    payment: PaymentMethod;
    status?: 'Confirmado' | 'Aguardando';
  }) => void;
  onSaveService: (service: ServiceItem, isEdit: boolean) => void;
  onDeleteService: (id: string) => void;
  onToggleBarberActive: (id: string) => void;
  onSaveBarber: (data: { id?: string; name: string; role: string; commission: number }) => void;
  onConfirmDeleteBarber: (barberId: string, reassignAction: string) => void;
  onSaveAbsence: (absence: BarberAbsenceItem, isEdit: boolean) => void;
  onDeleteAbsence: (id: string) => void;
  onConfirmDeleteClient: (clientId: string, mode: 'keep_finance' | 'purge_all') => void;
  onSaveBankAccount: (account: BankAccountItem, isEdit: boolean) => void;
  onDeleteBankAccount: (id: string) => void;
  onSaveExpense: (data: {
    expenses: ExpenseItem[];
    isEdit: boolean;
    deductAccountId?: string;
  }) => void;
  onPayExpense: (expenseId: string, bankAccountId: string, paidDate: string) => void;
  onRevertExpense: (expenseId: string) => void;
  onDeleteExpense: (id: string) => void;
  onSaveFinancialEntry: (entry: FinancialEntryItem, isEdit: boolean) => void;
  onDeleteFinancialEntry: (id: string) => void;
  onAddCategory: (name: string, kind: CategoryKind) => boolean;
  onEditCategory: (oldName: string, newName: string, kind: CategoryKind) => boolean;
  onDeleteCategory: (name: string, kind: CategoryKind) => void;
  onSaveSettings: (settings: ShopSettings) => void;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
  cloudUserEmail?: string | null;
  isCloudConnected?: boolean;
  onConnectGoogleCloud?: () => Promise<void>;
  onForcePushLocalToCloud?: () => Promise<void>;
  accessProfile?: AccessSessionInfo | null;
  activeTenantId?: string;
  companies?: CompanyItem[];
  accessUsers?: CompanyAccessUser[];
  onSwitchTenant?: (tenantId: string) => void;
  onCreateCompany?: (params: {
    name: string;
    ownerEmail?: string;
    ownerName?: string;
  }) => Promise<boolean>;
  onDeleteCompany?: (companyId: string) => Promise<void>;
  onSaveAccessUser?: (params: {
    email: string;
    name: string;
    companyId: string;
    role: CompanyUserRole;
  }) => Promise<boolean>;
  onDeleteAccessUser?: (email: string) => Promise<void>;
}

const TAB_TITLES: Record<AdminTab, string> = {
  dashboard: 'Dashboard',
  agenda: 'Agenda de Horários',
  servicos: 'Catálogo de Serviços',
  equipe: 'Barbeiros & Equipe',
  ausencias: 'Ausências & Folgas',
  clientes: 'Base de Clientes',
  financeiro: 'Controle Financeiro',
  empresas: 'Empresas & Acessos',
  configuracoes: 'Configurações da Loja',
};

const NAV_ITEMS: { id: AdminTab; icon: string; label: string }[] = [
  { id: 'dashboard', icon: 'fa-chart-line', label: 'Dashboard' },
  { id: 'agenda', icon: 'fa-calendar-days', label: 'Agenda' },
  { id: 'servicos', icon: 'fa-scissors', label: 'Serviços' },
  { id: 'equipe', icon: 'fa-user-tie', label: 'Barbeiros / Equipe' },
  { id: 'ausencias', icon: 'fa-plane-departure', label: 'Ausências' },
  { id: 'clientes', icon: 'fa-users', label: 'Clientes' },
  { id: 'financeiro', icon: 'fa-wallet', label: 'Financeiro' },
  { id: 'empresas', icon: 'fa-building-shield', label: 'Empresas & Acessos' },
  { id: 'configuracoes', icon: 'fa-gear', label: 'Configurações' },
];

type FinanceSubTab = 'resumo' | 'lancamentos' | 'despesas' | 'contas' | 'categorias';

export function AdminPanel({
  state,
  onSwitchToClientView,
  onLogout,
  onUpdateApptStatus,
  onCompleteAppointment,
  onRevertAppointment,
  onAddManualBooking,
  onSaveService,
  onDeleteService,
  onToggleBarberActive,
  onSaveBarber,
  onConfirmDeleteBarber,
  onSaveAbsence,
  onDeleteAbsence,
  onConfirmDeleteClient,
  onSaveBankAccount,
  onDeleteBankAccount,
  onSaveExpense,
  onPayExpense,
  onRevertExpense,
  onDeleteExpense,
  onSaveFinancialEntry,
  onDeleteFinancialEntry,
  onAddCategory,
  onEditCategory,
  onDeleteCategory,
  onSaveSettings,
  onShowToast,
  cloudUserEmail = null,
  isCloudConnected = false,
  onConnectGoogleCloud,
  onForcePushLocalToCloud,
  accessProfile = null,
  activeTenantId = INDIVIDUAL_TENANT_ID,
  companies = [],
  accessUsers = [],
  onSwitchTenant,
  onCreateCompany,
  onDeleteCompany,
  onSaveAccessUser,
  onDeleteAccessUser,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [financeSubTab, setFinanceSubTab] = useState<FinanceSubTab>('resumo');

  // Empresas & Acessos form/filter state
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyOwnerEmail, setNewCompanyOwnerEmail] = useState('');
  const [newCompanyOwnerName, setNewCompanyOwnerName] = useState('');
  const [creatingCompany, setCreatingCompany] = useState(false);
  const [confirmDeleteCompanyId, setConfirmDeleteCompanyId] = useState<string | null>(null);

  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserCompanyId, setNewUserCompanyId] = useState<string>(INDIVIDUAL_TENANT_ID);
  const [newUserRole, setNewUserRole] = useState<CompanyUserRole>('secundario');
  const [savingAccessUser, setSavingAccessUser] = useState(false);
  const [userCompanyFilter, setUserCompanyFilter] = useState<string>('all');
  const [confirmDeleteUserEmail, setConfirmDeleteUserEmail] = useState<string | null>(null);
  const todayStr = getTodayStr();
  const currentMonthStr = todayStr.slice(0, 7);
  const [dashboardMonth, setDashboardMonth] = useState<string>(currentMonthStr);

  // Agenda filters (default to today for clean Kanban queue)
  const [agendaDateFilter, setAgendaDateFilter] = useState(todayStr);
  const [agendaBarberFilter, setAgendaBarberFilter] = useState('all');
  const [agendaStatusFilter, setAgendaStatusFilter] = useState('all');
  const [agendaViewMode, setAgendaViewMode] = useState<'kanban' | 'list'>('kanban');

  // Absence filters
  const [absenceBarberFilter, setAbsenceBarberFilter] = useState('all');
  const [hidePastAbsences, setHidePastAbsences] = useState(false);

  // Client search
  const [clientSearch, setClientSearch] = useState('');

  // Expense filters
  const [expenseStatusFilter, setExpenseStatusFilter] = useState<'all' | 'Pendente' | 'Pago'>('all');
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState('all');
  const [expenseSearch, setExpenseSearch] = useState('');

  // Financial entries filters
  const [entryTypeFilter, setEntryTypeFilter] = useState<'all' | 'Entrada' | 'Saída'>('all');
  const [entryAccountFilter, setEntryAccountFilter] = useState('all');
  const [entrySearch, setEntrySearch] = useState('');

  // Modals state
  const [showNewBookingModal, setShowNewBookingModal] = useState(false);
  const [newBookingDefaultBarberId, setNewBookingDefaultBarberId] = useState<string | undefined>(
    undefined
  );
  const [newBookingDefaultDate, setNewBookingDefaultDate] = useState<string | undefined>(undefined);
  const [completingAppointment, setCompletingAppointment] = useState<AppointmentItem | null>(null);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [barberModalOpen, setBarberModalOpen] = useState(false);
  const [editingBarber, setEditingBarber] = useState<BarberItem | null>(null);
  const [barberToDelete, setBarberToDelete] = useState<BarberItem | null>(null);
  const [absenceModalOpen, setAbsenceModalOpen] = useState(false);
  const [editingAbsence, setEditingAbsence] = useState<BarberAbsenceItem | null>(null);
  const [clientToDelete, setClientToDelete] = useState<ClientItem | null>(null);

  // Finance modals
  const [bankAccountModalOpen, setBankAccountModalOpen] = useState(false);
  const [editingBankAccount, setEditingBankAccount] = useState<BankAccountItem | null>(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);
  const [payingExpense, setPayingExpense] = useState<ExpenseItem | null>(null);
  const [financialEntryModalOpen, setFinancialEntryModalOpen] = useState(false);
  const [editingFinancialEntry, setEditingFinancialEntry] = useState<FinancialEntryItem | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<{
    name: string;
    kind: CategoryKind;
  } | null>(null);
  const [manageCategoriesModalOpen, setManageCategoriesModalOpen] = useState(false);
  const [manageCategoriesDefaultKind, setManageCategoriesDefaultKind] =
    useState<CategoryKind>('Despesa');

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<ShopSettings>(() =>
    JSON.parse(JSON.stringify(state.settings))
  );
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSettingsForm(JSON.parse(JSON.stringify(state.settings)));
  }, [state.settings]);

  const isMaster = accessProfile?.role === 'master';
  const isSecondary = accessProfile?.role === 'secundario';

  useEffect(() => {
    if (isSecondary && activeTab === 'empresas') {
      setActiveTab('dashboard');
    }
  }, [isSecondary, activeTab]);

  useEffect(() => {
    if (accessProfile && accessProfile.role === 'principal') {
      setNewUserCompanyId(accessProfile.companyId);
      setNewUserRole('secundario');
      setUserCompanyFilter(accessProfile.companyId);
    } else if (accessProfile && accessProfile.role === 'master') {
      setNewUserCompanyId((prev) => {
        if (prev === INDIVIDUAL_TENANT_ID || companies.some((c) => c.id === prev)) {
          return prev;
        }
        return INDIVIDUAL_TENANT_ID;
      });
    }
  }, [accessProfile, companies]);

  const visibleNavItems = NAV_ITEMS.filter((item) => !(item.id === 'empresas' && isSecondary));

  const visibleCompanies = isMaster
    ? companies
    : accessProfile
    ? companies.filter((c) => c.id === accessProfile.companyId)
    : [];

  const visibleUsers = accessUsers.filter((u) => {
    if (u.email.toLowerCase() === OWNER_ADMIN_EMAIL) return false;
    if (isMaster) return true;
    if (accessProfile) return u.companyId === accessProfile.companyId;
    return false;
  });

  const filteredAccessUsers = visibleUsers.filter((u) => {
    if (!isMaster) return true;
    if (userCompanyFilter === 'all') return true;
    return u.companyId === userCompanyFilter;
  });

  const activeCompanyObj = companies.find((c) => c.id === activeTenantId);

  const handleCreateCompanySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateCompany || creatingCompany) return;
    if (!newCompanyName.trim()) {
      onShowToast('Informe o nome da empresa.', 'error');
      return;
    }
    setCreatingCompany(true);
    try {
      const ok = await onCreateCompany({
        name: newCompanyName.trim(),
        ownerEmail: newCompanyOwnerEmail.trim() || undefined,
        ownerName: newCompanyOwnerName.trim() || undefined,
      });
      if (ok) {
        setNewCompanyName('');
        setNewCompanyOwnerEmail('');
        setNewCompanyOwnerName('');
      }
    } finally {
      setCreatingCompany(false);
    }
  };

  const handleSaveAccessUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveAccessUser || savingAccessUser) return;
    const emailClean = newUserEmail.trim().toLowerCase();
    if (!emailClean || !emailClean.includes('@')) {
      onShowToast('Informe um e-mail Gmail válido.', 'error');
      return;
    }
    if (!newUserName.trim()) {
      onShowToast('Informe o nome ou identificação do usuário.', 'error');
      return;
    }
    const targetCompanyId = isMaster
      ? newUserCompanyId
      : accessProfile?.companyId || INDIVIDUAL_TENANT_ID;
    const targetRole: CompanyUserRole = isMaster ? newUserRole : 'secundario';

    setSavingAccessUser(true);
    try {
      const ok = await onSaveAccessUser({
        email: emailClean,
        name: newUserName.trim(),
        companyId: targetCompanyId,
        role: targetRole,
      });
      if (ok) {
        setNewUserEmail('');
        setNewUserName('');
      }
    } finally {
      setSavingAccessUser(false);
    }
  };

  const handleCopyCompanyLink = async (companyId: string, companyName: string) => {
    const url = `${window.location.origin}/?empresa=${encodeURIComponent(companyId)}`;
    try {
      await navigator.clipboard.writeText(url);
      onShowToast(`Link de agendamento de "${companyName}" copiado!`);
    } catch {
      onShowToast(`Link: ${url}`);
    }
  };

  const currentDateFormatted = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  // Dashboard calculations
  const todayAppts = state.appointments
    .filter((a) => a.date === todayStr && a.status !== 'Cancelado')
    .sort((a, b) => a.time.localeCompare(b.time));
  const todayRev = todayAppts.reduce((sum, a) => sum + Number(a.price), 0);
  const completedApptsList = state.appointments.filter((a) => a.status === 'Concluído');
  const completedAll = completedApptsList.length;

  const totalAppointmentsRev = completedApptsList.reduce((s, a) => s + Number(a.price), 0);
  const totalManualIncomeAll = state.financialEntries
    .filter((f) => f.type === 'Entrada')
    .reduce((s, f) => s + Number(f.amount), 0);
  const overallRevenue = totalAppointmentsRev + totalManualIncomeAll;
  const averageTicket = completedAll > 0 ? overallRevenue / completedAll : 0;

  const activeDashboardMonth = dashboardMonth || currentMonthStr;
  const monthCompletedAppts = completedApptsList.filter((a) =>
    a.date.startsWith(activeDashboardMonth)
  );
  const monthManualIncomes = state.financialEntries.filter(
    (f) => f.type === 'Entrada' && f.date.startsWith(activeDashboardMonth)
  );
  const monthRevenue =
    monthCompletedAppts.reduce((s, a) => s + Number(a.price), 0) +
    monthManualIncomes.reduce((s, f) => s + Number(f.amount), 0);

  // Filtered agenda appointments
  const filteredAgenda = state.appointments
    .filter((a) => {
      if (agendaDateFilter && a.date !== agendaDateFilter) return false;
      if (agendaBarberFilter !== 'all' && a.barberId !== agendaBarberFilter) return false;
      if (agendaStatusFilter !== 'all' && a.status !== agendaStatusFilter) return false;
      return true;
    })
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  // Filtered clients
  const q = clientSearch.toLowerCase();
  const filteredClients = state.clients.filter(
    (c) => c.name.toLowerCase().includes(q) || c.phone.includes(q)
  );

  // Finance calculations
  const completedAppts = state.appointments.filter((a) => a.status === 'Concluído');
  const apptsRevenue = completedAppts.reduce((s, a) => s + Number(a.price), 0);
  const manualIncomeEntries = state.financialEntries.filter((f) => f.type === 'Entrada');
  const manualOutflowEntries = state.financialEntries.filter((f) => f.type === 'Saída');
  const totalManualIncome = manualIncomeEntries.reduce((s, f) => s + Number(f.amount), 0);
  const totalManualOutflows = manualOutflowEntries.reduce((s, f) => s + Number(f.amount), 0);
  const totalRevenue = apptsRevenue + totalManualIncome;

  const barberBreakdown = state.barbers.map((b) => {
    const bAppts = completedAppts.filter((a) => a.barberId === b.id);
    const bRev = bAppts.reduce((s, a) => s + Number(a.price), 0);
    const bComm = bRev * (b.commission / 100);
    return { barber: b, count: bAppts.length, rev: bRev, comm: bComm };
  });
  const totalCommission = barberBreakdown.reduce((s, item) => s + item.comm, 0);

  const pendingExpenses = state.expenses.filter((e) => e.status === 'Pendente');
  const paidExpenses = state.expenses.filter((e) => e.status === 'Pago');
  const totalPendingExpenses = pendingExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const totalPaidExpenses =
    paidExpenses.reduce((s, e) => s + Number(e.amount), 0) + totalManualOutflows;
  const overdueExpensesCount = pendingExpenses.filter((e) => e.dueDate < todayStr).length;
  const totalBankBalance = state.bankAccounts.reduce((s, b) => s + Number(b.balance), 0);
  const netProfit = totalRevenue - totalCommission - totalPaidExpenses;

  // Payment breakdown across completed appointments + manual income
  const paymentTotals = completedAppts.reduce<Record<string, number>>((acc, a) => {
    const key =
      a.payment === 'Pix' ? 'PIX' : a.payment === 'Cartão' ? 'Cartão Débito' : a.payment || 'PIX';
    acc[key] = (acc[key] || 0) + Number(a.price);
    return acc;
  }, {});
  manualIncomeEntries.forEach((f) => {
    const key =
      f.payment === 'Pix' ? 'PIX' : f.payment === 'Cartão' ? 'Cartão Débito' : f.payment || 'PIX';
    paymentTotals[key] = (paymentTotals[key] || 0) + Number(f.amount);
  });

  // Unified financial ledger (Lançamentos realizados)
  const accountNameById = state.bankAccounts.reduce<Record<string, string>>((acc, b) => {
    acc[b.id] = b.name;
    return acc;
  }, {});

  type LedgerItem =
    | {
        uid: string;
        kind: 'manual';
        type: 'Entrada' | 'Saída';
        date: string;
        description: string;
        category: string;
        payment: string;
        bankAccountId: string;
        bankAccountName: string;
        amount: number;
        notes?: string;
        sourceEntry: FinancialEntryItem;
      }
    | {
        uid: string;
        kind: 'expense';
        type: 'Saída';
        date: string;
        description: string;
        category: string;
        payment: string;
        bankAccountId: string;
        bankAccountName: string;
        amount: number;
        notes?: string;
        sourceExpense: ExpenseItem;
      }
    | {
        uid: string;
        kind: 'appointment';
        type: 'Entrada';
        date: string;
        description: string;
        category: string;
        payment: string;
        bankAccountId: string;
        bankAccountName: string;
        amount: number;
        notes?: string;
        sourceAppt: AppointmentItem;
      };

  const allLedgerItems: LedgerItem[] = [
    ...state.financialEntries.map((f) => ({
      uid: `manual_${f.id}`,
      kind: 'manual' as const,
      type: f.type,
      date: f.date,
      description: f.description,
      category: f.category,
      payment: f.payment,
      bankAccountId: f.bankAccountId,
      bankAccountName: accountNameById[f.bankAccountId] || f.bankAccountName || 'Conta removida',
      amount: Number(f.amount),
      notes: f.notes,
      sourceEntry: f,
    })),
    ...paidExpenses.map((e) => ({
      uid: `expense_${e.id}`,
      kind: 'expense' as const,
      type: 'Saída' as const,
      date: e.paidDate || e.dueDate,
      description: e.description,
      category: e.category,
      payment: 'Conta Paga',
      bankAccountId: e.bankAccountId || '',
      bankAccountName:
        (e.bankAccountId ? accountNameById[e.bankAccountId] : '') ||
        e.bankAccountName ||
        'Conta não informada',
      amount: Number(e.amount),
      notes: e.notes,
      sourceExpense: e,
    })),
    ...completedAppts.map((a) => ({
      uid: `appt_${a.id}`,
      kind: 'appointment' as const,
      type: 'Entrada' as const,
      date: a.date,
      description: `${a.serviceName} (${a.clientName})`,
      category: `Atendimento · ${a.barberName}`,
      payment: a.payment === 'Pix' ? 'PIX' : a.payment === 'Cartão' ? 'Cartão Débito' : a.payment,
      bankAccountId: a.bankAccountId || '',
      bankAccountName:
        (a.bankAccountId ? accountNameById[a.bankAccountId] : '') ||
        a.bankAccountName ||
        'Conta não informada',
      amount: Number(a.price),
      sourceAppt: a,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const entryQ = entrySearch.toLowerCase();
  const filteredLedger = allLedgerItems.filter((item) => {
    if (entryTypeFilter !== 'all' && item.type !== entryTypeFilter) return false;
    if (entryAccountFilter !== 'all' && item.bankAccountId !== entryAccountFilter) return false;
    if (
      entryQ &&
      !item.description.toLowerCase().includes(entryQ) &&
      !item.category.toLowerCase().includes(entryQ) &&
      !item.bankAccountName.toLowerCase().includes(entryQ)
    ) {
      return false;
    }
    return true;
  });

  const ledgerInflows = filteredLedger
    .filter((i) => i.type === 'Entrada')
    .reduce((s, i) => s + i.amount, 0);
  const ledgerOutflows = filteredLedger
    .filter((i) => i.type === 'Saída')
    .reduce((s, i) => s + i.amount, 0);
  const ledgerNet = ledgerInflows - ledgerOutflows;

  // Filtered expenses
  const expQ = expenseSearch.toLowerCase();
  const filteredExpenses = state.expenses
    .filter((e) => {
      if (expenseStatusFilter !== 'all' && e.status !== expenseStatusFilter) return false;
      if (expenseCategoryFilter !== 'all' && e.category !== expenseCategoryFilter) return false;
      if (expQ && !e.description.toLowerCase().includes(expQ)) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'Pendente' ? -1 : 1;
      return a.dueDate.localeCompare(b.dueDate);
    });

  const renderAppointmentCard = (a: AppointmentItem) => {
    const statusColors: Record<AppointmentStatus, string> = {
      Aguardando: 'bg-amber-500/20 text-amber-300',
      Confirmado: 'bg-sky-500/15 text-sky-400',
      'Em Atendimento': 'bg-amber-500/15 text-amber-400',
      Concluído: 'bg-emerald-500/15 text-emerald-400',
      Cancelado: 'bg-red-500/15 text-red-400',
    };
    const isUnconfirmed = a.status === 'Aguardando';
    const cleanPhone = (a.clientPhone || '').replace(/\D/g, '');
    return (
      <div
        key={a.id}
        className={`p-4 rounded-xl flex flex-wrap items-center justify-between gap-3 border ${
          isUnconfirmed
            ? 'bg-amber-500/10 border-amber-400/60'
            : 'bg-[#0B0C0E] border-white/10'
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 font-bold text-sm text-center tabular-nums">
            <div>{a.time}</div>
            <div className="text-[10px] text-gray-400 font-normal">
              {a.date.split('-').reverse().slice(0, 2).join('/')}
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-bold text-white text-sm">{a.clientName}</h4>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  statusColors[a.status] || 'bg-white/10 text-gray-300'
                }`}
              >
                {a.status === 'Aguardando' ? 'Não confirmado' : a.status}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              {a.serviceName} • <span className="text-gray-300">{a.barberName}</span> •{' '}
              <strong className="text-emerald-400">{formatBRL(a.price)}</strong>
              {a.status === 'Concluído' && (
                <span className="text-gray-400">
                  {' '}
                  • {a.payment}
                  {a.bankAccountName ? ` (${a.bankAccountName})` : ''}
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {isUnconfirmed && (
            <button
              type="button"
              onClick={() => onUpdateApptStatus(a.id, 'Confirmado')}
              title="Confirmar horário do cliente"
              className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold transition cursor-pointer"
            >
              <i className="fa-solid fa-check-double mr-1" /> Confirmar
            </button>
          )}
          {a.status !== 'Concluído' && a.status !== 'Cancelado' && (
            <>
              <button
                type="button"
                onClick={() => setCompletingAppointment(a)}
                title="Finalizar e receber pagamento"
                className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-black text-xs font-semibold transition cursor-pointer"
              >
                <i className="fa-solid fa-check" /> Concluir
              </button>
              <button
                type="button"
                onClick={() => onUpdateApptStatus(a.id, 'Cancelado')}
                title="Cancelar"
                className="px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-xs font-semibold transition cursor-pointer"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </>
          )}
          {a.status === 'Concluído' && (
            <button
              type="button"
              onClick={() => onRevertAppointment(a.id)}
              title="Estornar lançamento e reabrir atendimento"
              className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 text-amber-400 hover:text-black text-xs font-semibold transition cursor-pointer"
            >
              <i className="fa-solid fa-rotate-left" /> Estornar
            </button>
          )}
          {cleanPhone && (
            <a
              href={`https://wa.me/55${cleanPhone}`}
              target="_blank"
              rel="noopener noreferrer"
              title="WhatsApp"
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-emerald-600 text-white text-xs transition"
            >
              <i className="fa-brands fa-whatsapp" />
            </a>
          )}
        </div>
      </div>
    );
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setSettingsForm((prev) => ({ ...prev, logo: result }));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/webp', 0.85);
        setSettingsForm((prev) => ({
          ...prev,
          logo: compressed.length < result.length ? compressed : result,
        }));
      };
      img.onerror = () => {
        setSettingsForm((prev) => ({ ...prev, logo: result }));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const copyMondayToWeekdays = () => {
    const monday = settingsForm.hours[1];
    if (!monday) return;
    setSettingsForm((prev) => ({
      ...prev,
      hours: prev.hours.map((h, idx) =>
        [2, 3, 4, 5].includes(idx)
          ? {
              ...h,
              open: monday.open,
              start: monday.start,
              end: monday.end,
              lunchStart: monday.lunchStart,
              lunchEnd: monday.lunchEnd,
            }
          : h
      ),
    }));
    onShowToast('Horários de Segunda replicados para Ter–Sex!');
  };

  const handleSettingsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...settingsForm,
      name: settingsForm.name.trim(),
      phone: settingsForm.phone.trim(),
      slogan: settingsForm.slogan.trim(),
      cep: settingsForm.cep.trim(),
      street: settingsForm.street.trim(),
      number: settingsForm.number.trim(),
      neighborhood: settingsForm.neighborhood.trim(),
      city: settingsForm.city.trim(),
      state: settingsForm.state.trim().toUpperCase(),
      mapsUrl: settingsForm.mapsUrl.trim(),
      adminUser: settingsForm.adminUser.trim(),
    });
  };

  const goToCreateBankAccount = () => {
    setCompletingAppointment(null);
    setPayingExpense(null);
    setFinancialEntryModalOpen(false);
    setActiveTab('financeiro');
    setFinanceSubTab('contas');
    setEditingBankAccount(null);
    setBankAccountModalOpen(true);
  };

  return (
    <div id="admin-panel" className="min-h-screen flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#13151A] border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col shrink-0">
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div
              id="admin-logo-box"
              className="w-10 h-10 rounded-xl gold-gradient text-black flex items-center justify-center font-bold overflow-hidden shrink-0"
            >
              {state.settings.logo ? (
                <img
                  src={state.settings.logo}
                  alt="Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <i className="fa-solid fa-scissors" />
              )}
            </div>
            <div className="min-w-0">
              <h2 id="admin-shop-name" className="font-display font-bold text-sm text-white truncate">
                {state.settings.name}
              </h2>
              <span className="text-[11px] text-amber-400 font-medium">Painel de Gestão</span>
            </div>
          </div>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {visibleNavItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                data-tab={item.id}
                className={`admin-nav-btn flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-left whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'bg-amber-500/15 text-amber-400'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <i className={`fa-solid ${item.icon} w-4`} /> {item.label}
                {item.id === 'ausencias' &&
                  state.absences.filter((abs) => abs.endDate >= todayStr).length > 0 && (
                    <span className="ml-auto text-xs bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full font-semibold">
                      {state.absences.filter((abs) => abs.endDate >= todayStr).length}
                    </span>
                  )}
                {item.id === 'clientes' && (
                  <span
                    id="sidebar-clients-count"
                    className="ml-auto text-xs bg-white/10 px-2 py-0.5 rounded-full"
                  >
                    {state.clients.length}
                  </span>
                )}
                {item.id === 'financeiro' && pendingExpenses.length > 0 && (
                  <span className="ml-auto text-xs bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full font-semibold">
                    {pendingExpenses.length}
                  </span>
                )}
                {item.id === 'empresas' && isMaster && visibleCompanies.length > 0 && (
                  <span className="ml-auto text-xs bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full font-semibold">
                    {visibleCompanies.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto p-4 border-t border-white/10 hidden lg:flex flex-col gap-2">
          <button
            type="button"
            onClick={onSwitchToClientView}
            className="w-full py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-gray-200 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <i className="fa-solid fa-eye text-amber-400" /> Ver Página de Agendamento
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full py-2 px-3 rounded-xl text-red-400 hover:bg-red-500/10 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <i className="fa-solid fa-right-from-bracket" /> Sair do Painel
          </button>
        </div>
      </aside>

      {/* Área Principal Admin */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar Admin */}
        <header className="bg-[#13151A]/80 backdrop-blur-md border-b border-white/10 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h1 id="admin-page-title" className="text-xl font-bold text-white">
                {TAB_TITLES[activeTab]}
              </h1>
              <p id="admin-current-date" className="text-xs text-gray-400 capitalize">
                {currentDateFormatted}
              </p>
            </div>
            {isMaster && activeTenantId !== INDIVIDUAL_TENANT_ID && activeCompanyObj && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-xs text-indigo-200">
                <i className="fa-solid fa-building text-indigo-400" />
                <span>
                  Banco ativo: <strong>{activeCompanyObj.name}</strong>
                </span>
                {onSwitchTenant && (
                  <button
                    type="button"
                    onClick={() => onSwitchTenant(INDIVIDUAL_TENANT_ID)}
                    className="ml-1 text-[11px] font-semibold text-amber-300 hover:text-amber-200 underline cursor-pointer"
                  >
                    Voltar ao Master
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            {!isCloudConnected && onConnectGoogleCloud && (
              <button
                type="button"
                onClick={() => void onConnectGoogleCloud()}
                className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500 text-amber-400 hover:text-black border border-amber-500/30 text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer"
              >
                <i className="fa-brands fa-google" />
                <span className="hidden sm:inline">Sincronizar Nuvem</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setNewBookingDefaultBarberId(
                  agendaBarberFilter !== 'all' ? agendaBarberFilter : undefined
                );
                setNewBookingDefaultDate(agendaDateFilter || todayStr);
                setShowNewBookingModal(true);
              }}
              className="px-4 py-2 rounded-xl gold-gradient text-black font-bold text-xs sm:text-sm flex items-center gap-2 shadow-md hover:brightness-110 transition cursor-pointer"
            >
              <i className="fa-solid fa-plus" /> Novo Encaixe
            </button>
            <button
              type="button"
              onClick={onSwitchToClientView}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs sm:text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <i className="fa-solid fa-calendar-check text-amber-400" />{' '}
              <span className="hidden sm:inline">Visão Cliente</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <i className="fa-solid fa-right-from-bracket" />{' '}
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </header>

        {/* Conteúdo das Abas */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* ABA: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div id="tab-dashboard" className="admin-tab space-y-6 fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-xs font-semibold uppercase">
                    <span>Agendamentos Hoje</span>
                    <i className="fa-solid fa-calendar-day text-amber-400 text-base" />
                  </div>
                  <p id="kpi-today-count" className="text-3xl font-bold text-white mt-2 tabular-nums">
                    {todayAppts.length}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Horários marcados para hoje</p>
                </div>

                <div className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-xs font-semibold uppercase">
                    <span>Faturamento Hoje</span>
                    <i className="fa-solid fa-sack-dollar text-emerald-400 text-base" />
                  </div>
                  <p id="kpi-today-rev" className="text-3xl font-bold text-emerald-400 mt-2 tabular-nums">
                    {formatBRL(todayRev)}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Concluídos + Confirmados</p>
                </div>

                <div className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between gap-2 text-gray-400 text-xs font-semibold uppercase">
                    <span>Faturamento no Mês</span>
                    <input
                      type="month"
                      id="kpi-month-picker"
                      aria-label="Selecionar mês do faturamento"
                      value={activeDashboardMonth}
                      onChange={(e) => setDashboardMonth(e.target.value || currentMonthStr)}
                      className="bg-[#0B0C0E] border border-white/15 rounded-lg px-2 py-0.5 text-[11px] font-medium text-amber-400 normal-case focus:outline-none focus:border-amber-500 [color-scheme:dark]"
                    />
                  </div>
                  <p id="kpi-month-rev" className="text-3xl font-bold text-emerald-400 mt-2 tabular-nums">
                    {formatBRL(monthRevenue)}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {monthCompletedAppts.length} atendimento(s) concluído(s)
                    {monthManualIncomes.length > 0
                      ? ` · ${monthManualIncomes.length} entrada(s)`
                      : ''}
                  </p>
                </div>

                <div className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-xs font-semibold uppercase">
                    <span>Atendimentos Concluídos</span>
                    <i className="fa-solid fa-circle-check text-sky-400 text-base" />
                  </div>
                  <p id="kpi-completed-count" className="text-3xl font-bold text-white mt-2 tabular-nums">
                    {completedAll}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Total histórico finalizado</p>
                </div>

                <div className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-xs font-semibold uppercase">
                    <span>Ticket Médio</span>
                    <i className="fa-solid fa-receipt text-amber-400 text-base" />
                  </div>
                  <p id="kpi-avg-ticket" className="text-3xl font-bold text-amber-400 mt-2 tabular-nums">
                    {formatBRL(averageTicket)}
                  </p>
                  <p className="text-xs text-gray-400 mt-1 tabular-nums">
                    {completedAll > 0
                      ? `${formatBRL(overallRevenue)} ÷ ${completedAll} atendimento(s)`
                      : 'Sem atendimentos concluídos'}
                  </p>
                </div>

                <div className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-xs font-semibold uppercase">
                    <span>Base de Clientes</span>
                    <i className="fa-solid fa-users text-purple-400 text-base" />
                  </div>
                  <p id="kpi-clients-count" className="text-3xl font-bold text-white mt-2 tabular-nums">
                    {state.clients.length}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Clientes cadastrados</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-white">Agenda de Hoje</h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('agenda')}
                      className="text-xs text-amber-400 hover:underline cursor-pointer"
                    >
                      Ver agenda completa
                    </button>
                  </div>
                  <div id="dashboard-today-list" className="space-y-3">
                    {todayAppts.length === 0 ? (
                      <p className="text-sm text-gray-400 py-4">
                        Nenhum agendamento ativo para hoje.
                      </p>
                    ) : (
                      todayAppts.map((a) => renderAppointmentCard(a))
                    )}
                  </div>
                </div>

                <div className="card-surface rounded-2xl p-5">
                  <h3 className="font-bold text-white mb-4">Status da Equipe</h3>
                  <div id="dashboard-team-list" className="space-y-3">
                    {state.barbers.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-[#0B0C0E] border border-white/5"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg gold-gradient text-black font-bold flex items-center justify-center text-sm">
                            {b.name.charAt(0)}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-white">{b.name}</p>
                            <p className="text-xs text-gray-400">Comissão: {b.commission}%</p>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            b.active
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-red-500/15 text-red-400'
                          }`}
                        >
                          {b.active ? 'Ativo' : 'Folga'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ABA: AGENDA */}
          {activeTab === 'agenda' && (
            <div id="tab-agenda" className="admin-tab space-y-5 fade-in">
              <div className="card-surface rounded-2xl p-4 flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label htmlFor="agenda-filter-date" className="block text-[11px] text-gray-400 mb-1">
                      Data
                    </label>
                    <input
                      type="date"
                      id="agenda-filter-date"
                      value={agendaDateFilter}
                      onChange={(e) => setAgendaDateFilter(e.target.value)}
                      className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="agenda-filter-barber" className="block text-[11px] text-gray-400 mb-1">
                      Profissional
                    </label>
                    <select
                      id="agenda-filter-barber"
                      value={agendaBarberFilter}
                      onChange={(e) => setAgendaBarberFilter(e.target.value)}
                      className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      <option value="all">Todos os Profissionais</option>
                      {state.barbers.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="agenda-filter-status" className="block text-[11px] text-gray-400 mb-1">
                      Status
                    </label>
                    <select
                      id="agenda-filter-status"
                      value={agendaStatusFilter}
                      onChange={(e) => setAgendaStatusFilter(e.target.value)}
                      className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      <option value="all">Todos</option>
                      <option value="Aguardando">Não Confirmado (Aguardando)</option>
                      <option value="Confirmado">Confirmado</option>
                      <option value="Em Atendimento">Em Atendimento</option>
                      <option value="Concluído">Concluído</option>
                      <option value="Cancelado">Cancelado</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAgendaDateFilter(todayStr)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                      agendaDateFilter === todayStr
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                        : 'bg-[#0B0C0E] text-gray-300 hover:text-white border border-white/10'
                    }`}
                  >
                    Hoje
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAgendaDateFilter('');
                      setAgendaBarberFilter('all');
                      setAgendaStatusFilter('all');
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                      agendaDateFilter === '' &&
                      agendaBarberFilter === 'all' &&
                      agendaStatusFilter === 'all'
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                        : 'bg-[#0B0C0E] text-gray-300 hover:text-white border border-white/10'
                    }`}
                  >
                    Todos os Dias
                  </button>

                  <div className="flex items-center p-1 rounded-xl bg-[#0B0C0E] border border-white/10">
                    <button
                      type="button"
                      onClick={() => setAgendaViewMode('kanban')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                        agendaViewMode === 'kanban'
                          ? 'gold-gradient text-black'
                          : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      <i className="fa-solid fa-columns mr-1" /> Kanban
                    </button>
                    <button
                      type="button"
                      onClick={() => setAgendaViewMode('list')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                        agendaViewMode === 'list'
                          ? 'gold-gradient text-black'
                          : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      <i className="fa-solid fa-list mr-1" /> Lista
                    </button>
                  </div>
                </div>
              </div>

              {agendaViewMode === 'kanban' ? (
                (() => {
                  const visibleBarbers = state.barbers.filter((b) => {
                    if (agendaBarberFilter !== 'all') return b.id === agendaBarberFilter;
                    if (b.active) return true;
                    return filteredAgenda.some((a) => a.barberId === b.id);
                  });

                  if (visibleBarbers.length === 0) {
                    return (
                      <div className="card-surface rounded-2xl p-8 text-center text-sm text-gray-400">
                        Nenhum profissional cadastrado para exibir na agenda.
                      </div>
                    );
                  }

                  const gridLayoutClass =
                    visibleBarbers.length === 1
                      ? 'grid grid-cols-1 max-w-lg gap-4'
                      : visibleBarbers.length === 2
                        ? 'grid grid-cols-1 md:grid-cols-2 gap-4 items-start'
                        : visibleBarbers.length === 3
                          ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start'
                          : 'flex gap-4 overflow-x-auto pb-3 items-start';

                  return (
                    <div id="admin-agenda-kanban" className={gridLayoutClass}>
                      {visibleBarbers.map((barber) => {
                        const barberAppts = filteredAgenda.filter((a) => a.barberId === barber.id);
                        const upcomingAppts = barberAppts.filter(
                          (a) =>
                            a.status === 'Aguardando' ||
                            a.status === 'Confirmado' ||
                            a.status === 'Em Atendimento'
                        );
                        const finishedAppts = barberAppts.filter(
                          (a) => a.status === 'Concluído' || a.status === 'Cancelado'
                        );

                        const relevantAbsences = state.absences.filter((abs) => {
                          if (abs.barberId !== 'all' && abs.barberId !== barber.id) return false;
                          if (agendaDateFilter) {
                            return (
                              agendaDateFilter >= abs.startDate && agendaDateFilter <= abs.endDate
                            );
                          }
                          return abs.endDate >= todayStr;
                        });

                        type KanbanEntry =
                          | {
                              kind: 'appt';
                              sortKey: string;
                              appt: AppointmentItem;
                            }
                          | {
                              kind: 'absence';
                              sortKey: string;
                              absence: BarberAbsenceItem;
                            };

                        const activeTimeline: KanbanEntry[] = [
                          ...upcomingAppts.map((appt) => ({
                            kind: 'appt' as const,
                            sortKey: `${appt.date}_${appt.time}_1`,
                            appt,
                          })),
                          ...relevantAbsences.map((absence) => ({
                            kind: 'absence' as const,
                            sortKey: `${agendaDateFilter || absence.startDate}_${absence.startTime}_0`,
                            absence,
                          })),
                        ].sort((a, b) => a.sortKey.localeCompare(b.sortKey));

                        const colWidthClass =
                          visibleBarbers.length > 3 ? 'min-w-[300px] w-[320px] shrink-0' : 'w-full';

                        return (
                          <div
                            key={barber.id}
                            className={`card-surface rounded-2xl p-4 space-y-3 ${colWidthClass}`}
                          >
                            {/* Cabeçalho da Coluna do Profissional */}
                            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                              <div className="min-w-0">
                                <h3 className="font-bold text-white text-base truncate">
                                  {barber.name}
                                </h3>
                                <p className="text-xs text-gray-400 tabular-nums">
                                  {upcomingAppts.length}{' '}
                                  {upcomingAppts.length === 1 ? 'próximo' : 'próximos'}
                                  {!barber.active && ' · Em folga'}
                                  {relevantAbsences.length > 0 &&
                                    ` · ${relevantAbsences.length} ausência(s)`}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setNewBookingDefaultBarberId(barber.id);
                                  setNewBookingDefaultDate(agendaDateFilter || todayStr);
                                  setShowNewBookingModal(true);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-amber-500 text-white hover:text-black text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <i className="fa-solid fa-plus mr-1" /> Encaixe
                              </button>
                            </div>

                            {/* Cards em sequência cronológica (de cima para baixo = próximos) */}
                            <div className="space-y-2.5">
                              {activeTimeline.length === 0 && finishedAppts.length === 0 ? (
                                <div className="py-8 px-3 rounded-xl border border-dashed border-white/10 text-center space-y-2">
                                  <p className="text-xs text-gray-400">
                                    Nenhum cliente na fila{' '}
                                    {agendaDateFilter
                                      ? `em ${agendaDateFilter.split('-').reverse().join('/')}`
                                      : 'para os filtros atuais'}
                                    .
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setNewBookingDefaultBarberId(barber.id);
                                      setNewBookingDefaultDate(agendaDateFilter || todayStr);
                                      setShowNewBookingModal(true);
                                    }}
                                    className="text-xs text-amber-400 hover:underline font-medium cursor-pointer"
                                  >
                                    + Agendar horário
                                  </button>
                                </div>
                              ) : (
                                activeTimeline.map((entry) => {
                                  if (entry.kind === 'absence') {
                                    const abs = entry.absence;
                                    const startBr = abs.startDate.split('-').reverse().join('/');
                                    const endBr = abs.endDate.split('-').reverse().join('/');
                                    const absDateLabel =
                                      abs.startDate === abs.endDate
                                        ? startBr
                                        : `${startBr} a ${endBr}`;
                                    const absTimeLabel =
                                      abs.periodType === 'Dia Inteiro'
                                        ? 'Dia inteiro (Bloqueado)'
                                        : `${abs.startTime} às ${abs.endTime}`;

                                    return (
                                      <div
                                        key={`abs_${abs.id}`}
                                        aria-disabled="true"
                                        className="rounded-xl p-3.5 bg-red-950/35 border border-dashed border-red-500/50 space-y-1.5 select-none cursor-not-allowed"
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="font-mono tabular-nums font-bold text-sm text-red-300">
                                            {absTimeLabel}
                                          </span>
                                          <span className="text-[11px] font-bold uppercase tracking-wider text-red-400">
                                            <i className="fa-solid fa-ban mr-1" /> Ausente
                                          </span>
                                        </div>
                                        <p className="text-sm font-semibold text-white">
                                          {abs.reason || 'Indisponível'}
                                        </p>
                                        <p className="text-[11px] text-red-300/80">
                                          {!agendaDateFilter && `${absDateLabel} · `}
                                          Horário bloqueado — não permite preenchimento
                                        </p>
                                      </div>
                                    );
                                  }

                                  const a = entry.appt;
                                  const isUnconfirmed = a.status === 'Aguardando';
                                  const isInProgress = a.status === 'Em Atendimento';
                                  const dateShort = a.date.split('-').reverse().slice(0, 2).join('/');

                                  return (
                                    <div
                                      key={a.id}
                                      className={`rounded-xl p-3.5 border transition space-y-2.5 ${
                                        isUnconfirmed
                                          ? 'bg-amber-500/15 border-amber-400/75'
                                          : isInProgress
                                            ? 'bg-sky-500/10 border-sky-400/50'
                                            : 'bg-[#0B0C0E] border-white/12'
                                      }`}
                                    >
                                      {/* Horário previsto de chegada + situação */}
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-baseline gap-2">
                                          <span
                                            className={`font-mono tabular-nums font-bold text-base ${
                                              isUnconfirmed ? 'text-amber-300' : 'text-amber-400'
                                            }`}
                                          >
                                            {a.time}
                                          </span>
                                          {!agendaDateFilter && (
                                            <span className="text-[11px] text-gray-400 tabular-nums">
                                              {dateShort}
                                            </span>
                                          )}
                                        </div>
                                        <span
                                          className={`text-[11px] font-semibold ${
                                            isUnconfirmed
                                              ? 'text-amber-300'
                                              : isInProgress
                                                ? 'text-sky-300'
                                                : 'text-sky-400'
                                          }`}
                                        >
                                          {isUnconfirmed ? 'Não confirmado' : a.status}
                                        </span>
                                      </div>

                                      {/* Nome do cliente + Tipo de corte */}
                                      <div>
                                        <h4 className="font-bold text-white text-sm leading-snug">
                                          {a.clientName}
                                        </h4>
                                        <p className="text-xs text-gray-300 mt-0.5">
                                          {a.serviceName}
                                        </p>
                                      </div>

                                      {/* Ações rápidas */}
                                      <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-white/10">
                                        {isUnconfirmed ? (
                                          <button
                                            type="button"
                                            onClick={() => onUpdateApptStatus(a.id, 'Confirmado')}
                                            className="flex-1 py-1.5 px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold transition cursor-pointer whitespace-nowrap"
                                          >
                                            <i className="fa-solid fa-check-double mr-1" /> Confirmar
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => setCompletingAppointment(a)}
                                            className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-black text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                                          >
                                            <i className="fa-solid fa-check mr-1" /> Concluir
                                          </button>
                                        )}

                                        {isUnconfirmed && (
                                          <button
                                            type="button"
                                            onClick={() => setCompletingAppointment(a)}
                                            title="Finalizar atendimento"
                                            className="py-1.5 px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-black text-xs font-semibold transition cursor-pointer"
                                          >
                                            <i className="fa-solid fa-check" />
                                          </button>
                                        )}

                                        <button
                                          type="button"
                                          onClick={() => onUpdateApptStatus(a.id, 'Cancelado')}
                                          title="Cancelar horário"
                                          className="py-1.5 px-2.5 rounded-lg bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-xs font-semibold transition cursor-pointer"
                                        >
                                          <i className="fa-solid fa-xmark" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })
                              )}

                              {finishedAppts.length > 0 && (
                                <div className="pt-2 border-t border-white/10 space-y-2">
                                  <p className="text-[11px] text-gray-400 font-medium">
                                    Finalizados / Cancelados ({finishedAppts.length})
                                  </p>
                                  {finishedAppts.map((a) => {
                                    const isDone = a.status === 'Concluído';
                                    const dateShort = a.date.split('-').reverse().slice(0, 2).join('/');
                                    return (
                                      <div
                                        key={a.id}
                                        className={`rounded-xl p-3 border space-y-1.5 ${
                                          isDone
                                            ? 'bg-emerald-500/5 border-emerald-500/20 opacity-80'
                                            : 'bg-red-500/5 border-red-500/20 opacity-60'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="font-mono tabular-nums font-bold text-xs text-gray-300">
                                            {a.time}
                                            {!agendaDateFilter ? ` · ${dateShort}` : ''}
                                          </span>
                                          <span
                                            className={`text-[11px] font-semibold ${
                                              isDone ? 'text-emerald-400' : 'text-red-400'
                                            }`}
                                          >
                                            {a.status}
                                          </span>
                                        </div>
                                        <div>
                                          <p className="text-xs font-bold text-white truncate">
                                            {a.clientName}
                                          </p>
                                          <p className="text-[11px] text-gray-400 truncate">
                                            {a.serviceName}
                                          </p>
                                        </div>
                                        {isDone && (
                                          <div className="pt-1 flex justify-end">
                                            <button
                                              type="button"
                                              onClick={() => onRevertAppointment(a.id)}
                                              className="text-[11px] text-amber-400 hover:underline font-medium cursor-pointer"
                                            >
                                              <i className="fa-solid fa-rotate-left mr-1" /> Estornar
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()
              ) : (
                <div id="admin-agenda-list" className="space-y-3">
                  {filteredAgenda.length > 0 ? (
                    filteredAgenda.map((a) => renderAppointmentCard(a))
                  ) : (
                    <div className="card-surface rounded-2xl p-8 text-center text-sm text-gray-400">
                      Nenhum agendamento encontrado para os filtros selecionados.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ABA: SERVIÇOS */}
          {activeTab === 'servicos' && (
            <div id="tab-servicos" className="admin-tab space-y-5 fade-in">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-gray-400">
                  Gerencie os cortes, combos e valores exibidos aos clientes.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingService(null);
                    setServiceModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl gold-gradient text-black font-bold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <i className="fa-solid fa-plus" /> Novo Serviço
                </button>
              </div>
              <div
                id="admin-services-grid"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
              >
                {state.services.map((s) => (
                  <div
                    key={s.id}
                    className="card-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-bold text-white">{s.name}</h4>
                        <span className="text-amber-400 font-bold text-sm">
                          {formatBRL(s.price)}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 mt-1">{s.desc || ''}</p>
                      <span className="inline-block mt-2 text-[11px] text-gray-400">
                        <i className="fa-regular fa-clock mr-1" /> {s.duration} minutos
                      </span>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingService(s);
                          setServiceModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteService(s.id)}
                        className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500 text-xs text-red-400 hover:text-white cursor-pointer"
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ABA: BARBEIROS / EQUIPE */}
          {activeTab === 'equipe' && (
            <div id="tab-equipe" className="admin-tab space-y-5 fade-in">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-gray-400">
                  Cadastre, edite, defina comissões ou remova profissionais da equipe.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingBarber(null);
                    setBarberModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl gold-gradient text-black font-bold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <i className="fa-solid fa-user-plus" /> Novo Barbeiro
                </button>
              </div>
              <div
                id="admin-barbers-grid"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
              >
                {state.barbers.map((b) => (
                  <div
                    key={b.id}
                    className="card-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl gold-gradient text-black font-bold text-lg flex items-center justify-center shrink-0">
                        {b.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-white truncate">{b.name}</h4>
                        <p className="text-xs text-gray-400 truncate">{b.role}</p>
                        <p className="text-xs text-amber-400 font-semibold mt-1">
                          Comissão: {b.commission}%
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => onToggleBarberActive(b.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          b.active
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-white/10 text-gray-400'
                        }`}
                      >
                        {b.active ? 'Ativo' : 'Em Folga'}
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBarber(b);
                            setBarberModalOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                        >
                          <i className="fa-solid fa-pen" /> Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => setBarberToDelete(b)}
                          className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500 text-xs text-red-400 hover:text-white transition cursor-pointer"
                        >
                          <i className="fa-solid fa-trash" /> Excluir
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ABA: AUSÊNCIAS */}
          {activeTab === 'ausencias' && (
            <div id="tab-ausencias" className="admin-tab space-y-5 fade-in">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-gray-400">
                  Cadastre viagens, folgas ou períodos indisponíveis. Os horários bloqueados somem
                  automaticamente da agenda online dos clientes.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingAbsence(null);
                    setAbsenceModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl gold-gradient text-black font-bold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <i className="fa-solid fa-plus" /> Cadastrar Ausência
                </button>
              </div>

              <div className="card-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">Filtrar Profissional</label>
                    <select
                      value={absenceBarberFilter}
                      onChange={(e) => setAbsenceBarberFilter(e.target.value)}
                      className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      <option value="all">Todos</option>
                      <option value="team">Somente Equipe Geral</option>
                      {state.barbers.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hidePastAbsences}
                    onChange={(e) => setHidePastAbsences(e.target.checked)}
                    className="accent-amber-500"
                  />
                  Ocultar ausências já encerradas
                </label>
              </div>

              <div className="space-y-3">
                {(() => {
                  const filtered = state.absences
                    .filter((abs) => {
                      if (hidePastAbsences && abs.endDate < todayStr) return false;
                      if (absenceBarberFilter === 'team') return abs.barberId === 'all';
                      if (absenceBarberFilter !== 'all') {
                        return abs.barberId === absenceBarberFilter || abs.barberId === 'all';
                      }
                      return true;
                    })
                    .sort((a, b) => a.startDate.localeCompare(b.startDate));

                  if (filtered.length === 0) {
                    return (
                      <div className="card-surface rounded-2xl p-8 text-center text-sm text-gray-400">
                        Nenhuma ausência cadastrada. Clique em &quot;Cadastrar Ausência&quot; para
                        bloquear datas ou horários.
                      </div>
                    );
                  }

                  return filtered.map((abs) => {
                    const isPast = abs.endDate < todayStr;
                    const isCurrent = abs.startDate <= todayStr && abs.endDate >= todayStr;
                    const startBr = abs.startDate.split('-').reverse().join('/');
                    const endBr = abs.endDate.split('-').reverse().join('/');
                    const dateDisplay =
                      abs.startDate === abs.endDate ? startBr : `${startBr} até ${endBr}`;
                    const timeLabel =
                      abs.periodType === 'Horário Personalizado'
                        ? `${abs.startTime} às ${abs.endTime}`
                        : `${abs.periodType} (${abs.startTime}–${abs.endTime})`;
                    const resolvedBarberName =
                      abs.barberId === 'all'
                        ? 'Todos os Barbeiros'
                        : state.barbers.find((b) => b.id === abs.barberId)?.name || abs.barberName;

                    return (
                      <div
                        key={abs.id}
                        className="card-surface rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                          <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center text-base shrink-0">
                            <i className="fa-solid fa-calendar-xmark" />
                          </div>
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-bold text-white text-sm sm:text-base">
                                {resolvedBarberName}
                              </h4>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                  isPast
                                    ? 'bg-white/10 text-gray-400'
                                    : isCurrent
                                      ? 'bg-red-500/15 text-red-400'
                                      : 'bg-amber-500/15 text-amber-400'
                                }`}
                              >
                                {isPast ? 'Encerrada' : isCurrent ? 'Em andamento' : 'Programada'}
                              </span>
                            </div>
                            <p className="text-xs text-gray-300">
                              <i className="fa-regular fa-calendar mr-1 text-amber-400" />
                              <strong>{dateDisplay}</strong> •{' '}
                              <i className="fa-regular fa-clock mr-1 text-amber-400" />
                              {timeLabel}
                            </p>
                            <p className="text-xs text-gray-400">
                              Motivo: <span className="text-gray-200">{abs.reason}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 ml-auto">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAbsence(abs);
                              setAbsenceModalOpen(true);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                          >
                            <i className="fa-solid fa-pen mr-1" /> Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAbsence(abs.id)}
                            className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500 text-xs text-red-400 hover:text-white transition cursor-pointer"
                          >
                            <i className="fa-solid fa-trash mr-1" /> Excluir
                          </button>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          )}

          {/* ABA: CLIENTES */}
          {activeTab === 'clientes' && (
            <div id="tab-clientes" className="admin-tab space-y-5 fade-in">
              <div className="card-surface rounded-2xl p-4">
                <label htmlFor="client-search-input" className="block text-[11px] text-gray-400 mb-1">
                  Buscar Cliente (Nome ou WhatsApp)
                </label>
                <div className="relative flex-1 min-w-[240px]">
                  <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                  <input
                    type="text"
                    id="client-search-input"
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                    placeholder="Buscar cliente por nome ou WhatsApp..."
                    className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="card-surface rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-xs uppercase text-gray-400 bg-white/[0.02]">
                        <th className="py-3.5 px-4">Cliente</th>
                        <th className="py-3.5 px-4">WhatsApp</th>
                        <th className="py-3.5 px-4">Visitas</th>
                        <th className="py-3.5 px-4">Última Visita</th>
                        <th className="py-3.5 px-4 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody id="admin-clients-tbody" className="divide-y divide-white/5 text-sm">
                      {filteredClients.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-gray-400">
                            Nenhum cliente encontrado.
                          </td>
                        </tr>
                      ) : (
                        filteredClients.map((c) => {
                          const cleanWa = c.phone.replace(/\D/g, '');
                          return (
                            <tr key={c.id} className="hover:bg-white/[0.02] transition">
                              <td className="py-3.5 px-4 font-semibold text-white">{c.name}</td>
                              <td className="py-3.5 px-4 text-gray-300">{c.phone}</td>
                              <td className="py-3.5 px-4">
                                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-xs font-bold">
                                  {c.visits}x
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-gray-400 text-xs">
                                {c.lastVisit ? c.lastVisit.split('-').reverse().join('/') : '-'}
                              </td>
                              <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                                <a
                                  href={`https://wa.me/55${cleanWa}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-black text-xs font-semibold transition"
                                >
                                  <i className="fa-brands fa-whatsapp" /> Chamar
                                </a>
                                <button
                                  type="button"
                                  onClick={() => setClientToDelete(c)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-xs font-semibold transition cursor-pointer"
                                >
                                  <i className="fa-solid fa-trash" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ABA: FINANCEIRO */}
          {activeTab === 'financeiro' && (
            <div id="tab-financeiro" className="admin-tab space-y-6 fade-in">
              {/* KPIs Financeiros */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between text-xs uppercase text-gray-400 font-semibold">
                    <span>Faturamento Concluído</span>
                    <i className="fa-solid fa-arrow-trend-up text-emerald-400" />
                  </div>
                  <p id="fin-total-revenue" className="text-2xl sm:text-3xl font-bold text-emerald-400 mt-2">
                    {formatBRL(totalRevenue)}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {completedAppts.length} atendimento(s)
                    {manualIncomeEntries.length > 0
                      ? ` · ${manualIncomeEntries.length} lançamento(s)`
                      : ''}
                  </p>
                </div>

                <div className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between text-xs uppercase text-gray-400 font-semibold">
                    <span>Despesas &amp; Saídas</span>
                    <i className="fa-solid fa-file-invoice-dollar text-red-400" />
                  </div>
                  <p className="text-2xl sm:text-3xl font-bold text-red-400 mt-2 tabular-nums">
                    {formatBRL(totalPaidExpenses)}
                  </p>
                  <p className="text-xs text-amber-400 mt-1">
                    A pagar: {formatBRL(totalPendingExpenses)} ({pendingExpenses.length})
                  </p>
                </div>

                <div className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between text-xs uppercase text-gray-400 font-semibold">
                    <span>Comissões da Equipe</span>
                    <i className="fa-solid fa-percent text-amber-400" />
                  </div>
                  <p id="fin-total-commission" className="text-2xl sm:text-3xl font-bold text-amber-400 mt-2 tabular-nums">
                    {formatBRL(totalCommission)}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    Lucro líquido: <strong className="text-white tabular-nums">{formatBRL(netProfit)}</strong>
                  </p>
                </div>

                <div className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between text-xs uppercase text-gray-400 font-semibold">
                    <span>Saldo Total em Contas</span>
                    <i className="fa-solid fa-building-columns text-sky-400" />
                  </div>
                  <p id="fin-net-profit" className="text-2xl sm:text-3xl font-bold text-white mt-2 tabular-nums">
                    {formatBRL(totalBankBalance)}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {state.bankAccounts.length} conta(s) cadastrada(s)
                  </p>
                </div>
              </div>

              {/* Submenu Financeiro */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFinanceSubTab('resumo')}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
                      financeSubTab === 'resumo'
                        ? 'gold-gradient text-black'
                        : 'bg-[#13151A] text-gray-300 hover:text-white border border-white/10'
                    }`}
                  >
                    <i className="fa-solid fa-chart-pie" /> Resumo &amp; Comissões
                  </button>
                  <button
                    type="button"
                    onClick={() => setFinanceSubTab('lancamentos')}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
                      financeSubTab === 'lancamentos'
                        ? 'gold-gradient text-black'
                        : 'bg-[#13151A] text-gray-300 hover:text-white border border-white/10'
                    }`}
                  >
                    <i className="fa-solid fa-money-bill-transfer" /> Lançamentos
                  </button>
                  <button
                    type="button"
                    onClick={() => setFinanceSubTab('despesas')}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
                      financeSubTab === 'despesas'
                        ? 'gold-gradient text-black'
                        : 'bg-[#13151A] text-gray-300 hover:text-white border border-white/10'
                    }`}
                  >
                    <i className="fa-solid fa-receipt" /> Contas a Pagar
                    {pendingExpenses.length > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                          financeSubTab === 'despesas'
                            ? 'bg-black/20 text-black'
                            : 'bg-red-500/20 text-red-400'
                        }`}
                      >
                        {pendingExpenses.length}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFinanceSubTab('contas')}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
                      financeSubTab === 'contas'
                        ? 'gold-gradient text-black'
                        : 'bg-[#13151A] text-gray-300 hover:text-white border border-white/10'
                    }`}
                  >
                    <i className="fa-solid fa-building-columns" /> Contas Bancárias
                  </button>
                  <button
                    type="button"
                    onClick={() => setFinanceSubTab('categorias')}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
                      financeSubTab === 'categorias'
                        ? 'gold-gradient text-black'
                        : 'bg-[#13151A] text-gray-300 hover:text-white border border-white/10'
                    }`}
                  >
                    <i className="fa-solid fa-tags" /> Categorias
                  </button>
                </div>

                {(financeSubTab === 'resumo' || financeSubTab === 'lancamentos') && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFinancialEntry(null);
                      setFinancialEntryModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl gold-gradient text-black font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <i className="fa-solid fa-plus" /> Novo Lançamento
                  </button>
                )}

                {financeSubTab === 'despesas' && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingExpense(null);
                      setExpenseModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl gold-gradient text-black font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <i className="fa-solid fa-plus" /> Nova Conta a Pagar
                  </button>
                )}

                {financeSubTab === 'contas' && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBankAccount(null);
                      setBankAccountModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl gold-gradient text-black font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <i className="fa-solid fa-plus" /> Nova Conta Bancária
                  </button>
                )}

                {financeSubTab === 'categorias' && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(null);
                      setCategoryModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl gold-gradient text-black font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <i className="fa-solid fa-plus" /> Nova Categoria
                  </button>
                )}
              </div>

              {/* SUB-ABA 1: RESUMO & COMISSÕES */}
              {financeSubTab === 'resumo' && (
                <div className="space-y-6 fade-in">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Saldos por Conta Bancária */}
                    <div className="card-surface rounded-2xl p-5">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold text-white">Saldos das Contas Bancárias</h3>
                        <button
                          type="button"
                          onClick={() => setFinanceSubTab('contas')}
                          className="text-xs text-amber-400 hover:underline cursor-pointer"
                        >
                          Gerenciar contas
                        </button>
                      </div>
                      <div className="space-y-3">
                        {state.bankAccounts.length === 0 ? (
                          <p className="text-xs text-gray-400">
                            Nenhuma conta bancária cadastrada.
                          </p>
                        ) : (
                          state.bankAccounts.map((acc) => (
                            <div
                              key={acc.id}
                              className="flex items-center justify-between p-3.5 rounded-xl bg-[#0B0C0E] border border-white/5"
                            >
                              <div>
                                <p className="font-bold text-white text-sm">{acc.name}</p>
                                <p className="text-xs text-gray-400">{acc.type}</p>
                              </div>
                              <span
                                className={`font-bold text-sm ${
                                  acc.balance >= 0 ? 'text-emerald-400' : 'text-red-400'
                                }`}
                              >
                                {formatBRL(acc.balance)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Entradas por Forma de Pagamento */}
                    <div className="card-surface rounded-2xl p-5">
                      <h3 className="font-bold text-white mb-4">
                        Receitas por Forma de Pagamento
                      </h3>
                      <div className="space-y-3">
                        {(['PIX', 'Cartão Débito', 'Cartão Crédito', 'Dinheiro'] as const).map(
                          (method) => (
                            <div
                              key={method}
                              className="flex items-center justify-between p-3.5 rounded-xl bg-[#0B0C0E] border border-white/5"
                            >
                              <span className="text-sm font-medium text-gray-200">{method}</span>
                              <span className="font-bold text-white text-sm">
                                {formatBRL(paymentTotals[method] || 0)}
                              </span>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Repasse de Comissões por Barbeiro */}
                  <div className="card-surface rounded-2xl p-5">
                    <h3 className="font-bold text-white mb-4">
                      Repasse de Comissões por Barbeiro
                    </h3>
                    <div id="fin-barbers-breakdown" className="space-y-3">
                      {barberBreakdown.length > 0 ? (
                        barberBreakdown.map((item) => (
                          <div
                            key={item.barber.id}
                            className="flex items-center justify-between p-3.5 rounded-xl bg-[#0B0C0E] border border-white/5"
                          >
                            <div>
                              <p className="font-bold text-white text-sm">{item.barber.name}</p>
                              <p className="text-xs text-gray-400">
                                {item.count} atendimento(s) • Produção: {formatBRL(item.rev)} (
                                {item.barber.commission}%)
                              </p>
                            </div>
                            <span className="font-bold text-amber-400 text-sm tabular-nums">
                              {formatBRL(item.comm)}
                            </span>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-gray-400">Nenhum dado disponível.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-ABA: LANÇAMENTOS & EXTRATO */}
              {financeSubTab === 'lancamentos' && (
                <div className="space-y-5 fade-in">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="card-surface rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-xs text-gray-400">Entradas no Extrato</span>
                        <p className="text-xl font-bold text-emerald-400 mt-1 tabular-nums">
                          {formatBRL(ledgerInflows)}
                        </p>
                      </div>
                      <i className="fa-solid fa-arrow-down text-emerald-400 text-xl" />
                    </div>
                    <div className="card-surface rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-xs text-gray-400">Saídas no Extrato</span>
                        <p className="text-xl font-bold text-red-400 mt-1 tabular-nums">
                          {formatBRL(ledgerOutflows)}
                        </p>
                      </div>
                      <i className="fa-solid fa-arrow-up text-red-400 text-xl" />
                    </div>
                    <div className="card-surface rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-xs text-gray-400">Resultado do Filtro</span>
                        <p
                          className={`text-xl font-bold mt-1 tabular-nums ${
                            ledgerNet >= 0 ? 'text-white' : 'text-red-400'
                          }`}
                        >
                          {formatBRL(ledgerNet)}
                        </p>
                      </div>
                      <i className="fa-solid fa-scale-balanced text-amber-400 text-xl" />
                    </div>
                  </div>

                  {/* Filtros */}
                  <div className="card-surface rounded-2xl p-4 flex flex-wrap items-end gap-3">
                    <div className="flex-1 min-w-[200px]">
                      <label htmlFor="entry-search-input" className="block text-[11px] text-gray-400 mb-1">
                        Buscar Lançamento
                      </label>
                      <div className="relative">
                        <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                        <input
                          id="entry-search-input"
                          type="text"
                          value={entrySearch}
                          onChange={(e) => setEntrySearch(e.target.value)}
                          placeholder="Descrição, categoria ou conta..."
                          className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="entry-type-filter" className="block text-[11px] text-gray-400 mb-1">
                        Tipo de Movimentação
                      </label>
                      <select
                        id="entry-type-filter"
                        value={entryTypeFilter}
                        onChange={(e) =>
                          setEntryTypeFilter(e.target.value as 'all' | 'Entrada' | 'Saída')
                        }
                        className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3 py-2 text-xs sm:text-sm text-white"
                      >
                        <option value="all">Entradas e Saídas</option>
                        <option value="Entrada">Somente Entradas</option>
                        <option value="Saída">Somente Saídas</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="entry-account-filter" className="block text-[11px] text-gray-400 mb-1">
                        Conta Bancária
                      </label>
                      <select
                        id="entry-account-filter"
                        value={entryAccountFilter}
                        onChange={(e) => setEntryAccountFilter(e.target.value)}
                        className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3 py-2 text-xs sm:text-sm text-white"
                      >
                        <option value="all">Todas as Contas</option>
                        {state.bankAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Lista de Lançamentos */}
                  <div className="space-y-3">
                    {filteredLedger.length === 0 ? (
                      <div className="card-surface rounded-2xl p-8 text-center space-y-3">
                        <p className="text-sm text-gray-400">
                          Nenhum lançamento financeiro encontrado. Registre entradas, saídas,
                          despesas pagas ou finalize um atendimento para acompanhar a movimentação
                          das contas.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFinancialEntry(null);
                            setFinancialEntryModalOpen(true);
                          }}
                          className="px-4 py-2 rounded-xl gold-gradient text-black font-bold text-xs cursor-pointer"
                        >
                          <i className="fa-solid fa-plus mr-1.5" /> Registrar Primeiro Lançamento
                        </button>
                      </div>
                    ) : (
                      filteredLedger.map((item) => {
                        const isEntrada = item.type === 'Entrada';
                        return (
                          <div
                            key={item.uid}
                            className="p-4 rounded-xl bg-[#13151A] border border-white/10 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm shrink-0 ${
                                  isEntrada
                                    ? 'bg-emerald-500/15 text-emerald-400'
                                    : 'bg-red-500/15 text-red-400'
                                }`}
                              >
                                <i
                                  className={`fa-solid ${
                                    isEntrada ? 'fa-arrow-down' : 'fa-arrow-up'
                                  }`}
                                />
                              </div>
                              <div className="min-w-0 space-y-0.5">
                                <h4 className="font-bold text-white text-sm truncate">
                                  {item.description}
                                </h4>
                                <p className="text-xs text-gray-400 flex flex-wrap items-center gap-x-1.5">
                                  <span>{item.date.split('-').reverse().join('/')}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{item.category}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{item.payment}</span>
                                  <span aria-hidden="true">·</span>
                                  <strong className="text-gray-200">{item.bankAccountName}</strong>
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 ml-auto">
                              <span
                                className={`font-bold text-base tabular-nums mr-1 ${
                                  isEntrada ? 'text-emerald-400' : 'text-red-400'
                                }`}
                              >
                                {isEntrada ? '+' : '-'} {formatBRL(item.amount)}
                              </span>

                              {item.kind === 'manual' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingFinancialEntry(item.sourceEntry);
                                      setFinancialEntryModalOpen(true);
                                    }}
                                    title="Editar lançamento"
                                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                                  >
                                    <i className="fa-solid fa-pen" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteFinancialEntry(item.sourceEntry.id)}
                                    title="Excluir lançamento e estornar saldo"
                                    className="px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500 text-xs text-red-400 hover:text-white transition cursor-pointer"
                                  >
                                    <i className="fa-solid fa-trash" />
                                  </button>
                                </>
                              )}

                              {item.kind === 'expense' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onRevertExpense(item.sourceExpense.id)}
                                    title="Estornar baixa e voltar para Pendente"
                                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 text-amber-400 hover:text-black text-xs font-semibold transition cursor-pointer"
                                  >
                                    <i className="fa-solid fa-rotate-left mr-1" /> Estornar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingExpense(item.sourceExpense);
                                      setExpenseModalOpen(true);
                                    }}
                                    title="Editar conta a pagar"
                                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                                  >
                                    <i className="fa-solid fa-pen" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteExpense(item.sourceExpense.id)}
                                    title="Excluir conta a pagar e estornar saldo"
                                    className="px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500 text-xs text-red-400 hover:text-white transition cursor-pointer"
                                  >
                                    <i className="fa-solid fa-trash" />
                                  </button>
                                </>
                              )}

                              {item.kind === 'appointment' && (
                                <button
                                  type="button"
                                  onClick={() => onRevertAppointment(item.sourceAppt.id)}
                                  title="Estornar pagamento e reabrir atendimento"
                                  className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 text-amber-400 hover:text-black text-xs font-semibold transition cursor-pointer"
                                >
                                  <i className="fa-solid fa-rotate-left mr-1" /> Estornar
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* SUB-ABA 2: DESPESAS & CONTAS A PAGAR */}
              {financeSubTab === 'despesas' && (
                <div className="space-y-5 fade-in">
                  {/* Resumo Contas a Pagar */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="card-surface rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-xs text-gray-400">Contas a Pagar (Pendentes)</span>
                        <p className="text-xl font-bold text-amber-400 mt-1">
                          {formatBRL(totalPendingExpenses)}
                        </p>
                      </div>
                      <i className="fa-solid fa-clock text-amber-400 text-xl" />
                    </div>
                    <div className="card-surface rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-xs text-gray-400">Contas Vencidas</span>
                        <p className="text-xl font-bold text-red-400 mt-1">
                          {overdueExpensesCount} conta(s)
                        </p>
                      </div>
                      <i className="fa-solid fa-triangle-exclamation text-red-400 text-xl" />
                    </div>
                    <div className="card-surface rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-xs text-gray-400">Total Contas Pagas</span>
                        <p className="text-xl font-bold text-emerald-400 mt-1">
                          {formatBRL(totalPaidExpenses)}
                        </p>
                      </div>
                      <i className="fa-solid fa-circle-check text-emerald-400 text-xl" />
                    </div>
                  </div>

                  {/* Filtros de Contas a Pagar */}
                  <div className="card-surface rounded-2xl p-4 flex flex-wrap items-end gap-3">
                    <div className="flex-1 min-w-[200px]">
                      <label htmlFor="expense-search-input" className="block text-[11px] text-gray-400 mb-1">
                        Buscar Conta a Pagar
                      </label>
                      <div className="relative">
                        <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                        <input
                          id="expense-search-input"
                          type="text"
                          value={expenseSearch}
                          onChange={(e) => setExpenseSearch(e.target.value)}
                          placeholder="Descrição da conta a pagar..."
                          className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="expense-status-filter" className="block text-[11px] text-gray-400 mb-1">
                        Status
                      </label>
                      <select
                        id="expense-status-filter"
                        value={expenseStatusFilter}
                        onChange={(e) =>
                          setExpenseStatusFilter(e.target.value as 'all' | 'Pendente' | 'Pago')
                        }
                        className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3 py-2 text-xs sm:text-sm text-white"
                      >
                        <option value="all">Todos os Status</option>
                        <option value="Pendente">Pendentes (A Pagar)</option>
                        <option value="Pago">Pagas</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="expense-category-filter" className="block text-[11px] text-gray-400 mb-1">
                        Categoria
                      </label>
                      <select
                        id="expense-category-filter"
                        value={expenseCategoryFilter}
                        onChange={(e) => setExpenseCategoryFilter(e.target.value)}
                        className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3 py-2 text-xs sm:text-sm text-white"
                      >
                        <option value="all">Todas as Categorias</option>
                        {state.expenseCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Lista de Contas a Pagar */}
                  <div className="space-y-3">
                    {filteredExpenses.length === 0 ? (
                      <div className="card-surface rounded-2xl p-8 text-center text-sm text-gray-400">
                        Nenhuma conta a pagar encontrada. Clique em &quot;Nova Conta a Pagar&quot;
                        para registrar.
                      </div>
                    ) : (
                      filteredExpenses.map((exp) => {
                        const isOverdue = exp.status === 'Pendente' && exp.dueDate < todayStr;
                        const isDueToday = exp.status === 'Pendente' && exp.dueDate === todayStr;
                        return (
                          <div
                            key={exp.id}
                            className="p-4 rounded-xl bg-[#13151A] border border-white/10 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="font-bold text-white text-sm">{exp.description}</h4>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                    exp.status === 'Pago'
                                      ? 'bg-emerald-500/15 text-emerald-400'
                                      : isOverdue
                                        ? 'bg-red-500/20 text-red-400'
                                        : 'bg-amber-500/15 text-amber-400'
                                  }`}
                                >
                                  {exp.status === 'Pago'
                                    ? 'Pago'
                                    : isOverdue
                                      ? 'Vencida'
                                      : isDueToday
                                        ? 'Vence Hoje'
                                        : 'Pendente'}
                                </span>
                                <span className="text-xs text-gray-400">• {exp.category}</span>
                              </div>
                              <p className="text-xs text-gray-400">
                                Vencimento:{' '}
                                <strong className="text-gray-200">
                                  {exp.dueDate.split('-').reverse().join('/')}
                                </strong>
                                {exp.status === 'Pago' && (
                                  <>
                                    {' '}
                                    • Pago em{' '}
                                    <span className="text-emerald-400">
                                      {(exp.paidDate || exp.dueDate).split('-').reverse().join('/')}
                                    </span>{' '}
                                    • Saiu de:{' '}
                                    <strong className="text-white">
                                      {exp.bankAccountName || 'Conta não informada'}
                                    </strong>
                                  </>
                                )}
                                {exp.notes ? ` • ${exp.notes}` : ''}
                              </p>
                            </div>

                            <div className="flex items-center gap-2.5">
                              <span className="font-bold text-base text-white mr-1">
                                {formatBRL(exp.amount)}
                              </span>
                              {exp.status === 'Pendente' ? (
                                <button
                                  type="button"
                                  onClick={() => setPayingExpense(exp)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-black text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                                >
                                  <i className="fa-solid fa-money-check-dollar" /> Dar Baixa
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onRevertExpense(exp.id)}
                                  title="Estornar baixa e voltar para Pendente"
                                  className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 text-amber-400 hover:text-black text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                                >
                                  <i className="fa-solid fa-rotate-left" /> Estornar
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingExpense(exp);
                                  setExpenseModalOpen(true);
                                }}
                                title="Editar"
                                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                              >
                                <i className="fa-solid fa-pen" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteExpense(exp.id)}
                                title="Excluir"
                                className="px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500 text-xs text-red-400 hover:text-white transition cursor-pointer"
                              >
                                <i className="fa-solid fa-trash" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* SUB-ABA 3: CONTAS BANCÁRIAS */}
              {financeSubTab === 'contas' && (
                <div className="space-y-5 fade-in">
                  {state.bankAccounts.length === 0 ? (
                    <div className="card-surface rounded-2xl p-8 text-center text-sm text-gray-400">
                      Nenhuma conta bancária cadastrada. Cadastre sua conta corrente ou caixa físico
                      para controlar entradas e saídas.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {state.bankAccounts.map((acc) => (
                        <div
                          key={acc.id}
                          className="card-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-11 h-11 rounded-xl gold-gradient text-black flex items-center justify-center text-lg shrink-0">
                                <i
                                  className={`fa-solid ${
                                    acc.type === 'Dinheiro / Caixa'
                                      ? 'fa-cash-register'
                                      : 'fa-building-columns'
                                  }`}
                                />
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-bold text-white truncate">{acc.name}</h4>
                                <p className="text-xs text-gray-400 truncate">{acc.type}</p>
                              </div>
                            </div>
                          </div>

                          <div>
                            <span className="text-[11px] uppercase text-gray-400 font-semibold">
                              Saldo Atual
                            </span>
                            <p
                              className={`text-2xl font-bold mt-0.5 ${
                                acc.balance >= 0 ? 'text-emerald-400' : 'text-red-400'
                              }`}
                            >
                              {formatBRL(acc.balance)}
                            </p>
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBankAccount(acc);
                                setBankAccountModalOpen(true);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                            >
                              <i className="fa-solid fa-pen mr-1" /> Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteBankAccount(acc.id)}
                              className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500 text-xs text-red-400 hover:text-white transition cursor-pointer"
                            >
                              <i className="fa-solid fa-trash mr-1" /> Excluir
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SUB-ABA 4: CATEGORIAS (RECEITA E DESPESA) */}
              {financeSubTab === 'categorias' && (
                <div className="space-y-8 fade-in">
                  {/* Categorias de Receita */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-white flex items-center gap-2">
                        <i className="fa-solid fa-arrow-down text-emerald-400" /> Categorias de
                        Receita
                      </h3>
                      <span className="text-xs text-gray-400">
                        {state.incomeCategories.length} cadastrada(s)
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {state.incomeCategories.map((cat) => {
                        const usageCount = state.financialEntries.filter(
                          (f) => f.type === 'Entrada' && f.category === cat
                        ).length;
                        return (
                          <div
                            key={`rec_${cat}`}
                            className="card-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
                          >
                            <div className="flex items-center gap-3.5">
                              <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center justify-center text-base shrink-0">
                                <i className="fa-solid fa-arrow-down" />
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-bold text-white truncate">{cat}</h4>
                                <p className="text-xs text-gray-400">
                                  Receita · {usageCount} lançamento(s)
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCategory({ name: cat, kind: 'Receita' });
                                  setCategoryModalOpen(true);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                              >
                                <i className="fa-solid fa-pen mr-1" /> Alterar
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteCategory(cat, 'Receita')}
                                className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500 text-xs text-red-400 hover:text-white transition cursor-pointer"
                              >
                                <i className="fa-solid fa-trash mr-1" /> Excluir
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Categorias de Despesa */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-white flex items-center gap-2">
                        <i className="fa-solid fa-arrow-up text-red-400" /> Categorias de Despesa
                      </h3>
                      <span className="text-xs text-gray-400">
                        {state.expenseCategories.length} cadastrada(s)
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {state.expenseCategories.map((cat) => {
                        const usageCount =
                          state.expenses.filter((e) => e.category === cat).length +
                          state.financialEntries.filter(
                            (f) => f.type === 'Saída' && f.category === cat
                          ).length;
                        return (
                          <div
                            key={`desp_${cat}`}
                            className="card-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
                          >
                            <div className="flex items-center gap-3.5">
                              <div className="w-11 h-11 rounded-xl gold-gradient text-black flex items-center justify-center text-base shrink-0">
                                <i className="fa-solid fa-tags" />
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-bold text-white truncate">{cat}</h4>
                                <p className="text-xs text-gray-400">
                                  Despesa · {usageCount} registro(s)
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCategory({ name: cat, kind: 'Despesa' });
                                  setCategoryModalOpen(true);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                              >
                                <i className="fa-solid fa-pen mr-1" /> Alterar
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteCategory(cat, 'Despesa')}
                                className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500 text-xs text-red-400 hover:text-white transition cursor-pointer"
                              >
                                <i className="fa-solid fa-trash mr-1" /> Excluir
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ABA: EMPRESAS & ACESSOS */}
          {activeTab === 'empresas' && !isSecondary && (
            <div id="tab-empresas" className="admin-tab space-y-6 fade-in">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  Empresas & Controle de Acesso
                </h2>
                <p className="text-xs sm:text-sm text-gray-400 mt-1">
                  Crie empresas com bancos de dados totalmente isolados, defina o administrador principal de cada cliente e gerencie os acessos.
                </p>
              </div>

              {!isCloudConnected ? (
                <div className="card-surface rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-base text-white flex items-center gap-2">
                      <i className="fa-solid fa-cloud-arrow-up text-amber-400" /> Conecte sua Conta Google
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-400 mt-1">
                      Para criar bancos de dados isolados e gerenciar acessos por Gmail na nuvem, conecte uma conta Google autorizada.
                    </p>
                  </div>
                  {onConnectGoogleCloud && (
                    <button
                      type="button"
                      onClick={() => void onConnectGoogleCloud()}
                      className="px-5 py-2.5 rounded-xl gold-gradient text-black font-bold text-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                    >
                      <i className="fa-brands fa-google" /> Conectar Conta Google
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Card 1: Empresas / Clientes (Bancos Isolados) */}
                  <div className="card-surface rounded-2xl p-5 sm:p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shrink-0">
                          <i className="fa-solid fa-building text-lg" />
                        </div>
                        <div>
                          <h3 className="font-bold text-base text-white">
                            Empresas / Clientes (Bancos Isolados)
                          </h3>
                          <p className="text-xs text-gray-400 mt-0.5 max-w-3xl">
                            Cada empresa possui seu próprio banco de dados na nuvem. O Administrador Principal pode cadastrar e-mails secundários apenas dentro da sua empresa.
                          </p>
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-semibold text-gray-300 tabular-nums shrink-0">
                        {visibleCompanies.length} empresa(s)
                      </span>
                    </div>

                    {isMaster && (
                      <form
                        onSubmit={(e) => void handleCreateCompanySubmit(e)}
                        className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                      >
                        <div className="md:col-span-4">
                          <label
                            htmlFor="empresa-nome-input"
                            className="block text-xs font-semibold text-gray-400 mb-1.5"
                          >
                            Nome da empresa
                          </label>
                          <input
                            id="empresa-nome-input"
                            type="text"
                            required
                            value={newCompanyName}
                            onChange={(e) => setNewCompanyName(e.target.value)}
                            placeholder="Nome da empresa (ex.: Empresa do Thales)"
                            className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-400"
                          />
                        </div>
                        <div className="md:col-span-4">
                          <label
                            htmlFor="empresa-admin-email-input"
                            className="block text-xs font-semibold text-gray-400 mb-1.5"
                          >
                            Gmail do Administrador Principal (opcional)
                          </label>
                          <input
                            id="empresa-admin-email-input"
                            type="email"
                            value={newCompanyOwnerEmail}
                            onChange={(e) => setNewCompanyOwnerEmail(e.target.value)}
                            placeholder="Gmail do Administrador Principal (opcional)"
                            className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-400"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label
                            htmlFor="empresa-admin-nome-input"
                            className="block text-xs font-semibold text-gray-400 mb-1.5"
                          >
                            Nome do Admin
                          </label>
                          <input
                            id="empresa-admin-nome-input"
                            type="text"
                            value={newCompanyOwnerName}
                            onChange={(e) => setNewCompanyOwnerName(e.target.value)}
                            placeholder="Nome do Admin"
                            className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-400"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <button
                            type="submit"
                            disabled={creatingCompany}
                            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                          >
                            <i className="fa-solid fa-plus" />{' '}
                            {creatingCompany ? 'Criando...' : 'Criar Empresa'}
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="rounded-xl border border-white/10 bg-[#0B0C0E]/60 divide-y divide-white/10 overflow-hidden">
                      {isMaster && (
                        <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <i className="fa-solid fa-crown text-amber-400 text-sm shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-white truncate">
                                Meu Ambiente Pessoal (Master)
                              </p>
                              <p className="text-xs text-gray-400 truncate">
                                Exclusivo de {OWNER_ADMIN_EMAIL} — invisível para clientes
                              </p>
                            </div>
                          </div>
                          {activeTenantId === INDIVIDUAL_TENANT_ID ? (
                            <span className="px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold shrink-0">
                              Em uso agora
                            </span>
                          ) : (
                            onSwitchTenant && (
                              <button
                                type="button"
                                onClick={() => onSwitchTenant(INDIVIDUAL_TENANT_ID)}
                                className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition cursor-pointer shrink-0"
                              >
                                Acessar
                              </button>
                            )
                          )}
                        </div>
                      )}

                      {visibleCompanies.length === 0 ? (
                        <div className="px-4 py-5 text-center text-xs sm:text-sm text-gray-400">
                          Nenhuma empresa criada ainda. Preencha o nome acima e o Gmail do administrador principal para começar.
                        </div>
                      ) : (
                        visibleCompanies.map((company) => {
                          const isCurrent = activeTenantId === company.id;
                          const isConfirmingDelete = confirmDeleteCompanyId === company.id;
                          return (
                            <div
                              key={company.id}
                              className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 flex items-center justify-center shrink-0">
                                  <i className="fa-solid fa-store text-xs" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-white truncate">
                                    {company.name}
                                  </p>
                                  <p className="text-xs text-gray-400 truncate">
                                    {company.ownerEmail
                                      ? `Admin Principal: ${
                                          company.ownerName ? `${company.ownerName} · ` : ''
                                        }${company.ownerEmail}`
                                      : 'Banco isolado ativo'}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => void handleCopyCompanyLink(company.id, company.name)}
                                  title="Copiar link exclusivo de agendamento desta empresa"
                                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                                >
                                  <i className="fa-solid fa-link text-amber-400" /> Copiar Link
                                </button>

                                {isCurrent ? (
                                  <span className="px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
                                    Em uso agora
                                  </span>
                                ) : (
                                  isMaster &&
                                  onSwitchTenant && (
                                    <button
                                      type="button"
                                      onClick={() => onSwitchTenant(company.id)}
                                      className="px-3.5 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500 border border-indigo-500/40 text-indigo-200 hover:text-white text-xs font-semibold transition cursor-pointer"
                                    >
                                      Acessar
                                    </button>
                                  )
                                )}

                                {isMaster &&
                                  onDeleteCompany &&
                                  (isConfirmingDelete ? (
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          void onDeleteCompany(company.id);
                                          setConfirmDeleteCompanyId(null);
                                        }}
                                        className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition cursor-pointer"
                                      >
                                        Confirmar Exclusão
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteCompanyId(null)}
                                        className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-gray-300 text-xs font-semibold transition cursor-pointer"
                                      >
                                        Cancelar
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteCompanyId(company.id)}
                                      title="Excluir empresa"
                                      className="w-8 h-8 rounded-lg bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white flex items-center justify-center transition cursor-pointer"
                                    >
                                      <i className="fa-solid fa-trash-can text-xs" />
                                    </button>
                                  ))}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Card 2: Usuários Gmail por Empresa */}
                  <div className="card-surface rounded-2xl p-5 sm:p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                          <i className="fa-solid fa-envelope-circle-check text-lg" />
                        </div>
                        <div>
                          <h3 className="font-bold text-base text-white">
                            Usuários Gmail por Empresa
                          </h3>
                          <p className="text-xs text-gray-400 mt-0.5">
                            Vincule cada Gmail à empresa correta e defina se é Administrador Principal ou Usuário Secundário.
                          </p>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="filtro-usuarios-empresa" className="sr-only">
                          Filtrar usuários por empresa
                        </label>
                        <select
                          id="filtro-usuarios-empresa"
                          value={userCompanyFilter}
                          onChange={(e) => setUserCompanyFilter(e.target.value)}
                          className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold text-white focus:outline-none focus:border-emerald-400"
                        >
                          {isMaster ? (
                            <>
                              <option value="all">Todas ({visibleUsers.length})</option>
                              <option value={INDIVIDUAL_TENANT_ID}>Individual</option>
                              {visibleCompanies.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </>
                          ) : (
                            <option value={accessProfile?.companyId || ''}>
                              {accessProfile?.companyName || 'Minha Empresa'} ({visibleUsers.length})
                            </option>
                          )}
                        </select>
                      </div>
                    </div>

                    <form
                      onSubmit={(e) => void handleSaveAccessUserSubmit(e)}
                      className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                    >
                      <div className="md:col-span-3">
                        <label
                          htmlFor="usuario-gmail-input"
                          className="block text-xs font-semibold text-gray-400 mb-1.5"
                        >
                          E-mail Gmail
                        </label>
                        <input
                          id="usuario-gmail-input"
                          type="email"
                          required
                          value={newUserEmail}
                          onChange={(e) => setNewUserEmail(e.target.value)}
                          placeholder="ex.: cliente@gmail.com"
                          className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400"
                        />
                      </div>

                      <div className="md:col-span-3">
                        <label
                          htmlFor="usuario-nome-input"
                          className="block text-xs font-semibold text-gray-400 mb-1.5"
                        >
                          Nome / identificação
                        </label>
                        <input
                          id="usuario-nome-input"
                          type="text"
                          required
                          value={newUserName}
                          onChange={(e) => setNewUserName(e.target.value)}
                          placeholder="Nome / identificação"
                          className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label
                          htmlFor="usuario-empresa-select"
                          className="block text-xs font-semibold text-gray-400 mb-1.5"
                        >
                          Empresa
                        </label>
                        <select
                          id="usuario-empresa-select"
                          value={isMaster ? newUserCompanyId : accessProfile?.companyId || ''}
                          disabled={!isMaster}
                          onChange={(e) => setNewUserCompanyId(e.target.value)}
                          className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3 py-2.5 text-sm text-white disabled:opacity-70 focus:outline-none focus:border-emerald-400"
                        >
                          {isMaster && <option value={INDIVIDUAL_TENANT_ID}>Individual</option>}
                          {visibleCompanies.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-2">
                        <label
                          htmlFor="usuario-papel-select"
                          className="block text-xs font-semibold text-gray-400 mb-1.5"
                        >
                          Nível de Acesso
                        </label>
                        <select
                          id="usuario-papel-select"
                          value={isMaster ? newUserRole : 'secundario'}
                          disabled={!isMaster}
                          onChange={(e) => setNewUserRole(e.target.value as CompanyUserRole)}
                          className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3 py-2.5 text-sm text-white disabled:opacity-70 focus:outline-none focus:border-emerald-400"
                        >
                          <option value="secundario">Secundário</option>
                          {isMaster && (
                            <option value="principal">Administrador Principal</option>
                          )}
                        </select>
                      </div>

                      <div className="md:col-span-2">
                        <button
                          type="submit"
                          disabled={savingAccessUser}
                          className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                        >
                          <i className="fa-solid fa-plus" />{' '}
                          {savingAccessUser ? 'Liberando...' : 'Liberar'}
                        </button>
                      </div>
                    </form>

                    <div className="rounded-xl border border-white/10 bg-[#0B0C0E]/60 divide-y divide-white/10 overflow-hidden">
                      {isMaster &&
                        (userCompanyFilter === 'all' ||
                          userCompanyFilter === INDIVIDUAL_TENANT_ID) && (
                          <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <i className="fa-solid fa-crown text-amber-400 text-sm shrink-0" />
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-white truncate">
                                  {OWNER_ADMIN_EMAIL}
                                </p>
                                <p className="text-xs text-gray-400 truncate">
                                  Proprietário Master (Desenvolvedor) — invisível nas listas dos clientes
                                </p>
                              </div>
                            </div>
                            <span className="px-3 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-bold shrink-0">
                              Master
                            </span>
                          </div>
                        )}

                      {filteredAccessUsers.length === 0 ? (
                        <div className="px-4 py-5 text-center text-xs sm:text-sm text-gray-400">
                          Nenhum e-mail encontrado neste filtro.
                        </div>
                      ) : (
                        filteredAccessUsers.map((userItem) => {
                          const resolvedCompanyName =
                            userItem.companyId === INDIVIDUAL_TENANT_ID
                              ? 'Individual'
                              : companies.find((c) => c.id === userItem.companyId)?.name ||
                                userItem.companyName;
                          const canDelete =
                            Boolean(onDeleteAccessUser) &&
                            (isMaster ||
                              (userItem.role === 'secundario' &&
                                userItem.email.toLowerCase() !==
                                  (cloudUserEmail || '').toLowerCase()));
                          const isConfirmingRemove =
                            confirmDeleteUserEmail === userItem.email;

                          return (
                            <div
                              key={userItem.email}
                              className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-center justify-center shrink-0">
                                  <i className="fa-solid fa-user-check text-xs" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-white truncate">
                                    {userItem.email}
                                  </p>
                                  <p className="text-xs text-gray-400 truncate">
                                    {userItem.name} ·{' '}
                                    <span className="text-gray-300 font-medium">
                                      {resolvedCompanyName}
                                    </span>
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                                    userItem.role === 'principal'
                                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                                      : 'bg-white/5 border-white/10 text-gray-300'
                                  }`}
                                >
                                  {userItem.role === 'principal'
                                    ? 'Administrador Principal'
                                    : 'Secundário'}
                                </span>

                                {canDelete &&
                                  (isConfirmingRemove ? (
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          void onDeleteAccessUser?.(userItem.email);
                                          setConfirmDeleteUserEmail(null);
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition cursor-pointer"
                                      >
                                        Remover
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteUserEmail(null)}
                                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-gray-300 text-xs font-semibold transition cursor-pointer"
                                      >
                                        Cancelar
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteUserEmail(userItem.email)}
                                      title="Remover acesso deste Gmail"
                                      className="w-8 h-8 rounded-lg bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white flex items-center justify-center transition cursor-pointer"
                                    >
                                      <i className="fa-solid fa-trash-can text-xs" />
                                    </button>
                                  ))}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ABA: CONFIGURAÇÕES */}
          {activeTab === 'configuracoes' && (
            <div id="tab-configuracoes" className="admin-tab space-y-6 fade-in">
              <form onSubmit={handleSettingsSubmit} className="space-y-6">
                {/* Identidade Visual e Logomarca */}
                <div className="card-surface rounded-2xl p-6 space-y-5">
                  <h3 className="font-bold text-lg text-white border-b border-white/10 pb-3 flex items-center gap-2">
                    <i className="fa-solid fa-store text-amber-400" /> Identidade da Barbearia &amp;
                    Logomarca
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-2">
                        Logomarca
                      </label>
                      <div className="border-2 border-dashed border-white/15 rounded-2xl p-4 text-center hover:border-amber-500/50 transition">
                        {settingsForm.logo ? (
                          <img
                            id="settings-logo-preview"
                            src={settingsForm.logo}
                            alt="Logo"
                            referrerPolicy="no-referrer"
                            className="w-24 h-24 object-cover rounded-xl mx-auto mb-3 border border-white/10"
                          />
                        ) : (
                          <div
                            id="settings-logo-placeholder"
                            className="w-20 h-20 rounded-xl gold-gradient text-black flex items-center justify-center text-2xl mx-auto mb-3"
                          >
                            <i className="fa-solid fa-scissors" />
                          </div>
                        )}
                        <input
                          ref={logoInputRef}
                          type="file"
                          id="settings-logo-file"
                          accept="image/*"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => logoInputRef.current?.click()}
                            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
                          >
                            Escolher Imagem
                          </button>
                          <button
                            type="button"
                            onClick={() => setSettingsForm((prev) => ({ ...prev, logo: '' }))}
                            className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-xs font-semibold text-red-400 cursor-pointer"
                          >
                            Remover
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                          Nome da Barbearia *
                        </label>
                        <input
                          type="text"
                          id="set-shop-name"
                          required
                          value={settingsForm.name}
                          onChange={(e) =>
                            setSettingsForm((prev) => ({ ...prev, name: e.target.value }))
                          }
                          className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                          WhatsApp Oficial *
                        </label>
                        <input
                          type="text"
                          id="set-shop-phone"
                          required
                          placeholder="5538999999999"
                          value={settingsForm.phone}
                          onChange={(e) =>
                            setSettingsForm((prev) => ({ ...prev, phone: e.target.value }))
                          }
                          className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                          Slogan / Subtítulo
                        </label>
                        <input
                          type="text"
                          id="set-shop-slogan"
                          value={settingsForm.slogan}
                          onChange={(e) =>
                            setSettingsForm((prev) => ({ ...prev, slogan: e.target.value }))
                          }
                          className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Endereço Completo */}
                <div className="card-surface rounded-2xl p-6 space-y-4">
                  <h3 className="font-bold text-lg text-white border-b border-white/10 pb-3 flex items-center gap-2">
                    <i className="fa-solid fa-location-dot text-amber-400" /> Endereço Completo
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                        CEP
                      </label>
                      <input
                        type="text"
                        id="set-cep"
                        value={settingsForm.cep}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({ ...prev, cep: e.target.value }))
                        }
                        className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                        Rua / Avenida
                      </label>
                      <input
                        type="text"
                        id="set-street"
                        value={settingsForm.street}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({ ...prev, street: e.target.value }))
                        }
                        className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                        Número
                      </label>
                      <input
                        type="text"
                        id="set-number"
                        value={settingsForm.number}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({ ...prev, number: e.target.value }))
                        }
                        className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                        Bairro
                      </label>
                      <input
                        type="text"
                        id="set-neighborhood"
                        value={settingsForm.neighborhood}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({ ...prev, neighborhood: e.target.value }))
                        }
                        className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                        Cidade
                      </label>
                      <input
                        type="text"
                        id="set-city"
                        value={settingsForm.city}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({ ...prev, city: e.target.value }))
                        }
                        className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                        Estado (UF)
                      </label>
                      <input
                        type="text"
                        id="set-state"
                        maxLength={2}
                        value={settingsForm.state}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({ ...prev, state: e.target.value }))
                        }
                        className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white uppercase"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                        Link Google Maps
                      </label>
                      <input
                        type="url"
                        id="set-maps-url"
                        placeholder="https://maps.google.com/..."
                        value={settingsForm.mapsUrl}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({ ...prev, mapsUrl: e.target.value }))
                        }
                        className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Dias e Horários de Funcionamento */}
                <div className="card-surface rounded-2xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <h3 className="font-bold text-lg text-white flex items-center gap-2">
                      <i className="fa-solid fa-clock text-amber-400" /> Dias e Horários de
                      Funcionamento
                    </h3>
                    <button
                      type="button"
                      onClick={copyMondayToWeekdays}
                      className="text-xs text-amber-400 hover:underline font-medium cursor-pointer"
                    >
                      Replicar Segunda para Ter–Sex
                    </button>
                  </div>
                  <div id="settings-hours-list" className="space-y-2.5">
                    {settingsForm.hours.map((h, idx) => (
                      <div
                        key={h.day}
                        className="p-3 rounded-xl bg-[#0B0C0E] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
                      >
                        <label className="flex items-center gap-2.5 min-w-[150px] font-semibold text-white cursor-pointer">
                          <input
                            type="checkbox"
                            checked={h.open}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setSettingsForm((prev) => ({
                                ...prev,
                                hours: prev.hours.map((item, i) =>
                                  i === idx ? { ...item, open: checked } : item
                                ),
                              }));
                            }}
                            className="accent-amber-500 w-4 h-4"
                          />
                          <span>{h.day}</span>
                        </label>
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <label className="flex flex-col gap-1 text-gray-400">
                            <span className="text-[11px]">Abertura</span>
                            <input
                              type="time"
                              value={h.start}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSettingsForm((prev) => ({
                                  ...prev,
                                  hours: prev.hours.map((item, i) =>
                                    i === idx ? { ...item, start: val } : item
                                  ),
                                }));
                              }}
                              className="bg-[#13151A] border border-white/15 rounded-lg px-2 py-1 text-white"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-gray-400">
                            <span className="text-[11px]">Fechamento</span>
                            <input
                              type="time"
                              value={h.end}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSettingsForm((prev) => ({
                                  ...prev,
                                  hours: prev.hours.map((item, i) =>
                                    i === idx ? { ...item, end: val } : item
                                  ),
                                }));
                              }}
                              className="bg-[#13151A] border border-white/15 rounded-lg px-2 py-1 text-white"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-gray-400">
                            <span className="text-[11px]">Início Almoço</span>
                            <input
                              type="time"
                              value={h.lunchStart}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSettingsForm((prev) => ({
                                  ...prev,
                                  hours: prev.hours.map((item, i) =>
                                    i === idx ? { ...item, lunchStart: val } : item
                                  ),
                                }));
                              }}
                              className="bg-[#13151A] border border-white/15 rounded-lg px-2 py-1 text-white"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-gray-400">
                            <span className="text-[11px]">Fim Almoço</span>
                            <input
                              type="time"
                              value={h.lunchEnd}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSettingsForm((prev) => ({
                                  ...prev,
                                  hours: prev.hours.map((item, i) =>
                                    i === idx ? { ...item, lunchEnd: val } : item
                                  ),
                                }));
                              }}
                              className="bg-[#13151A] border border-white/15 rounded-lg px-2 py-1 text-white"
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Credenciais de Acesso */}
                <div className="card-surface rounded-2xl p-6 space-y-4">
                  <h3 className="font-bold text-lg text-white border-b border-white/10 pb-3 flex items-center gap-2">
                    <i className="fa-solid fa-key text-amber-400" /> Acesso à Área do Barbeiro
                    (Login e Senha)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                        Usuário Administrativo
                      </label>
                      <input
                        type="text"
                        id="set-admin-user"
                        required
                        value={settingsForm.adminUser}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({ ...prev, adminUser: e.target.value }))
                        }
                        className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                        Senha Administrativa
                      </label>
                      <input
                        type="text"
                        id="set-admin-pass"
                        required
                        value={settingsForm.adminPass}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({ ...prev, adminPass: e.target.value }))
                        }
                        className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Sincronização na Nuvem */}
                <div className="card-surface rounded-2xl p-6 space-y-4">
                  <h3 className="font-bold text-lg text-white border-b border-white/10 pb-3 flex items-center gap-2">
                    <i className="fa-solid fa-cloud text-amber-400" /> Sincronização na Nuvem
                  </h3>
                  {isCloudConnected ? (
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-sm text-white font-semibold">
                          Conta conectada: <span className="text-amber-400">{cloudUserEmail}</span>
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                          Todos os agendamentos, clientes, contas bancárias, lançamentos e configurações são salvos automaticamente na nuvem.
                        </p>
                      </div>
                      {onForcePushLocalToCloud && (
                        <button
                          type="button"
                          onClick={() => void onForcePushLocalToCloud()}
                          className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition cursor-pointer flex items-center gap-2"
                        >
                          <i className="fa-solid fa-cloud-arrow-up text-amber-400" />
                          Reenviar Dados para a Nuvem
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-sm text-white font-semibold">
                          Sincronização em nuvem desativada neste navegador
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                          Entre com sua conta Google autorizada para manter os dados sincronizados em todos os seus aparelhos.
                        </p>
                      </div>
                      {onConnectGoogleCloud && (
                        <button
                          type="button"
                          onClick={() => void onConnectGoogleCloud()}
                          className="px-4 py-2.5 rounded-xl gold-gradient text-black font-bold text-xs transition cursor-pointer flex items-center gap-2"
                        >
                          <i className="fa-brands fa-google" /> Conectar Conta Google
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-6 py-3 rounded-xl gold-gradient text-black font-bold text-sm shadow-lg hover:brightness-110 transition cursor-pointer"
                  >
                    <i className="fa-solid fa-floppy-disk mr-1.5" /> Salvar Todas as Configurações
                  </button>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>

      {/* Modais Auxiliares */}
      <NewBookingModal
        isOpen={showNewBookingModal}
        services={state.services}
        barbers={state.barbers}
        appointments={state.appointments}
        absences={state.absences}
        hours={state.settings.hours}
        defaultBarberId={newBookingDefaultBarberId}
        defaultDate={newBookingDefaultDate}
        onClose={() => {
          setShowNewBookingModal(false);
          setNewBookingDefaultBarberId(undefined);
          setNewBookingDefaultDate(undefined);
        }}
        onSave={(data) => {
          onAddManualBooking(data);
          setShowNewBookingModal(false);
          setNewBookingDefaultBarberId(undefined);
          setNewBookingDefaultDate(undefined);
        }}
      />

      <CompleteAppointmentModal
        appointment={completingAppointment}
        bankAccounts={state.bankAccounts}
        onClose={() => setCompletingAppointment(null)}
        onConfirm={(appointmentId, payment, bankAccountId) => {
          onCompleteAppointment(appointmentId, payment, bankAccountId);
          setCompletingAppointment(null);
        }}
        onGoToCreateAccount={goToCreateBankAccount}
      />

      <BankAccountModal
        isOpen={bankAccountModalOpen}
        editingAccount={editingBankAccount}
        onClose={() => setBankAccountModalOpen(false)}
        onSave={(acc, isEdit) => {
          onSaveBankAccount(acc, isEdit);
          setBankAccountModalOpen(false);
        }}
      />

      <ExpenseModal
        isOpen={expenseModalOpen}
        editingExpense={editingExpense}
        bankAccounts={state.bankAccounts}
        categories={state.expenseCategories}
        onClose={() => setExpenseModalOpen(false)}
        onOpenCategoryManager={() => {
          setManageCategoriesDefaultKind('Despesa');
          setManageCategoriesModalOpen(true);
        }}
        onSave={(data) => {
          onSaveExpense(data);
          setExpenseModalOpen(false);
        }}
      />

      <ExpenseCategoryModal
        isOpen={categoryModalOpen}
        editingCategory={editingCategory}
        onClose={() => setCategoryModalOpen(false)}
        onSave={(newName, kind, oldName) =>
          oldName ? onEditCategory(oldName, newName, kind) : onAddCategory(newName, kind)
        }
      />

      <ExpenseCategoriesManagerModal
        isOpen={manageCategoriesModalOpen}
        incomeCategories={state.incomeCategories}
        expenseCategories={state.expenseCategories}
        defaultKind={manageCategoriesDefaultKind}
        onClose={() => setManageCategoriesModalOpen(false)}
        onAddCategory={onAddCategory}
        onEditCategory={onEditCategory}
        onDeleteCategory={onDeleteCategory}
      />

      <PayExpenseModal
        expense={payingExpense}
        bankAccounts={state.bankAccounts}
        onClose={() => setPayingExpense(null)}
        onConfirm={(expenseId, bankAccountId, paidDate) => {
          onPayExpense(expenseId, bankAccountId, paidDate);
          setPayingExpense(null);
        }}
        onGoToCreateAccount={goToCreateBankAccount}
      />

      <FinancialEntryModal
        isOpen={financialEntryModalOpen}
        editingEntry={editingFinancialEntry}
        bankAccounts={state.bankAccounts}
        incomeCategories={state.incomeCategories}
        expenseCategories={state.expenseCategories}
        onClose={() => setFinancialEntryModalOpen(false)}
        onOpenCategoryManager={(kind) => {
          setManageCategoriesDefaultKind(kind);
          setManageCategoriesModalOpen(true);
        }}
        onSave={(entry, isEdit) => {
          onSaveFinancialEntry(entry, isEdit);
          setFinancialEntryModalOpen(false);
        }}
        onGoToCreateAccount={goToCreateBankAccount}
      />

      <ServiceModal
        isOpen={serviceModalOpen}
        editingService={editingService}
        onClose={() => setServiceModalOpen(false)}
        onSave={(srv, isEdit) => {
          onSaveService(srv, isEdit);
          setServiceModalOpen(false);
        }}
      />

      <BarberModal
        isOpen={barberModalOpen}
        editingBarber={editingBarber}
        onClose={() => setBarberModalOpen(false)}
        onSave={(data) => {
          onSaveBarber(data);
          setBarberModalOpen(false);
        }}
      />

      <DeleteBarberModal
        barber={barberToDelete}
        allBarbers={state.barbers}
        appointments={state.appointments}
        onClose={() => setBarberToDelete(null)}
        onConfirm={(id, action) => {
          onConfirmDeleteBarber(id, action);
          setBarberToDelete(null);
        }}
      />

      <DeleteClientModal
        client={clientToDelete}
        onClose={() => setClientToDelete(null)}
        onConfirm={(id, mode) => {
          onConfirmDeleteClient(id, mode);
          setClientToDelete(null);
        }}
      />

      <AbsenceModal
        isOpen={absenceModalOpen}
        editingAbsence={editingAbsence}
        barbers={state.barbers}
        onClose={() => setAbsenceModalOpen(false)}
        onSave={(absence, isEdit) => {
          onSaveAbsence(absence, isEdit);
          setAbsenceModalOpen(false);
        }}
      />
    </div>
  );
}
