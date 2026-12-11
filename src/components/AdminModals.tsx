import React, { useEffect, useMemo, useState } from 'react';
import {
  AbsencePeriodType,
  AppointmentItem,
  BankAccountItem,
  BankAccountType,
  BarberAbsenceItem,
  BarberItem,
  CategoryKind,
  ClientItem,
  DayHours,
  ExpenseCategory,
  ExpenseItem,
  FinancialEntryItem,
  FinancialEntryType,
  PaymentMethod,
  ServiceItem,
} from '../types/barber';
import {
  computeSlotStatuses,
  formatBRL,
  formatPhoneInput,
  generateTimeSlots,
  getTodayStr,
  timeToMinutes,
} from '../data/defaultState';

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string; icon: string }[] = [
  { value: 'PIX', label: 'PIX', icon: 'fa-qrcode' },
  { value: 'Cartão Débito', label: 'Cartão Débito', icon: 'fa-credit-card' },
  { value: 'Cartão Crédito', label: 'Cartão Crédito', icon: 'fa-credit-card' },
  { value: 'Dinheiro', label: 'Dinheiro', icon: 'fa-money-bill-wave' },
];

const ACCOUNT_TYPES: BankAccountType[] = [
  'Conta Corrente',
  'Dinheiro / Caixa',
];

/* ========================================================================= */
/* 1. MODAL NOVO ENCAIXE MANUAL                                              */
/* ========================================================================= */
interface NewBookingModalProps {
  isOpen: boolean;
  services: ServiceItem[];
  barbers: BarberItem[];
  appointments?: AppointmentItem[];
  absences?: BarberAbsenceItem[];
  hours?: DayHours[];
  defaultBarberId?: string;
  defaultDate?: string;
  onClose: () => void;
  onSave: (data: {
    clientName: string;
    clientPhone: string;
    service: ServiceItem;
    barber: BarberItem;
    date: string;
    time: string;
    payment: PaymentMethod;
    status: 'Confirmado' | 'Aguardando';
  }) => void;
}

