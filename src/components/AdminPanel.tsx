import React, { useEffect, useRef, useState } from 'react';
import {
  AdminTab,
  AppState,
  AppointmentItem,
  AppointmentStatus,
  BarberItem,
  ClientItem,
  PaymentMethod,
  ServiceItem,
  ShopSettings,
} from '../types/barber';
import { formatBRL, getTodayStr } from '../data/defaultState';
import {
  BarberModal,
  DeleteBarberModal,
  DeleteClientModal,
  NewBookingModal,
  ServiceModal,
} from './AdminModals';

interface AdminPanelProps {
  state: AppState;
  onSwitchToClientView: () => void;
  onLogout: () => void;
  onUpdateApptStatus: (id: string, status: AppointmentStatus) => void;
  onAddManualBooking: (data: {
    clientName: string;
    clientPhone: string;
    service: ServiceItem;
    barber: BarberItem;
    date: string;
    time: string;
    payment: PaymentMethod;
  }) => void;
  onSaveService: (service: ServiceItem, isEdit: boolean) => void;
  onDeleteService: (id: string) => void;
  onToggleBarberActive: (id: string) => void;
  onSaveBarber: (data: { id?: string; name: string; role: string; commission: number }) => void;
  onConfirmDeleteBarber: (barberId: string, reassignAction: string) => void;
  onConfirmDeleteClient: (clientId: string, mode: 'keep_finance' | 'purge_all') => void;
  onSaveSettings: (settings: ShopSettings) => void;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const TAB_TITLES: Record<AdminTab, string> = {
  dashboard: 'Dashboard',
  agenda: 'Agenda de Horários',
  servicos: 'Catálogo de Serviços',
  equipe: 'Barbeiros & Equipe',
  clientes: 'Base de Clientes',
  financeiro: 'Controle Financeiro',
  configuracoes: 'Configurações da Loja',
};

const NAV_ITEMS: { id: AdminTab; icon: string; label: string }[] = [
  { id: 'dashboard', icon: 'fa-chart-line', label: 'Dashboard' },
  { id: 'agenda', icon: 'fa-calendar-days', label: 'Agenda' },
  { id: 'servicos', icon: 'fa-scissors', label: 'Serviços' },
  { id: 'equipe', icon: 'fa-user-tie', label: 'Barbeiros / Equipe' },
  { id: 'clientes', icon: 'fa-users', label: 'Clientes' },
  { id: 'financeiro', icon: 'fa-wallet', label: 'Financeiro' },
  { id: 'configuracoes', icon: 'fa-gear', label: 'Configurações' },
];

export function AdminPanel({
  state,
  onSwitchToClientView,
  onLogout,
  onUpdateApptStatus,
  onAddManualBooking,
  onSaveService,
  onDeleteService,
  onToggleBarberActive,
  onSaveBarber,
  onConfirmDeleteBarber,
  onConfirmDeleteClient,
  onSaveSettings,
  onShowToast,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const todayStr = getTodayStr();

  // Agenda filters
  const [agendaDateFilter, setAgendaDateFilter] = useState('');
  const [agendaBarberFilter, setAgendaBarberFilter] = useState('all');
  const [agendaStatusFilter, setAgendaStatusFilter] = useState('all');

  // Client search
  const [clientSearch, setClientSearch] = useState('');

  // Modals state
  const [showNewBookingModal, setShowNewBookingModal] = useState(false);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [barberModalOpen, setBarberModalOpen] = useState(false);
  const [editingBarber, setEditingBarber] = useState<BarberItem | null>(null);
  const [barberToDelete, setBarberToDelete] = useState<BarberItem | null>(null);
  const [clientToDelete, setClientToDelete] = useState<ClientItem | null>(null);

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<ShopSettings>(() =>
    JSON.parse(JSON.stringify(state.settings))
  );
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSettingsForm(JSON.parse(JSON.stringify(state.settings)));
  }, [state.settings]);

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
  const completedAll = state.appointments.filter((a) => a.status === 'Concluído').length;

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
  const totalRevenue = completedAppts.reduce((s, a) => s + Number(a.price), 0);
  const barberBreakdown = state.barbers.map((b) => {
    const bAppts = completedAppts.filter((a) => a.barberId === b.id);
    const bRev = bAppts.reduce((s, a) => s + Number(a.price), 0);
    const bComm = bRev * (b.commission / 100);
    return { barber: b, count: bAppts.length, rev: bRev, comm: bComm };
  });
  const totalCommission = barberBreakdown.reduce((s, item) => s + item.comm, 0);
  const netProfit = totalRevenue - totalCommission;

