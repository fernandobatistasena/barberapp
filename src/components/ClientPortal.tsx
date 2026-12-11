import React, { useState } from 'react';
import {
  AppState,
  AppointmentItem,
  BarberItem,
  BookingDraft,
  ServiceItem,
} from '../types/barber';
import { formatBRL, generateTimeSlots, getTodayStr } from '../data/defaultState';
import type { BusySlotItem } from '../services/firestoreSync';

interface ClientPortalProps {
  state: AppState;
  busySlots?: BusySlotItem[];
  onRequestBarberArea: () => void;
  onConfirmBooking: (params: {
    clientName: string;
    clientPhone: string;
    notes: string;
    service: ServiceItem;
    barber: BarberItem;
    date: string;
    time: string;
  }) => AppointmentItem;
}

export function ClientPortal({
  state,
  busySlots = [],
  onRequestBarberArea,
  onConfirmBooking,
}: ClientPortalProps) {
  const todayStr = getTodayStr();
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [draft, setDraft] = useState<BookingDraft>({
    service: null,
    barber: null,
    date: todayStr,
    time: null,
  });
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientNotes, setClientNotes] = useState('');
  const [confirmedAppt, setConfirmedAppt] = useState<AppointmentItem | null>(null);

  const s = state.settings;
  const fullAddress = `${s.street}, ${s.number} - ${s.neighborhood}, ${s.city} - ${s.state}`;
  const mapsHref =
    s.mapsUrl && s.mapsUrl.trim()
      ? s.mapsUrl.trim()
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`;
  const cleanWa = (s.phone || '').replace(/\D/g, '');
  const waHref = `https://wa.me/${cleanWa}`;

  const activeBarbers = state.barbers.filter((b) => b.active);

  const handleSelectService = (service: ServiceItem) => {
    setDraft((prev) => ({ ...prev, service }));
    setStep(2);
  };

  const handleSelectBarber = (barber: BarberItem) => {
    setDraft((prev) => ({
      ...prev,
      barber,
      date: !prev.date || prev.date < todayStr ? todayStr : prev.date,
    }));
    setStep(3);
  };

  const handleSelectTime = (time: string) => {
    setDraft((prev) => ({ ...prev, time }));
    setStep(4);
  };

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.service || !draft.barber || !draft.date || !draft.time) return;

    const appt = onConfirmBooking({
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      notes: clientNotes.trim(),
      service: draft.service,
      barber: draft.barber,
      date: draft.date,
      time: draft.time,
    });
    setConfirmedAppt(appt);
    setStep(5);
  };

  const resetBooking = () => {
    setDraft({ service: null, barber: null, date: todayStr, time: null });
    setClientName('');
    setClientPhone('');
    setClientNotes('');
    setConfirmedAppt(null);
    setStep(1);
  };

  // Compute day schedule and time slots for Step 3
  const renderStep3Content = () => {
    const dateVal = draft.date;
    if (!dateVal || !draft.barber) {
      return {
        statusNode: null,
        slotsNode: <p className="col-span-full text-sm text-gray-400">Sem horários configurados.</p>,
      };
    }

    const [y, m, d] = dateVal.split('-').map(Number);
    const dayIndex = new Date(y, m - 1, d).getDay();
    const schedule = s.hours[dayIndex];

    if (!schedule || !schedule.open) {
      return {
        statusNode: (
          <span className="text-red-400 font-semibold">
            <i className="fa-solid fa-door-closed mr-1" /> Barbearia fechada neste dia (
            {schedule ? schedule.day : ''}). Escolha outra data.
          </span>
        ),
        slotsNode: (
          <p className="col-span-full text-sm text-gray-400">
            Nenhum horário disponível nesta data.
          </p>
        ),
      };
    }

    const slots = generateTimeSlots(
      schedule.start,
      schedule.end,
      schedule.lunchStart,
      schedule.lunchEnd,
      30
    );
    const localBusy = state.appointments
      .filter(
        (a) =>
          a.date === dateVal && a.barberId === draft.barber?.id && a.status !== 'Cancelado'
      )
      .map((a) => a.time);
    const cloudBusy = busySlots
      .filter((sItem) => sItem.date === dateVal && sItem.barberId === draft.barber?.id)
      .map((sItem) => sItem.time);
    const busyTimes = Array.from(new Set([...localBusy, ...cloudBusy]));

    return {
      statusNode: (
        <span className="text-emerald-400">
          <i className="fa-solid fa-door-open mr-1" /> {schedule.day}: Aberto das {schedule.start}{' '}
          às {schedule.end}
        </span>
      ),
      slotsNode:
        slots.length === 0 ? (
          <p className="col-span-full text-sm text-gray-400">Sem horários configurados.</p>
        ) : (
          slots.map((time) => {
            const isBusy = busyTimes.includes(time);
            if (isBusy) {
              return (
                <button
                  key={time}
                  type="button"
                  disabled
                  title="Horário ocupado"
                  className="py-2.5 rounded-xl bg-white/5 text-gray-600 text-xs font-semibold line-through cursor-not-allowed"
                >
                  {time}
                </button>
              );
            }
            return (
              <button
                key={time}
                type="button"
                onClick={() => handleSelectTime(time)}
                className="py-2.5 rounded-xl bg-[#0B0C0E] hover:bg-amber-500 text-white hover:text-black border border-white/15 hover:border-amber-500 text-xs sm:text-sm font-semibold transition cursor-pointer"
              >
                {time}
              </button>
            );
          })
        ),
    };
  };

  const step3Data = step === 3 ? renderStep3Content() : null;

  const successDateBr = confirmedAppt ? confirmedAppt.date.split('-').reverse().join('/') : '';
  const successWaMsg = confirmedAppt
    ? encodeURIComponent(
        `Olá! Acabei de agendar na *${s.name}*:\n• Serviço: ${confirmedAppt.serviceName}\n• Barbeiro: ${confirmedAppt.barberName}\n• Data: ${successDateBr} às ${confirmedAppt.time}\n• Cliente: ${confirmedAppt.clientName}`
      )
    : '';

  return (
    <div id="client-portal" className="min-h-screen flex flex-col">
      {/* Header Cliente */}
      <header className="sticky top-0 z-30 bg-[#0B0C0E]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              id="client-logo-box"
              className="w-11 h-11 rounded-xl gold-gradient flex items-center justify-center text-black font-bold text-lg shadow-lg shadow-amber-500/20 overflow-hidden shrink-0"
            >
              {s.logo ? (
                <img
                  src={s.logo}
                  alt="Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <i className="fa-solid fa-scissors" />
              )}
            </div>
            <div className="min-w-0">
              <h1
                id="client-shop-name"
                className="font-display font-bold text-lg sm:text-xl tracking-wide text-white truncate"
              >
                {s.name}
              </h1>
              <p id="client-shop-slogan" className="text-xs text-gray-400 truncate">
                {s.slogan}
              </p>
            </div>
          </div>

          {/* Botão Área do Barbeiro */}
          <button
            type="button"
            onClick={onRequestBarberArea}
            className="px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500 text-amber-400 hover:text-black border border-amber-500/40 font-bold text-xs sm:text-sm transition-all flex items-center gap-2 shadow-sm cursor-pointer shrink-0"
          >
            <i className="fa-solid fa-shield-halved" />
            <span>Área do Barbeiro</span>
          </button>
        </div>
      </header>

      {/* Conteúdo Principal Cliente */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 sm:py-10">
        {/* Info Bar da Loja */}
        <div className="card-surface rounded-2xl p-4 mb-6 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm text-gray-300">
          <div className="flex items-center gap-2.5">
            <i className="fa-solid fa-location-dot text-amber-400" />
            <span id="client-shop-address">{fullAddress}</span>
          </div>
          <div className="flex items-center gap-3">
            <a
              id="client-maps-link"
              href={mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-400 hover:underline flex items-center gap-1 font-medium"
            >
              <i className="fa-solid fa-map-location-dot" /> Ver mapa
            </a>
            <span className="text-white/20">|</span>
            <a
              id="client-wa-link"
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-400 hover:underline flex items-center gap-1 font-medium"
            >
              <i className="fa-brands fa-whatsapp" /> WhatsApp
            </a>
          </div>
        </div>

        {/* Barra de Progresso (Stepper) */}
        <div className="grid grid-cols-4 gap-2 mb-8">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              id={`step-ind-${n}`}
              className={`h-1.5 rounded-full transition-all ${
                step !== 5 && n <= step ? 'bg-amber-500' : step === 5 ? 'bg-amber-500' : 'bg-white/10'
              }`}
            />
          ))}
        </div>

        {/* ETAPA 1: SERVIÇOS */}
        {step === 1 && (
          <section id="booking-step-1" className="fade-in">
            <div className="mb-5">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Passo 1 de 4
              </span>
              <h2 className="text-2xl font-bold text-white mt-1">Escolha o Serviço</h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Selecione o atendimento desejado abaixo
              </p>
            </div>
            <div
              id="client-services-grid"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              {state.services.map((srv) => (
                <div
                  key={srv.id}
                  onClick={() => handleSelectService(srv)}
                  className="card-surface hover:border-amber-500/60 rounded-2xl p-5 cursor-pointer transition group flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-white group-hover:text-amber-400 transition">
                        {srv.name}
                      </h3>
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-400 font-bold text-xs shrink-0">
                        {formatBRL(srv.price)}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 mt-2">
                      {srv.desc || 'Atendimento personalizado'}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-xs text-gray-400">
                    <span>
                      <i className="fa-regular fa-clock mr-1" /> {srv.duration} min
                    </span>
                    <span className="text-amber-400 font-semibold group-hover:translate-x-1 transition">
                      Selecionar <i className="fa-solid fa-chevron-right ml-0.5" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ETAPA 2: PROFISSIONAL */}
        {step === 2 && (
          <section id="booking-step-2" className="fade-in">
            <div className="flex items-center justify-between mb-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Passo 2 de 4
                </span>
                <h2 className="text-2xl font-bold text-white mt-1">Escolha o Barbeiro</h2>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs sm:text-sm text-gray-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
              >
                <i className="fa-solid fa-arrow-left" /> Voltar
              </button>
            </div>
            <div
              id="client-barbers-grid"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              {activeBarbers.length === 0 ? (
                <p className="col-span-full text-sm text-gray-400">
                  Nenhum profissional ativo no momento.
                </p>
              ) : (
                activeBarbers.map((b) => (
                  <div
                    key={b.id}
                    onClick={() => handleSelectBarber(b)}
                    className="card-surface hover:border-amber-500/60 rounded-2xl p-5 cursor-pointer transition group flex items-center gap-4"
                  >
                    <div className="w-14 h-14 rounded-2xl gold-gradient text-black font-bold text-xl flex items-center justify-center shrink-0">
                      {b.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-white group-hover:text-amber-400 transition truncate">
                        {b.name}
                      </h3>
                      <p className="text-xs text-gray-400 truncate">{b.role}</p>
                      <span className="inline-block mt-2 text-[11px] text-emerald-400 font-medium">
                        <i className="fa-solid fa-circle text-[7px] mr-1" /> Disponível
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* ETAPA 3: DATA E HORÁRIO */}
        {step === 3 && (
          <section id="booking-step-3" className="fade-in">
            <div className="flex items-center justify-between mb-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Passo 3 de 4
                </span>
                <h2 className="text-2xl font-bold text-white mt-1">Data e Horário</h2>
              </div>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs sm:text-sm text-gray-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
              >
                <i className="fa-solid fa-arrow-left" /> Voltar
              </button>
            </div>

            <div className="card-surface rounded-2xl p-5 mb-6">
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                Selecione o Dia
              </label>
              <input
                type="date"
                id="client-date-input"
                min={todayStr}
                value={draft.date}
                onChange={(e) => setDraft((prev) => ({ ...prev, date: e.target.value }))}
                className="w-full sm:w-64 bg-[#0B0C0E] border border-white/15 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-amber-500"
              />
              <p id="client-day-status" className="text-xs text-gray-400 mt-2.5">
                {step3Data?.statusNode}
              </p>
            </div>

            <div id="client-slots-container" className="card-surface rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-gray-300 mb-4">Horários Disponíveis</h3>
              <div
                id="client-slots-grid"
                className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5"
              >
                {step3Data?.slotsNode}
              </div>
            </div>
          </section>
        )}

        {/* ETAPA 4: DADOS DO CLIENTE & CONFIRMAÇÃO */}
        {step === 4 && (
          <section id="booking-step-4" className="fade-in">
            <div className="flex items-center justify-between mb-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Passo 4 de 4
                </span>
                <h2 className="text-2xl font-bold text-white mt-1">
                  Seus Dados e Confirmação
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs sm:text-sm text-gray-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
              >
                <i className="fa-solid fa-arrow-left" /> Voltar
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              <form
                onSubmit={handleSubmitBooking}
                className="lg:col-span-3 card-surface rounded-2xl p-6 space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                    Seu Nome Completo *
                  </label>
                  <input
                    type="text"
                    id="booking-client-name"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Ex: Carlos Eduardo"
                    className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                    WhatsApp (com DDD) *
                  </label>
                  <input
                    type="tel"
                    id="booking-client-phone"
                    required
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="(38) 99999-9999"
                    className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                    Observações (opcional)
                  </label>
                  <input
                    type="text"
                    id="booking-client-notes"
                    value={clientNotes}
                    onChange={(e) => setClientNotes(e.target.value)}
                    placeholder="Ex: Degradê navalhado, barba alinhada..."
                    className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3.5 rounded-xl gold-gradient text-black font-bold text-sm sm:text-base shadow-lg shadow-amber-500/20 hover:brightness-110 transition cursor-pointer"
                >
                  <i className="fa-solid fa-check-circle mr-1.5" /> Confirmar Agendamento
                </button>
              </form>

              <div className="lg:col-span-2 card-surface rounded-2xl p-6 h-fit space-y-4">
                <h3 className="font-bold text-white border-b border-white/10 pb-3">
                  Resumo da Reserva
                </h3>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-400">Serviço:</span>
                    <span id="summary-service" className="font-semibold text-white text-right">
                      {draft.service?.name || '-'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-400">Barbeiro:</span>
                    <span id="summary-barber" className="font-semibold text-white text-right">
                      {draft.barber?.name || '-'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-400">Data:</span>
                    <span id="summary-date" className="font-semibold text-white">
                      {draft.date.split('-').reverse().join('/')}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-400">Horário:</span>
                    <span id="summary-time" className="font-semibold text-amber-400">
                      {draft.time || '-'}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-white/10 pt-3 text-base">
                    <span className="text-gray-300 font-semibold">Total:</span>
                    <span id="summary-price" className="font-bold text-amber-400">
                      {formatBRL(draft.service?.price)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ETAPA 5: SUCESSO */}
        {step === 5 && confirmedAppt && (
          <section
            id="booking-step-success"
            className="fade-in max-w-lg mx-auto text-center card-surface rounded-2xl p-8"
          >
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-3xl mx-auto mb-4">
              <i className="fa-solid fa-check" />
            </div>
            <h2 className="text-2xl font-bold text-white">Agendamento Confirmado!</h2>
            <p className="text-sm text-gray-400 mt-2">
              Seu horário já está reservado na nossa agenda. Caso precise, envie o comprovante pelo
              WhatsApp.
            </p>
            <div
              id="success-details"
              className="bg-[#0B0C0E] rounded-xl p-4 my-6 text-left text-sm space-y-2 border border-white/10"
            >
              <p>
                <span className="text-gray-400">Cliente:</span>{' '}
                <strong>{confirmedAppt.clientName}</strong>
              </p>
              <p>
                <span className="text-gray-400">Serviço:</span>{' '}
                <strong>{confirmedAppt.serviceName}</strong> ({formatBRL(confirmedAppt.price)})
              </p>
              <p>
                <span className="text-gray-400">Profissional:</span>{' '}
                <strong>{confirmedAppt.barberName}</strong>
              </p>
              <p>
                <span className="text-gray-400">Data e Hora:</span>{' '}
                <strong className="text-amber-400">
                  {successDateBr} às {confirmedAppt.time}
                </strong>
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <a
                id="success-wa-btn"
                href={`https://wa.me/${cleanWa}?text=${successWaMsg}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center justify-center gap-2"
              >
                <i className="fa-brands fa-whatsapp text-lg" /> Enviar no WhatsApp
              </a>
              <button
                type="button"
                onClick={resetBooking}
                className="flex-1 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm cursor-pointer"
              >
                Novo Agendamento
              </button>
            </div>
          </section>
        )}

        {/* Horários de Funcionamento no Rodapé do Cliente */}
        <div className="mt-10 card-surface rounded-2xl p-5">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
            <i className="fa-regular fa-clock text-amber-400" /> Horários de Funcionamento
          </h3>
          <div
            id="client-hours-summary"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs"
          >
            {s.hours.map((h) => (
              <div
                key={h.day}
                className="p-2.5 rounded-xl bg-[#0B0C0E] border border-white/5 flex items-center justify-between"
              >
                <span className="text-gray-400 font-medium">{h.day.split('-')[0]}</span>
                {h.open ? (
                  <span className="text-white font-semibold">
                    {h.start} – {h.end}
                  </span>
                ) : (
                  <span className="text-red-400 font-semibold">Fechado</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