export function NewBookingModal({
  isOpen,
  services,
  barbers,
  appointments = [],
  absences = [],
  hours = [],
  defaultBarberId,
  defaultDate,
  onClose,
  onSave,
}: NewBookingModalProps) {
  const activeBarbers = barbers.filter((b) => b.active);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [barberId, setBarberId] = useState('');
  const [date, setDate] = useState(getTodayStr());
  const [time, setTime] = useState('10:00');
  const [payment, setPayment] = useState<PaymentMethod>('PIX');
  const [status, setStatus] = useState<'Confirmado' | 'Aguardando'>('Confirmado');

  useEffect(() => {
    if (isOpen) {
      setClientName('');
      setClientPhone('');
      setServiceId(services[0]?.id || '');
      const initialBarber =
        defaultBarberId && activeBarbers.some((b) => b.id === defaultBarberId)
          ? defaultBarberId
          : activeBarbers[0]?.id || '';
      setBarberId(initialBarber);
      setDate(defaultDate || getTodayStr());
      setTime('10:00');
      setPayment('PIX');
      setStatus('Confirmado');
    }
  }, [isOpen, services, barbers, defaultBarberId, defaultDate]);

  const conflictInfo = useMemo(() => {
    const srv = services.find((s) => s.id === serviceId);
    if (!srv || !barberId || !date || !time) {
      return { warning: null as string | null, suggestedSlots: [] as string[] };
    }
    const dur = Math.max(5, Number(srv.duration) || 30);
    const startMin = timeToMinutes(time);
    const endMin = startMin + dur;
    const serviceDurationMap = new Map(services.map((s) => [s.id, s.duration]));

    const dayAbsences = absences.filter(
      (abs) =>
        date >= abs.startDate &&
        date <= abs.endDate &&
        (abs.barberId === 'all' || abs.barberId === barberId)
    );

    const matchedAbsence = dayAbsences.find((abs) => {
      const aStart = timeToMinutes(abs.startTime);
      const aEnd = timeToMinutes(abs.endTime);
      return startMin < aEnd && endMin > aStart;
    });

    const busyIntervals = appointments
      .filter((a) => a.date === date && a.barberId === barberId && a.status !== 'Cancelado')
      .map((a) => {
        const aStart = timeToMinutes(a.time);
        const aDur = Math.max(5, Number(a.duration ?? serviceDurationMap.get(a.serviceId)) || 30);
        return {
          startMin: aStart,
          endMin: aStart + aDur,
          label: `${a.time} (${a.clientName} - ${aDur} min)`,
        };
      });

    const matchedAppt = busyIntervals.find((b) => startMin < b.endMin && endMin > b.startMin);

    let suggestedSlots: string[] = [];
    if (hours.length === 7) {
      const [y, m, d] = date.split('-').map(Number);
      const dayIdx = new Date(y, m - 1, d).getDay();
      const sched = hours[dayIdx];
      if (sched && sched.open) {
        const raw = generateTimeSlots(sched.start, sched.end, sched.lunchStart, sched.lunchEnd, 30);
        suggestedSlots = computeSlotStatuses({
          slots: raw,
          serviceDurationMin: dur,
          scheduleStart: sched.start,
          scheduleEnd: sched.end,
          lunchStart: sched.lunchStart,
          lunchEnd: sched.lunchEnd,
          busyIntervals,
          absences: dayAbsences.map((a) => ({
            startTime: a.startTime,
            endTime: a.endTime,
            reason: a.reason,
          })),
        })
          .filter((st) => st.available)
          .map((st) => st.time)
          .slice(0, 8);
      }
    }

    if (matchedAbsence) {
      return {
        warning: `Atenção: barbeiro ausente nesse horário (${matchedAbsence.startTime}–${matchedAbsence.endTime}: ${matchedAbsence.reason}).`,
        suggestedSlots,
      };
    }
    if (matchedAppt) {
      return {
        warning: `Conflito de horário: sobrepõe atendimento das ${matchedAppt.label}.`,
        suggestedSlots,
      };
    }

    return { warning: null, suggestedSlots };
  }, [services, serviceId, barberId, date, time, appointments, absences, hours]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const srv = services.find((s) => s.id === serviceId);
    const brb = activeBarbers.find((b) => b.id === barberId);
    if (!srv || !brb) return;
    onSave({
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      service: srv,
      barber: brb,
      date,
      time,
      payment,
      status,
    });
  };

  return (
    <div
      id="modal-new-booking"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="font-bold text-white">Novo Agendamento / Encaixe</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white cursor-pointer"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="mb-client-name" className="block text-xs text-gray-400 mb-1">
              Nome do Cliente *
            </label>
            <input
              type="text"
              id="mb-client-name"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Ex: Carlos Eduardo"
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="mb-client-phone" className="block text-xs text-gray-400 mb-1">
              Celular / WhatsApp *
            </label>
            <input
              type="tel"
              id="mb-client-phone"
              required
              value={clientPhone}
              onChange={(e) => setClientPhone(formatPhoneInput(e.target.value))}
              placeholder="(38) 99999-9999"
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="mb-service" className="block text-xs text-gray-400 mb-1">
              Serviço *
            </label>
            <select
              id="mb-service"
              required
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.duration} min) — {formatBRL(s.price)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="mb-barber" className="block text-xs text-gray-400 mb-1">
              Barbeiro *
            </label>
            <select
              id="mb-barber"
              required
              value={barberId}
              onChange={(e) => setBarberId(e.target.value)}
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            >
              {activeBarbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="mb-date" className="block text-xs text-gray-400 mb-1">
                Data *
              </label>
              <input
                type="date"
                id="mb-date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label htmlFor="mb-time" className="block text-xs text-gray-400 mb-1">
                Horário *
              </label>
              <input
                type="time"
                id="mb-time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
          </div>

          {conflictInfo.warning && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 space-y-2">
              <p className="font-semibold">
                <i className="fa-solid fa-triangle-exclamation mr-1.5" />
                {conflictInfo.warning}
              </p>
              {conflictInfo.suggestedSlots.length > 0 && (
                <div>
                  <span className="text-[11px] text-gray-300 block mb-1">
                    Horários livres compatíveis com a duração:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {conflictInfo.suggestedSlots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTime(slot)}
                        className="px-2 py-1 rounded-lg bg-[#0B0C0E] hover:bg-amber-500 text-white hover:text-black border border-white/15 text-[11px] font-semibold cursor-pointer transition"
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mb-payment" className="block text-xs text-gray-400 mb-1">
                Forma de Pagamento *
              </label>
              <select
                id="mb-payment"
                value={payment}
                onChange={(e) => setPayment(e.target.value as PaymentMethod)}
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              >
                <option value="PIX">PIX</option>
                <option value="Cartão Débito">Cartão Débito</option>
                <option value="Cartão Crédito">Cartão Crédito</option>
                <option value="Dinheiro">Dinheiro</option>
              </select>
            </div>
            <div>
              <label htmlFor="mb-status" className="block text-xs text-gray-400 mb-1">
                Situação na Agenda *
              </label>
              <select
                id="mb-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'Confirmado' | 'Aguardando')}
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              >
                <option value="Confirmado">Confirmado</option>
                <option value="Aguardando">Não confirmado (Aguardando)</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl gold-gradient text-black font-bold text-sm cursor-pointer"
          >
            Salvar Agendamento
          </button>
        </form>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 2. MODAL FINALIZAR ATENDIMENTO (PAGAMENTO + CONTA DE DESTINO)             */
/* ========================================================================= */
interface CompleteAppointmentModalProps {
  appointment: AppointmentItem | null;
  bankAccounts: BankAccountItem[];
  onClose: () => void;
  onConfirm: (appointmentId: string, payment: PaymentMethod, bankAccountId: string) => void;
  onGoToCreateAccount: () => void;
}

export function CompleteAppointmentModal({
  appointment,
  bankAccounts,
  onClose,
  onConfirm,
  onGoToCreateAccount,
}: CompleteAppointmentModalProps) {
  const [payment, setPayment] = useState<PaymentMethod>('PIX');
  const [bankAccountId, setBankAccountId] = useState('');

  useEffect(() => {
    if (appointment) {
      const normalized: PaymentMethod =
        appointment.payment === 'Pix'
          ? 'PIX'
          : appointment.payment === 'Cartão'
            ? 'Cartão Débito'
            : appointment.payment || 'PIX';
      setPayment(normalized);

      const cashAcc = bankAccounts.find((b) => b.type === 'Dinheiro / Caixa');
      const digitalAcc = bankAccounts.find((b) => b.type !== 'Dinheiro / Caixa');
      if (normalized === 'Dinheiro' && cashAcc) {
        setBankAccountId(cashAcc.id);
      } else if (digitalAcc) {
        setBankAccountId(digitalAcc.id);
      } else {
        setBankAccountId(bankAccounts[0]?.id || '');
      }
    }
  }, [appointment, bankAccounts]);

  if (!appointment) return null;

  const handleSelectPayment = (method: PaymentMethod) => {
    setPayment(method);
    const cashAcc = bankAccounts.find((b) => b.type === 'Dinheiro / Caixa');
    const digitalAcc = bankAccounts.find((b) => b.type !== 'Dinheiro / Caixa');
    if (method === 'Dinheiro' && cashAcc) {
      setBankAccountId(cashAcc.id);
    } else if (method !== 'Dinheiro' && digitalAcc) {
      setBankAccountId(digitalAcc.id);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankAccountId) return;
    onConfirm(appointment.id, payment, bankAccountId);
  };

  return (
    <div
      id="modal-complete-appointment"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 space-y-4 border border-amber-500/30 fade-in">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl gold-gradient text-black flex items-center justify-center font-bold">
              <i className="fa-solid fa-cash-register" />
            </div>
            <div>
              <h3 className="font-bold text-white">Finalizar Atendimento</h3>
              <p className="text-xs text-gray-400">Escolha a forma de pagamento e conta</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white cursor-pointer"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="bg-[#0B0C0E] border border-white/10 rounded-xl p-3.5 space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="text-gray-400">Cliente:</span>
            <strong className="text-white">{appointment.clientName}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Serviço:</span>
            <span className="text-gray-200">{appointment.serviceName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Barbeiro:</span>
            <span className="text-gray-200">{appointment.barberName}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-white/10 text-sm">
            <span className="text-gray-300 font-semibold">Valor a Receber:</span>
            <strong className="text-emerald-400">{formatBRL(appointment.price)}</strong>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-2">
              Forma de Pagamento *
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {PAYMENT_OPTIONS.map((opt) => {
                const selected = payment === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelectPayment(opt.value)}
                    className={`p-3 rounded-xl border text-left text-xs font-semibold flex items-center gap-2.5 transition cursor-pointer ${
                      selected
                        ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                        : 'bg-[#0B0C0E] border-white/15 text-gray-300 hover:border-white/30'
                    }`}
                  >
                    <i className={`fa-solid ${opt.icon} text-sm`} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-1.5">
              Em qual conta o valor irá cair? *
            </label>
            {bankAccounts.length === 0 ? (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-xs text-red-300 space-y-2">
                <p>Nenhuma conta bancária ou caixa cadastrado.</p>
                <button
                  type="button"
                  onClick={onGoToCreateAccount}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-black font-bold text-xs cursor-pointer"
                >
                  Cadastrar Conta Agora
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                {bankAccounts.map((acc) => {
                  const selected = bankAccountId === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setBankAccountId(acc.id)}
                      className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                        selected
                          ? 'bg-amber-500/20 border-amber-500 text-white'
                          : 'bg-[#0B0C0E] border-white/15 text-gray-300 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <i
                          className={`fa-solid ${
                            acc.type === 'Dinheiro / Caixa'
                              ? 'fa-cash-register'
                              : 'fa-building-columns'
                          } text-sm ${selected ? 'text-amber-400' : 'text-gray-400'}`}
                        />
                        <span className="font-bold text-sm truncate">{acc.name}</span>
                      </div>
                      <span className="text-xs text-gray-400 shrink-0">
                        Saldo: <strong className="text-emerald-400">{formatBRL(acc.balance)}</strong>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs sm:text-sm text-white cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={bankAccounts.length === 0}
              className="flex-1 py-2.5 rounded-xl gold-gradient text-black font-bold text-xs sm:text-sm disabled:opacity-40 cursor-pointer"
            >
              <i className="fa-solid fa-check mr-1.5" /> Concluir &amp; Receber
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 3. MODAL CONTA BANCÁRIA                                                   */
/* ========================================================================= */
interface BankAccountModalProps {
  isOpen: boolean;
  editingAccount: BankAccountItem | null;
  onClose: () => void;
  onSave: (account: BankAccountItem, isEdit: boolean) => void;
}

export function BankAccountModal({
  isOpen,
  editingAccount,
  onClose,
  onSave,
}: BankAccountModalProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<BankAccountType>('Conta Corrente');
  const [balance, setBalance] = useState('0');

  useEffect(() => {
    if (isOpen) {
      setName(editingAccount ? editingAccount.name : '');
      setType(
        editingAccount && editingAccount.type === 'Dinheiro / Caixa'
          ? 'Dinheiro / Caixa'
          : 'Conta Corrente'
      );
      setBalance(editingAccount ? String(editingAccount.balance) : '0');
    }
  }, [isOpen, editingAccount]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(
      {
        id: editingAccount ? editingAccount.id : 'bk' + Date.now(),
        name: name.trim(),
        type,
        balance: parseFloat(balance) || 0,
      },
      Boolean(editingAccount)
    );
  };

  return (
    <div
      id="modal-bank-account"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="font-bold text-white">
            {editingAccount ? 'Editar Conta Bancária' : 'Nova Conta Bancária'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white cursor-pointer"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Nome da Conta *</label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Nubank, Banco Inter, Caixa da Barbearia..."
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Tipo da Conta *</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as BankAccountType)}
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3 py-2.5 text-sm text-white"
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                {editingAccount ? 'Saldo Atual (R$) *' : 'Saldo Inicial (R$) *'}
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl gold-gradient text-black font-bold text-sm cursor-pointer"
          >
            Salvar Conta Bancária
          </button>
        </form>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 4. MODAL DESPESA / CONTA A PAGAR                                          */
/* ========================================================================= */
interface ExpenseModalProps {
  isOpen: boolean;
  editingExpense: ExpenseItem | null;
  bankAccounts: BankAccountItem[];
  categories: string[];
  onClose: () => void;
  onOpenCategoryManager?: () => void;
  onSave: (data: {
    expenses: ExpenseItem[];
    isEdit: boolean;
    deductAccountId?: string;
  }) => void;
}

function addMonthsToDateStr(dateStr: string, monthsToAdd: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const targetMonthIndex = m - 1 + monthsToAdd;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const maxDayInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(d, maxDayInMonth);
  return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function ExpenseModal({
  isOpen,
  editingExpense,
  bankAccounts,
  categories,
  onClose,
  onOpenCategoryManager,
  onSave,
}: ExpenseModalProps) {
  const defaultCategory = categories[categories.length - 1] || categories[0] || 'Outros';
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>(defaultCategory);
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(getTodayStr());
  const [installments, setInstallments] = useState('1');
  const [bankAccountId, setBankAccountId] = useState('');
  const [paidDate, setPaidDate] = useState(getTodayStr());

  useEffect(() => {
    if (isOpen) {
      setDescription(editingExpense ? editingExpense.description : '');
      setCategory(editingExpense ? editingExpense.category : defaultCategory);
      setAmount(editingExpense ? String(editingExpense.amount) : '');
      setDueDate(editingExpense ? editingExpense.dueDate : getTodayStr());
      setInstallments('1');
      setBankAccountId(editingExpense?.bankAccountId || bankAccounts[0]?.id || '');
      setPaidDate(editingExpense?.paidDate || getTodayStr());
    }
  }, [isOpen, editingExpense, bankAccounts, defaultCategory]);

  useEffect(() => {
    if (isOpen && category && !categories.includes(category) && !editingExpense) {
      setCategory(defaultCategory);
    }
  }, [categories, isOpen, category, defaultCategory, editingExpense]);

  if (!isOpen) return null;

  const availableCategories =
    editingExpense && !categories.includes(editingExpense.category)
      ? [...categories, editingExpense.category]
      : categories;

  const numericAmount = parseFloat(amount) || 0;
  const parsedInstallments = Math.max(1, Math.min(60, parseInt(installments, 10) || 1));
  const showInstallmentsField = !editingExpense;
  const perInstallmentPreview = parsedInstallments > 1 ? numericAmount / parsedInstallments : numericAmount;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenAcc = bankAccounts.find((b) => b.id === bankAccountId);

    if (editingExpense) {
      const isEditingPaid = editingExpense.status === 'Pago';
      const updatedExpense: ExpenseItem = {
        ...editingExpense,
        description: description.trim(),
        category,
        amount: numericAmount,
        dueDate,
        paidDate: isEditingPaid ? paidDate : editingExpense.paidDate,
        bankAccountId: isEditingPaid
          ? chosenAcc?.id || editingExpense.bankAccountId
          : editingExpense.bankAccountId,
        bankAccountName: isEditingPaid
          ? chosenAcc?.name || editingExpense.bankAccountName
          : editingExpense.bankAccountName,
      };
      onSave({
        expenses: [updatedExpense],
        isEdit: true,
      });
      return;
    }

    if (parsedInstallments <= 1) {
      const singleExpense: ExpenseItem = {
        id: 'ex' + Date.now(),
        description: description.trim(),
        category,
        amount: numericAmount,
        dueDate,
        status: 'Pendente',
      };

      onSave({
        expenses: [singleExpense],
        isEdit: false,
      });
      return;
    }

    // Multiple installments (contas a pagar mensais)
    const totalCents = Math.round(numericAmount * 100);
    const baseCents = Math.floor(totalCents / parsedInstallments);
    const remainderCents = totalCents - baseCents * parsedInstallments;
    const baseTimestamp = Date.now();

    const generatedExpenses: ExpenseItem[] = Array.from(
      { length: parsedInstallments },
      (_, idx) => {
        const installmentAmount = (baseCents + (idx === 0 ? remainderCents : 0)) / 100;
        return {
          id: `ex${baseTimestamp}_${idx + 1}`,
          description: `${description.trim()} (${idx + 1}/${parsedInstallments})`,
          category,
          amount: installmentAmount,
          dueDate: addMonthsToDateStr(dueDate, idx),
          status: 'Pendente',
        };
      }
    );

    onSave({
      expenses: generatedExpenses,
      isEdit: false,
    });
  };

  return (
    <div
      id="modal-expense"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="font-bold text-white">
            {editingExpense ? 'Editar Conta a Pagar' : 'Nova Conta a Pagar'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white cursor-pointer"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Descrição *</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Conta de Energia, Aluguel, Pomadas..."
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs text-gray-400">Categoria *</label>
              {onOpenCategoryManager && (
                <button
                  type="button"
                  onClick={onOpenCategoryManager}
                  className="text-[11px] text-amber-400 hover:underline font-medium flex items-center gap-1 cursor-pointer"
                >
                  <i className="fa-solid fa-tags" /> Gerenciar categorias
                </button>
              )}
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            >
              {availableCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                {showInstallmentsField && parsedInstallments > 1 ? 'Valor Total (R$) *' : 'Valor (R$) *'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0,00"
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                {showInstallmentsField && parsedInstallments > 1
                  ? '1º Vencimento *'
                  : 'Data de Vencimento *'}
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
          </div>

          {showInstallmentsField && (
            <div>
              <label className="block text-xs text-gray-400 mb-1">Número de Parcelas *</label>
              <input
                type="number"
                id="expense-installments"
                min={1}
                max={60}
                required
                value={installments}
                onChange={(e) => setInstallments(e.target.value)}
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
              {parsedInstallments > 1 && numericAmount > 0 && (
                <p className="text-[11px] text-amber-400 mt-1">
                  Serão geradas {parsedInstallments} parcelas mensais de{' '}
                  <strong>{formatBRL(perInstallmentPreview)}</strong> cada.
                </p>
              )}
            </div>
          )}

          {editingExpense && editingExpense.status === 'Pago' && bankAccounts.length > 0 && (
            <div className="bg-[#0B0C0E] border border-white/10 rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-400">
                  Conta Paga (ajuste automático de saldo)
                </span>
              </div>
              <div>
                <label className="block text-[11px] text-gray-400 mb-1">Data do Pagamento</label>
                <input
                  type="date"
                  value={paidDate}
                  onChange={(e) => setPaidDate(e.target.value)}
                  className="w-full bg-[#13151A] border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-400 mb-1.5">
                  Conta onde foi debitada
                </label>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {bankAccounts.map((acc) => {
                    const selected = bankAccountId === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setBankAccountId(acc.id)}
                        className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                          selected
                            ? 'bg-amber-500/20 border-amber-500 text-white'
                            : 'bg-[#13151A] border-white/15 text-gray-300 hover:border-white/30'
                        }`}
                      >
                        <span className="font-semibold text-xs truncate">{acc.name}</span>
                        <span className="text-[11px] text-gray-400 shrink-0 tabular-nums">
                          {formatBRL(acc.balance)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl gold-gradient text-black font-bold text-sm cursor-pointer"
          >
            {editingExpense
              ? 'Salvar Alterações'
              : parsedInstallments > 1
                ? `Gerar ${parsedInstallments} Parcelas a Pagar`
                : 'Gerar Conta a Pagar'}
          </button>
        </form>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 5. MODAL DAR BAIXA EM DESPESA (SELECIONAR CONTA DE SAÍDA)                 */
/* ========================================================================= */
interface PayExpenseModalProps {
  expense: ExpenseItem | null;
  bankAccounts: BankAccountItem[];
  onClose: () => void;
  onConfirm: (expenseId: string, bankAccountId: string, paidDate: string) => void;
  onGoToCreateAccount: () => void;
}

export function PayExpenseModal({
  expense,
  bankAccounts,
  onClose,
  onConfirm,
  onGoToCreateAccount,
}: PayExpenseModalProps) {
  const [bankAccountId, setBankAccountId] = useState('');
  const [paidDate, setPaidDate] = useState(getTodayStr());

  useEffect(() => {
    if (expense) {
      setBankAccountId(bankAccounts[0]?.id || '');
      setPaidDate(getTodayStr());
    }
  }, [expense, bankAccounts]);

  if (!expense) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankAccountId) return;
    onConfirm(expense.id, bankAccountId, paidDate);
  };

  return (
    <div
      id="modal-pay-expense"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 space-y-4 border border-amber-500/30 fade-in">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
              <i className="fa-solid fa-money-check-dollar" />
            </div>
            <div>
              <h3 className="font-bold text-white">Dar Baixa em Despesa</h3>
              <p className="text-xs text-gray-400">Informe a conta de onde o valor saiu</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white cursor-pointer"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="bg-[#0B0C0E] border border-white/10 rounded-xl p-3.5 space-y-1.5 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-gray-400">Despesa:</span>
            <strong className="text-white text-right">{expense.description}</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-gray-400">Categoria:</span>
            <span className="text-gray-200">{expense.category}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-gray-400">Vencimento:</span>
            <span className="text-gray-200">
              {expense.dueDate.split('-').reverse().join('/')}
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-white/10 text-sm">
            <span className="text-gray-300 font-semibold">Valor a Pagar:</span>
            <strong className="text-red-400">{formatBRL(expense.amount)}</strong>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-1.5">
              Data do Pagamento *
            </label>
            <input
              type="date"
              required
              value={paidDate}
              onChange={(e) => setPaidDate(e.target.value)}
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-1.5">
              De qual conta o dinheiro saiu? *
            </label>
            {bankAccounts.length === 0 ? (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-xs text-red-300 space-y-2">
                <p>Nenhuma conta bancária ou caixa cadastrado.</p>
                <button
                  type="button"
                  onClick={onGoToCreateAccount}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-black font-bold text-xs cursor-pointer"
                >
                  Cadastrar Conta Agora
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                {bankAccounts.map((acc) => {
                  const selected = bankAccountId === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setBankAccountId(acc.id)}
                      className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                        selected
                          ? 'bg-emerald-500/20 border-emerald-500 text-white'
                          : 'bg-[#0B0C0E] border-white/15 text-gray-300 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <i
                          className={`fa-solid ${
                            acc.type === 'Dinheiro / Caixa'
                              ? 'fa-cash-register'
                              : 'fa-building-columns'
                          } text-sm ${selected ? 'text-emerald-400' : 'text-gray-400'}`}
                        />
                        <span className="font-bold text-sm truncate">{acc.name}</span>
                      </div>
                      <span className="text-xs text-gray-400 shrink-0">
                        Saldo: <strong className="text-emerald-400">{formatBRL(acc.balance)}</strong>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs sm:text-sm text-white cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={bankAccounts.length === 0}
              className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm disabled:opacity-40 cursor-pointer"
            >
              <i className="fa-solid fa-check mr-1.5" /> Confirmar Baixa
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 6. MODAL SERVIÇO                                                          */
/* ========================================================================= */
interface ServiceModalProps {
  isOpen: boolean;
  editingService: ServiceItem | null;
  onClose: () => void;
  onSave: (service: ServiceItem, isEdit: boolean) => void;
}

export function ServiceModal({
  isOpen,
  editingService,
  onClose,
  onSave,
}: ServiceModalProps) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('30');
  const [desc, setDesc] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(editingService ? editingService.name : '');
      setPrice(editingService ? String(editingService.price) : '');
      setDuration(editingService ? String(editingService.duration) : '30');
      setDesc(editingService ? editingService.desc : '');
    }
  }, [isOpen, editingService]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data: ServiceItem = {
      id: editingService ? editingService.id : 's' + Date.now(),
      name: name.trim(),
      price: parseFloat(price),
      duration: parseInt(duration, 10),
      desc: desc.trim(),
    };
    onSave(data, Boolean(editingService));
  };

  return (
    <div
      id="modal-service"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 id="modal-service-title" className="font-bold text-white">
            {editingService ? 'Editar Serviço' : 'Novo Serviço'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white cursor-pointer"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="srv-name" className="block text-xs text-gray-400 mb-1">
              Nome do Serviço *
            </label>
            <input
              type="text"
              id="srv-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Corte Degradê"
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="srv-price" className="block text-xs text-gray-400 mb-1">
                Preço (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                id="srv-price"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0,00"
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label htmlFor="srv-duration" className="block text-xs text-gray-400 mb-1">
                Duração (minutos) *
              </label>
              <input
                type="number"
                id="srv-duration"
                required
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="Ex: 45"
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
          </div>
          <div>
            <label htmlFor="srv-desc" className="block text-xs text-gray-400 mb-1">
              Descrição
            </label>
            <input
              type="text"
              id="srv-desc"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Ex: Corte com máquina, tesoura e finalização"
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl gold-gradient text-black font-bold text-sm cursor-pointer"
          >
            Salvar Serviço
          </button>
        </form>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 7. MODAL BARBEIRO                                                         */
/* ========================================================================= */
interface BarberModalProps {
  isOpen: boolean;
  editingBarber: BarberItem | null;
  onClose: () => void;
  onSave: (data: { id?: string; name: string; role: string; commission: number }) => void;
}

export function BarberModal({
  isOpen,
  editingBarber,
  onClose,
  onSave,
}: BarberModalProps) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [commission, setCommission] = useState('50');

  useEffect(() => {
    if (isOpen) {
      setName(editingBarber ? editingBarber.name : '');
      setRole(editingBarber ? editingBarber.role : '');
      setCommission(editingBarber ? String(editingBarber.commission) : '50');
    }
  }, [isOpen, editingBarber]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      id: editingBarber?.id,
      name: name.trim(),
      role: role.trim(),
      commission: parseInt(commission, 10),
    });
  };

  return (
    <div
      id="modal-barber"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 id="modal-barber-title" className="font-bold text-white">
            {editingBarber ? 'Editar Barbeiro' : 'Novo Barbeiro'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white cursor-pointer"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="brb-name" className="block text-xs text-gray-400 mb-1">
              Nome do Profissional *
            </label>
            <input
              type="text"
              id="brb-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Felipe Sena"
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="brb-role" className="block text-xs text-gray-400 mb-1">
              Especialidade / Cargo *
            </label>
            <input
              type="text"
              id="brb-role"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Ex: Mestre Barbeiro"
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="brb-commission" className="block text-xs text-gray-400 mb-1">
              Comissão (%) *
            </label>
            <input
              type="number"
              id="brb-commission"
              required
              min={0}
              max={100}
              value={commission}
              onChange={(e) => setCommission(e.target.value)}
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl gold-gradient text-black font-bold text-sm cursor-pointer"
          >
            Salvar Profissional
          </button>
        </form>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 8. MODAL CONFIRMAR EXCLUSÃO DE BARBEIRO                                   */
/* ========================================================================= */
interface DeleteBarberModalProps {
  barber: BarberItem | null;
  allBarbers: BarberItem[];
  appointments: AppointmentItem[];
  onClose: () => void;
  onConfirm: (barberId: string, reassignAction: string) => void;
}

export function DeleteBarberModal({
  barber,
  allBarbers,
  appointments,
  onClose,
  onConfirm,
}: DeleteBarberModalProps) {
  const [reassignAction, setReassignAction] = useState('cancel');

  const pendingCount = barber
    ? appointments.filter(
        (a) =>
          a.barberId === barber.id &&
          (a.status === 'Aguardando' ||
            a.status === 'Confirmado' ||
            a.status === 'Em Atendimento')
      ).length
    : 0;

  const otherActiveBarbers = barber
    ? allBarbers.filter((b) => b.id !== barber.id && b.active)
    : [];

  useEffect(() => {
    if (barber) {
      setReassignAction(otherActiveBarbers[0]?.id || 'cancel');
    }
  }, [barber]);

  if (!barber) return null;

  return (
    <div
      id="modal-delete-barber"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 space-y-4 border border-red-500/30">
        <div className="flex items-center gap-3 text-red-400">
          <i className="fa-solid fa-triangle-exclamation text-2xl" />
          <h3 className="font-bold text-lg text-white">Excluir Barbeiro</h3>
        </div>
        <p id="del-barber-msg" className="text-sm text-gray-300">
          Tem certeza que deseja remover <strong>{barber.name}</strong> da equipe? Atendimentos já
          concluídos serão mantidos no histórico financeiro.
        </p>
        {pendingCount > 0 && (
          <div
            id="del-barber-pending-box"
            className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3.5 space-y-2.5"
          >
            <p id="del-barber-pending-text" className="text-xs text-amber-300 font-semibold">
              Este profissional possui {pendingCount} agendamento(s) futuro(s). O que deseja fazer?
            </p>
            <div>
              <label htmlFor="del-barber-reassign" className="block text-[11px] text-amber-200 mb-1">
                Ação para os agendamentos futuros *
              </label>
              <select
                id="del-barber-reassign"
                value={reassignAction}
                onChange={(e) => setReassignAction(e.target.value)}
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
              >
                {otherActiveBarbers.map((o) => (
                  <option key={o.id} value={o.id}>
                    Reatribuir para: {o.name}
                  </option>
                ))}
                <option value="cancel">Cancelar agendamentos futuros</option>
              </select>
            </div>
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/10 text-sm text-white cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onConfirm(barber.id, reassignAction)}
            className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-bold text-white cursor-pointer"
          >
            Confirmar Exclusão
          </button>
        </div>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 9. MODAL CONFIRMAR EXCLUSÃO DE CLIENTE                                    */
/* ========================================================================= */
interface DeleteClientModalProps {
  client: ClientItem | null;
  onClose: () => void;
  onConfirm: (clientId: string, mode: 'keep_finance' | 'purge_all') => void;
}

export function DeleteClientModal({
  client,
  onClose,
  onConfirm,
}: DeleteClientModalProps) {
  const [mode, setMode] = useState<'keep_finance' | 'purge_all'>('keep_finance');

  useEffect(() => {
    if (client) {
      setMode('keep_finance');
    }
  }, [client]);

  if (!client) return null;

  return (
    <div
      id="modal-delete-client"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 space-y-4 border border-red-500/30">
        <div className="flex items-center gap-3 text-red-400">
          <i className="fa-solid fa-user-xmark text-2xl" />
          <h3 className="font-bold text-lg text-white">Excluir Cliente</h3>
        </div>
        <p id="del-client-msg" className="text-sm text-gray-300">
          Deseja excluir o cadastro de <strong>{client.name}</strong> ({client.phone})?
        </p>
        <div className="space-y-2 text-xs text-gray-300 bg-[#0B0C0E] p-3.5 rounded-xl border border-white/10">
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="radio"
              name="del-client-mode"
              value="keep_finance"
              checked={mode === 'keep_finance'}
              onChange={() => setMode('keep_finance')}
              className="mt-0.5 accent-amber-500"
            />
            <span>
              <strong>Manter histórico financeiro:</strong> Cancela horários futuros e marca
              atendimentos passados como <em>&quot;Cliente Removido&quot;</em>.
            </span>
          </label>
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="radio"
              name="del-client-mode"
              value="purge_all"
              checked={mode === 'purge_all'}
              onChange={() => setMode('purge_all')}
              className="mt-0.5 accent-red-500"
            />
            <span>
              <strong>Apagar tudo:</strong> Remove completamente todos os agendamentos e histórico
              desse cliente.
            </span>
          </label>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/10 text-sm text-white cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onConfirm(client.id, mode)}
            className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-bold text-white cursor-pointer"
          >
            Excluir Cliente
          </button>
        </div>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 10. MODAL CATEGORIA (RECEITA / DESPESA - INCLUIR / EDITAR)                */
/* ========================================================================= */
interface ExpenseCategoryModalProps {
  isOpen: boolean;
  editingCategory: { name: string; kind: CategoryKind } | null;
  defaultKind?: CategoryKind;
  onClose: () => void;
  onSave: (newName: string, kind: CategoryKind, oldName?: string) => boolean;
}

export function ExpenseCategoryModal({
  isOpen,
  editingCategory,
  defaultKind = 'Despesa',
  onClose,
  onSave,
}: ExpenseCategoryModalProps) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CategoryKind>(defaultKind);

  useEffect(() => {
    if (isOpen) {
      setName(editingCategory ? editingCategory.name : '');
      setKind(editingCategory ? editingCategory.kind : defaultKind);
    }
  }, [isOpen, editingCategory, defaultKind]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onSave(name.trim(), kind, editingCategory?.name);
    if (ok) onClose();
  };

  return (
    <div
      id="modal-expense-category"
      className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="font-bold text-white">
            {editingCategory ? 'Alterar Categoria' : 'Nova Categoria'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white cursor-pointer"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Tipo da Categoria *</label>
            {editingCategory ? (
              <div className="px-3.5 py-2.5 rounded-xl bg-[#0B0C0E] border border-white/10 text-xs font-bold flex items-center gap-2">
                <i
                  className={`fa-solid ${
                    kind === 'Receita'
                      ? 'fa-arrow-down text-emerald-400'
                      : 'fa-arrow-up text-red-400'
                  }`}
                />
                <span className={kind === 'Receita' ? 'text-emerald-400' : 'text-red-400'}>
                  {kind}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0B0C0E] border border-white/10">
                <button
                  type="button"
                  onClick={() => setKind('Receita')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    kind === 'Receita'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <i className="fa-solid fa-arrow-down" /> Receita
                </button>
                <button
                  type="button"
                  onClick={() => setKind('Despesa')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    kind === 'Despesa'
                      ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <i className="fa-solid fa-arrow-up" /> Despesa
                </button>
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Nome da Categoria *</label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                kind === 'Receita'
                  ? 'Ex: Venda de Pomadas, Pacote Mensal...'
                  : 'Ex: Marketing, Equipamentos, Limpeza...'
              }
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl gold-gradient text-black font-bold text-sm cursor-pointer"
          >
            {editingCategory ? 'Salvar Alteração' : 'Incluir Categoria'}
          </button>
        </form>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 11. MODAL GERENCIAR CATEGORIAS (ATALHO RÁPIDO RECEITA / DESPESA)          */
/* ========================================================================= */
interface ExpenseCategoriesManagerModalProps {
  isOpen: boolean;
  incomeCategories: string[];
  expenseCategories: string[];
  defaultKind?: CategoryKind;
  onClose: () => void;
  onAddCategory: (name: string, kind: CategoryKind) => boolean;
  onEditCategory: (oldName: string, newName: string, kind: CategoryKind) => boolean;
  onDeleteCategory: (name: string, kind: CategoryKind) => void;
}

export function ExpenseCategoriesManagerModal({
  isOpen,
  incomeCategories,
  expenseCategories,
  defaultKind = 'Despesa',
  onClose,
  onAddCategory,
  onEditCategory,
  onDeleteCategory,
}: ExpenseCategoriesManagerModalProps) {
  const [activeKind, setActiveKind] = useState<CategoryKind>(defaultKind);
  const [newName, setNewName] = useState('');
  const [editingTarget, setEditingTarget] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');

  useEffect(() => {
    if (isOpen) {
      setActiveKind(defaultKind);
      setNewName('');
      setEditingTarget(null);
      setEditingValue('');
    }
  }, [isOpen, defaultKind]);

  if (!isOpen) return null;

  const activeList = activeKind === 'Receita' ? incomeCategories : expenseCategories;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (onAddCategory(newName.trim(), activeKind)) {
      setNewName('');
    }
  };

  const handleConfirmEdit = (oldName: string) => {
    if (onEditCategory(oldName, editingValue.trim(), activeKind)) {
      setEditingTarget(null);
      setEditingValue('');
    }
  };

  return (
    <div
      id="modal-manage-categories"
      className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 space-y-4 border border-amber-500/30 fade-in">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <i className="fa-solid fa-tags text-amber-400" />
            <h3 className="font-bold text-white">Cadastro de Categorias</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white cursor-pointer"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0B0C0E] border border-white/10">
          <button
            type="button"
            onClick={() => {
              setActiveKind('Receita');
              setEditingTarget(null);
            }}
            className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              activeKind === 'Receita'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <i className="fa-solid fa-arrow-down" /> Receita ({incomeCategories.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveKind('Despesa');
              setEditingTarget(null);
            }}
            className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              activeKind === 'Despesa'
                ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <i className="fa-solid fa-arrow-up" /> Despesa ({expenseCategories.length})
          </button>
        </div>

        <form onSubmit={handleAdd} className="space-y-1">
          <label className="block text-xs text-gray-400">
            Nome da Nova Categoria ({activeKind}) *
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={`Ex: ${activeKind === 'Receita' ? 'Pacote Mensal' : 'Material de Limpeza'}`}
              className="flex-1 bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl gold-gradient text-black font-bold text-xs cursor-pointer shrink-0"
            >
              <i className="fa-solid fa-plus mr-1" /> Incluir
            </button>
          </div>
        </form>

        <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
          {activeList.map((cat) => {
            const isEditing = editingTarget === cat;
            return (
              <div
                key={cat}
                className="p-2.5 rounded-xl bg-[#0B0C0E] border border-white/10 flex items-center justify-between gap-2"
              >
                {isEditing ? (
                  <div className="flex-1 space-y-1">
                    <label className="block text-[11px] text-amber-300">
                      Nome da Categoria *
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        autoFocus
                        value={editingValue}
                        onChange={(e) => setEditingValue(e.target.value)}
                        className="flex-1 bg-[#13151A] border border-amber-500/50 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleConfirmEdit(cat)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 text-xs font-bold cursor-pointer"
                      >
                        <i className="fa-solid fa-check" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTarget(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 text-gray-300 text-xs cursor-pointer"
                      >
                        <i className="fa-solid fa-xmark" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <span className="text-sm text-white font-medium truncate">{cat}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTarget(cat);
                          setEditingValue(cat);
                        }}
                        title="Alterar"
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                      >
                        <i className="fa-solid fa-pen" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(cat, activeKind)}
                        title="Excluir"
                        className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500 text-xs text-red-400 hover:text-white transition cursor-pointer"
                      >
                        <i className="fa-solid fa-trash" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 12. MODAL LANÇAMENTO FINANCEIRO (ENTRADA / SAÍDA MANUAL)                */
/* ========================================================================= */
interface FinancialEntryModalProps {
  isOpen: boolean;
  editingEntry: FinancialEntryItem | null;
  bankAccounts: BankAccountItem[];
  incomeCategories: string[];
  expenseCategories: string[];
  onClose: () => void;
  onOpenCategoryManager?: (kind: CategoryKind) => void;
  onSave: (entry: FinancialEntryItem, isEdit: boolean) => void;
  onGoToCreateAccount: () => void;
}

export function FinancialEntryModal({
  isOpen,
  editingEntry,
  bankAccounts,
  incomeCategories,
  expenseCategories,
  onClose,
  onOpenCategoryManager,
  onSave,
  onGoToCreateAccount,
}: FinancialEntryModalProps) {
  const [type, setType] = useState<FinancialEntryType>('Entrada');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayStr());
  const [payment, setPayment] = useState<PaymentMethod>('PIX');
  const [bankAccountId, setBankAccountId] = useState('');

  useEffect(() => {
    if (isOpen) {
      const nextType: FinancialEntryType = editingEntry ? editingEntry.type : 'Entrada';
      setType(nextType);
      setDescription(editingEntry ? editingEntry.description : '');
      setCategory(
        editingEntry
          ? editingEntry.category
          : nextType === 'Entrada'
            ? incomeCategories[0] || 'Receita Diversa'
            : expenseCategories[0] || 'Outros'
      );
      setAmount(editingEntry ? String(editingEntry.amount) : '');
      setDate(editingEntry ? editingEntry.date : getTodayStr());
      setPayment(editingEntry ? editingEntry.payment : 'PIX');
      setBankAccountId(editingEntry ? editingEntry.bankAccountId : bankAccounts[0]?.id || '');
    }
  }, [isOpen, editingEntry, bankAccounts, incomeCategories, expenseCategories]);

  useEffect(() => {
    if (!isOpen || editingEntry) return;
    const validList = type === 'Entrada' ? incomeCategories : expenseCategories;
    if (validList.length > 0 && !validList.includes(category)) {
      setCategory(validList[0]);
    }
  }, [isOpen, editingEntry, type, incomeCategories, expenseCategories, category]);

  if (!isOpen) return null;

  const categoryOptions =
    type === 'Entrada'
      ? Array.from(
          new Set([
            ...incomeCategories,
            ...(editingEntry && editingEntry.type === 'Entrada' ? [editingEntry.category] : []),
          ])
        )
      : Array.from(
          new Set([
            ...expenseCategories,
            ...(editingEntry && editingEntry.type === 'Saída' ? [editingEntry.category] : []),
          ])
        );

  const handleChangeType = (nextType: FinancialEntryType) => {
    setType(nextType);
    if (nextType === 'Entrada') {
      if (!incomeCategories.includes(category)) {
        setCategory(incomeCategories[0] || 'Receita Diversa');
      }
    } else if (!expenseCategories.includes(category)) {
      setCategory(expenseCategories[0] || 'Outros');
    }
  };

  const handleSelectPayment = (method: PaymentMethod) => {
    setPayment(method);
    const cashAcc = bankAccounts.find((b) => b.type === 'Dinheiro / Caixa');
    const digitalAcc = bankAccounts.find((b) => b.type !== 'Dinheiro / Caixa');
    if (method === 'Dinheiro' && cashAcc) {
      setBankAccountId(cashAcc.id);
    } else if (method !== 'Dinheiro' && digitalAcc) {
      setBankAccountId(digitalAcc.id);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenAcc = bankAccounts.find((b) => b.id === bankAccountId);
    if (!chosenAcc) return;

    const entry: FinancialEntryItem = {
      id: editingEntry ? editingEntry.id : 'fe' + Date.now(),
      type,
      description: description.trim(),
      category: category || categoryOptions[0] || 'Outros',
      amount: parseFloat(amount) || 0,
      date,
      payment,
      bankAccountId: chosenAcc.id,
      bankAccountName: chosenAcc.name,
    };
    onSave(entry, Boolean(editingEntry));
  };

  return (
    <div
      id="modal-financial-entry"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 space-y-4 border border-amber-500/30 max-h-[92vh] overflow-y-auto fade-in">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl gold-gradient text-black flex items-center justify-center font-bold">
              <i className="fa-solid fa-money-bill-transfer" />
            </div>
            <div>
              <h3 className="font-bold text-white">
                {editingEntry ? 'Editar Lançamento' : 'Novo Lançamento Financeiro'}
              </h3>
              <p className="text-xs text-gray-400">O saldo da conta é atualizado automaticamente</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white cursor-pointer"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Tipo: Entrada ou Saída */}
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Tipo de Lançamento *</label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0B0C0E] border border-white/10">
              <button
                type="button"
                onClick={() => handleChangeType('Entrada')}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  type === 'Entrada'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <i className="fa-solid fa-arrow-down" /> Entrada (Receita)
              </button>
              <button
                type="button"
                onClick={() => handleChangeType('Saída')}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  type === 'Saída'
                    ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <i className="fa-solid fa-arrow-up" /> Saída (Despesa)
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-1">Descrição *</label>
            <input
              type="text"
              required
              autoFocus
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                type === 'Entrada'
                  ? 'Ex: Venda de Pomada, Aporte de Caixa...'
                  : 'Ex: Compra de Café, Sangria de Caixa...'
              }
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Valor (R$) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0,00"
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Data *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs text-gray-400">Categoria</label>
              {onOpenCategoryManager && (
                <button
                  type="button"
                  onClick={() => onOpenCategoryManager(type === 'Entrada' ? 'Receita' : 'Despesa')}
                  className="text-[11px] text-amber-400 hover:underline font-medium flex items-center gap-1 cursor-pointer"
                >
                  <i className="fa-solid fa-tags" /> Gerenciar categorias
                </button>
              )}
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            >
              {categoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Forma de Pagamento *</label>
            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_OPTIONS.map((opt) => {
                const selected = payment === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelectPayment(opt.value)}
                    className={`p-2.5 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                      selected
                        ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                        : 'bg-[#0B0C0E] border-white/15 text-gray-300 hover:border-white/30'
                    }`}
                  >
                    <i className={`fa-solid ${opt.icon}`} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-1.5">
              {type === 'Entrada'
                ? 'Em qual conta o valor entrou? *'
                : 'De qual conta o valor saiu? *'}
            </label>
            {bankAccounts.length === 0 ? (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-xs text-red-300 space-y-2">
                <p>Nenhuma conta bancária ou caixa cadastrado.</p>
                <button
                  type="button"
                  onClick={onGoToCreateAccount}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-black font-bold text-xs cursor-pointer"
                >
                  Cadastrar Conta Agora
                </button>
              </div>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                {bankAccounts.map((acc) => {
                  const selected = bankAccountId === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setBankAccountId(acc.id)}
                      className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                        selected
                          ? type === 'Entrada'
                            ? 'bg-emerald-500/20 border-emerald-500 text-white'
                            : 'bg-red-500/20 border-red-500 text-white'
                          : 'bg-[#0B0C0E] border-white/15 text-gray-300 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <i
                          className={`fa-solid ${
                            acc.type === 'Dinheiro / Caixa'
                              ? 'fa-cash-register'
                              : 'fa-building-columns'
                          } text-xs ${selected ? 'text-amber-400' : 'text-gray-400'}`}
                        />
                        <span className="font-bold text-xs sm:text-sm truncate">{acc.name}</span>
                      </div>
                      <span className="text-xs text-gray-400 shrink-0 tabular-nums">
                        Saldo: <strong className="text-emerald-400">{formatBRL(acc.balance)}</strong>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={bankAccounts.length === 0}
            className="w-full py-2.5 rounded-xl gold-gradient text-black font-bold text-sm disabled:opacity-40 cursor-pointer"
          >
            {editingEntry
              ? 'Salvar Alterações'
              : type === 'Entrada'
                ? 'Registrar Entrada'
                : 'Registrar Saída'}
          </button>
        </form>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 13. MODAL CADASTRO DE AUSÊNCIA / FOLGA DE BARBEIRO                        */
/* ========================================================================= */
const ABSENCE_PERIOD_PRESETS: {
  type: AbsencePeriodType;
  label: string;
  start: string;
  end: string;
  hint: string;
}[] = [
  { type: 'Dia Inteiro', label: 'Dia Inteiro', start: '00:00', end: '23:59', hint: '00:00 às 23:59' },
  { type: 'Manhã', label: 'Manhã', start: '00:00', end: '12:00', hint: 'Até 12:00' },
  { type: 'Tarde', label: 'Tarde', start: '12:00', end: '18:00', hint: '12:00 às 18:00' },
  { type: 'Noite', label: 'Noite', start: '18:00', end: '23:59', hint: 'A partir das 18:00' },
  {
    type: 'Horário Personalizado',
    label: 'Faixa de Horário',
    start: '09:00',
    end: '12:00',
    hint: 'Definir início e fim',
  },
];

interface AbsenceModalProps {
  isOpen: boolean;
  editingAbsence: BarberAbsenceItem | null;
  barbers: BarberItem[];
  onClose: () => void;
  onSave: (absence: BarberAbsenceItem, isEdit: boolean) => void;
}

export function AbsenceModal({
  isOpen,
  editingAbsence,
  barbers,
  onClose,
  onSave,
}: AbsenceModalProps) {
  const [barberId, setBarberId] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>(getTodayStr());
  const [endDate, setEndDate] = useState<string>(getTodayStr());
  const [periodType, setPeriodType] = useState<AbsencePeriodType>('Dia Inteiro');
  const [startTime, setStartTime] = useState<string>('00:00');
  const [endTime, setEndTime] = useState<string>('23:59');
  const [reason, setReason] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      if (editingAbsence) {
        setBarberId(editingAbsence.barberId);
        setStartDate(editingAbsence.startDate);
        setEndDate(editingAbsence.endDate);
        setPeriodType(editingAbsence.periodType);
        setStartTime(editingAbsence.startTime);
        setEndTime(editingAbsence.endTime);
        setReason(editingAbsence.reason);
      } else {
        const today = getTodayStr();
        setBarberId(barbers[0]?.id || 'all');
        setStartDate(today);
        setEndDate(today);
        setPeriodType('Dia Inteiro');
        setStartTime('00:00');
        setEndTime('23:59');
        setReason('');
      }
      setFormError('');
    }
  }, [isOpen, editingAbsence, barbers]);

  if (!isOpen) return null;

  const handleSelectPeriod = (preset: (typeof ABSENCE_PERIOD_PRESETS)[number]) => {
    setPeriodType(preset.type);
    if (preset.type !== 'Horário Personalizado') {
      setStartTime(preset.start);
      setEndTime(preset.end);
    } else if (startTime === '00:00' && endTime === '23:59') {
      setStartTime('09:00');
      setEndTime('12:00');
    }
    setFormError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const safeEndDate = endDate >= startDate ? endDate : startDate;
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      setFormError('O horário final da ausência deve ser maior que o horário inicial.');
      return;
    }

    const chosenBarberName =
      barberId === 'all'
        ? 'Todos os Barbeiros'
        : barbers.find((b) => b.id === barberId)?.name || 'Barbeiro';

    onSave(
      {
        id: editingAbsence ? editingAbsence.id : 'abs' + Date.now(),
        barberId,
        barberName: chosenBarberName,
        startDate,
        endDate: safeEndDate,
        periodType,
        startTime,
        endTime,
        reason: reason.trim(),
      },
      Boolean(editingAbsence)
    );
  };

  return (
    <div
      id="modal-absence"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-lg w-full p-6 space-y-4 border border-amber-500/30 max-h-[92vh] overflow-y-auto fade-in">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl gold-gradient text-black flex items-center justify-center font-bold">
              <i className="fa-solid fa-plane-departure" />
            </div>
            <div>
              <h3 className="font-bold text-white">
                {editingAbsence ? 'Editar Ausência' : 'Cadastrar Ausência'}
              </h3>
              <p className="text-xs text-gray-400">
                Bloqueia automaticamente os horários na agenda dos clientes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white cursor-pointer"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Profissional *</label>
            <select
              value={barberId}
              onChange={(e) => setBarberId(e.target.value)}
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            >
              <option value="all">Todos os Barbeiros (Barbearia / Equipe)</option>
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Data Inicial *</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartDate(val);
                  if (endDate < val) setEndDate(val);
                }}
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Data Final *</label>
              <input
                type="date"
                required
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-2">Turno / Período da Ausência *</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ABSENCE_PERIOD_PRESETS.map((preset) => {
                const selected = periodType === preset.type;
                return (
                  <button
                    key={preset.type}
                    type="button"
                    onClick={() => handleSelectPeriod(preset)}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      selected
                        ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                        : 'bg-[#0B0C0E] border-white/15 text-gray-300 hover:border-white/30'
                    }`}
                  >
                    <div className="text-xs font-bold">{preset.label}</div>
                    <div className="text-[10px] text-gray-400 mt-0.5">{preset.hint}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {periodType === 'Horário Personalizado' && (
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#0B0C0E] border border-white/10">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Das (Início) *</label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => {
                    setStartTime(e.target.value);
                    setFormError('');
                  }}
                  className="w-full bg-[#13151A] border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Até (Fim) *</label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => {
                    setEndTime(e.target.value);
                    setFormError('');
                  }}
                  className="w-full bg-[#13151A] border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs text-gray-400 mb-1">Motivo da Ausência *</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex: Viagem, consulta médica, folga programada..."
              className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          {formError && <p className="text-xs text-red-400 font-medium">{formError}</p>}

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl gold-gradient text-black font-bold text-sm cursor-pointer"
          >
            {editingAbsence ? 'Salvar Alterações' : 'Cadastrar Ausência'}
          </button>
        </form>
      </div>
    </div>
  );
}