  const renderAppointmentCard = (a: AppointmentItem) => {
    const statusColors: Record<AppointmentStatus, string> = {
      Confirmado: 'bg-sky-500/15 text-sky-400',
      'Em Atendimento': 'bg-amber-500/15 text-amber-400',
      Concluído: 'bg-emerald-500/15 text-emerald-400',
      Cancelado: 'bg-red-500/15 text-red-400',
    };
    const cleanPhone = (a.clientPhone || '').replace(/\D/g, '');
    return (
      <div
        key={a.id}
        className="p-4 rounded-xl bg-[#0B0C0E] border border-white/10 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3.5">
          <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 font-bold text-sm text-center">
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
                {a.status}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              {a.serviceName} • <span className="text-gray-300">{a.barberName}</span> •{' '}
              <strong className="text-emerald-400">{formatBRL(a.price)}</strong>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {a.status !== 'Concluído' && a.status !== 'Cancelado' && (
            <>
              <button
                type="button"
                onClick={() => onUpdateApptStatus(a.id, 'Concluído')}
                title="Concluir"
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
      if (typeof result === 'string') {
        setSettingsForm((prev) => ({ ...prev, logo: result }));
      }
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
          {NAV_ITEMS.map((item) => {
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
                {item.id === 'clientes' && (
                  <span
                    id="sidebar-clients-count"
                    className="ml-auto text-xs bg-white/10 px-2 py-0.5 rounded-full"
                  >
                    {state.clients.length}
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
          <div>
            <h1 id="admin-page-title" className="text-xl font-bold text-white">
              {TAB_TITLES[activeTab]}
            </h1>
            <p id="admin-current-date" className="text-xs text-gray-400 capitalize">
              {currentDateFormatted}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowNewBookingModal(true)}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-xs font-semibold uppercase">
                    <span>Agendamentos Hoje</span>
                    <i className="fa-solid fa-calendar-day text-amber-400 text-base" />
                  </div>
                  <p id="kpi-today-count" className="text-3xl font-bold text-white mt-2">
                    {todayAppts.length}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Horários marcados para hoje</p>
                </div>
                <div className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-xs font-semibold uppercase">
                    <span>Faturamento Hoje</span>
                    <i className="fa-solid fa-sack-dollar text-emerald-400 text-base" />
                  </div>
                  <p id="kpi-today-rev" className="text-3xl font-bold text-emerald-400 mt-2">
                    {formatBRL(todayRev)}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Concluídos + Confirmados</p>
                </div>
                <div className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-xs font-semibold uppercase">
                    <span>Atendimentos Concluídos</span>
                    <i className="fa-solid fa-circle-check text-sky-400 text-base" />
                  </div>
                  <p id="kpi-completed-count" className="text-3xl font-bold text-white mt-2">
                    {completedAll}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Total histórico finalizado</p>
                </div>
                <div className="card-surface rounded-2xl p-5">
                  <div className="flex items-center justify-between text-gray-400 text-xs font-semibold uppercase">
                    <span>Base de Clientes</span>
                    <i className="fa-solid fa-users text-purple-400 text-base" />
                  </div>
                  <p id="kpi-clients-count" className="text-3xl font-bold text-white mt-2">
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
              <div className="card-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">Data</label>
                    <input
                      type="date"
                      id="agenda-filter-date"
                      value={agendaDateFilter}
                      onChange={(e) => setAgendaDateFilter(e.target.value)}
                      className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">Barbeiro</label>
                    <select
                      id="agenda-filter-barber"
                      value={agendaBarberFilter}
                      onChange={(e) => setAgendaBarberFilter(e.target.value)}
                      className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      <option value="all">Todos os Barbeiros</option>
                      {state.barbers.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">Status</label>
                    <select
                      id="agenda-filter-status"
                      value={agendaStatusFilter}
                      onChange={(e) => setAgendaStatusFilter(e.target.value)}
                      className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      <option value="all">Todos</option>
                      <option value="Confirmado">Confirmado</option>
                      <option value="Em Atendimento">Em Atendimento</option>
                      <option value="Concluído">Concluído</option>
                      <option value="Cancelado">Cancelado</option>
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAgendaDateFilter('');
                    setAgendaBarberFilter('all');
                    setAgendaStatusFilter('all');
                  }}
                  className="text-xs text-amber-400 hover:underline cursor-pointer"
                >
                  Mostrar Todos os Dias
                </button>
              </div>

              <div id="admin-agenda-list" className="space-y-3">
                {filteredAgenda.length > 0 ? (
                  filteredAgenda.map((a) => renderAppointmentCard(a))
                ) : (
                  <div className="card-surface rounded-2xl p-8 text-center text-sm text-gray-400">
                    Nenhum agendamento encontrado para os filtros selecionados.
                  </div>
                )}
              </div>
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

          {/* ABA: CLIENTES */}
          {activeTab === 'clientes' && (
            <div id="tab-clientes" className="admin-tab space-y-5 fade-in">
              <div className="card-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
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
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="card-surface rounded-2xl p-5">
                  <span className="text-xs uppercase text-gray-400 font-semibold">
                    Faturamento Concluído
                  </span>
                  <p id="fin-total-revenue" className="text-3xl font-bold text-emerald-400 mt-2">
                    {formatBRL(totalRevenue)}
                  </p>
                </div>
                <div className="card-surface rounded-2xl p-5">
                  <span className="text-xs uppercase text-gray-400 font-semibold">
                    Comissões da Equipe
                  </span>
                  <p id="fin-total-commission" className="text-3xl font-bold text-amber-400 mt-2">
                    {formatBRL(totalCommission)}
                  </p>
                </div>
                <div className="card-surface rounded-2xl p-5">
                  <span className="text-xs uppercase text-gray-400 font-semibold">
                    Lucro Líquido da Casa
                  </span>
                  <p id="fin-net-profit" className="text-3xl font-bold text-white mt-2">
                    {formatBRL(netProfit)}
                  </p>
                </div>
              </div>

              <div className="card-surface rounded-2xl p-5">
                <h3 className="font-bold text-white mb-4">Repasse de Comissões por Barbeiro</h3>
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
                        <span className="font-bold text-amber-400 text-sm">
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
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="text-gray-400">Abre:</span>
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
                          <span className="text-gray-400">Fecha:</span>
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
                          <span className="text-gray-400 ml-2">Almoço:</span>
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
                          <span className="text-gray-400">até</span>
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
        onClose={() => setShowNewBookingModal(false)}
        onSave={(data) => {
          onAddManualBooking(data);
          setShowNewBookingModal(false);
        }}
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
    </div>
  );
}
