import React, { useEffect, useState } from 'react';
import {
  AppointmentItem,
  BarberItem,
  ClientItem,
  PaymentMethod,
  ServiceItem,
} from '../types/barber';
import { formatBRL, getTodayStr } from '../data/defaultState';

/* ========================================================================= */
/* 1. MODAL NOVO ENCAIXE MANUAL                                              */
/* ========================================================================= */
interface NewBookingModalProps {
  isOpen: boolean;
  services: ServiceItem[];
  barbers: BarberItem[];
  onClose: () => void;
  onSave: (data: {
    clientName: string;
    clientPhone: string;
    service: ServiceItem;
    barber: BarberItem;
    date: string;
    time: string;
    payment: PaymentMethod;
  }) => void;
}

export function NewBookingModal({
  isOpen,
  services,
  barbers,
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
  const [payment, setPayment] = useState<PaymentMethod>('Pix');

  useEffect(() => {
    if (isOpen) {
      setClientName('');
      setClientPhone('');
      setServiceId(services[0]?.id || '');
      setBarberId(activeBarbers[0]?.id || '');
      setDate(getTodayStr());
      setTime('10:00');
      setPayment('Pix');
    }
  }, [isOpen, services, barbers]);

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
    });
  };

  return (
    <div
      id="modal-new-booking"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 space-y-4">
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
          <input
            type="text"
            id="mb-client-name"
            required
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="Nome do Cliente"
            className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
          />
          <input
            type="tel"
            id="mb-client-phone"
            required
            value={clientPhone}
            onChange={(e) => setClientPhone(e.target.value)}
            placeholder="WhatsApp (38) 99999-9999"
            className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
          />
          <select
            id="mb-service"
            required
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
            className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
          >
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {formatBRL(s.price)}
              </option>
            ))}
          </select>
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
          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              id="mb-date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
            <input
              type="time"
              id="mb-time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <select
            id="mb-payment"
            value={payment}
            onChange={(e) => setPayment(e.target.value as PaymentMethod)}
            className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
          >
            <option value="Pix">Pix</option>
            <option value="Cartão">Cartão</option>
            <option value="Dinheiro">Dinheiro</option>
          </select>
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
/* 2. MODAL SERVIÇO                                                          */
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
          <input
            type="text"
            id="srv-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome do Serviço (ex: Corte Degradê)"
            className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              step="0.01"
              id="srv-price"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="Preço (R$)"
              className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
            <input
              type="number"
              id="srv-duration"
              required
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="Duração (min)"
              className="bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <input
            type="text"
            id="srv-desc"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Descrição breve"
            className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
          />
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
/* 3. MODAL BARBEIRO                                                         */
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
          <input
            type="text"
            id="brb-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome do Profissional"
            className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
          />
          <input
            type="text"
            id="brb-role"
            required
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Especialidade (ex: Mestre Barbeiro)"
            className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
          />
          <div>
            <label className="block text-xs text-gray-400 mb-1">Comissão (%)</label>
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
/* 4. MODAL CONFIRMAR EXCLUSÃO DE BARBEIRO                                   */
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
          (a.status === 'Confirmado' || a.status === 'Em Atendimento')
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
/* 5. MODAL CONFIRMAR EXCLUSÃO DE CLIENTE                                    */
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
