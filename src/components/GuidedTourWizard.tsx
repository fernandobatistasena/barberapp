import React, { useEffect, useState } from 'react';
import {
  AdminTab,
  AppState,
  BarberItem,
  ServiceItem,
  ShopSettings,
} from '../types/barber';
import { formatPhoneInput } from '../data/defaultState';

export function getTutorialStorageKey(tenantId: string): string {
  return `barberapp_tutorial_done_v1_${tenantId || 'individual'}`;
}

export interface TourFieldStep {
  tab: AdminTab;
  title: string;
  subtitle: string;
  description: string;
  fields: { label: string; tip: string }[];
}

export const BARBERAPP_FIELD_TOUR_STEPS: TourFieldStep[] = [
  {
    tab: 'dashboard',
    title: '1. Painel Geral (Dashboard)',
    subtitle: 'Visão rápida do dia e do mês',
    description:
      'Logo ao entrar no BarberApp, acompanhe quantos clientes estão agendados para hoje, o faturamento previsto/recebido e o resumo de atendimentos por profissional.',
    fields: [
      { label: 'Agendamentos Hoje', tip: 'Total de horários marcados para a data atual.' },
      { label: 'Faturamento Hoje', tip: 'Soma automática dos atendimentos concluídos e confirmados.' },
      { label: 'Visão Geral de Comissões', tip: 'Acompanhe os ganhos da equipe por mês selecionado.' },
    ],
  },
  {
    tab: 'agenda',
    title: '2. Agenda Diária, Semanal e Novo Encaixe',
    subtitle: 'Organização visual por profissional',
    description:
      'Na Agenda você acompanha colunas individuais por barbeiro, alterna para visão Semanal ou Lista e marca chegada, início, conclusão, edição ou falta com 1 clique.',
    fields: [
      { label: 'Data / Profissional / Status', tip: 'Filtre rapidamente por dia, barbeiro ou situação.' },
      { label: 'Botões Diária · Semanal · Lista', tip: 'Escolha o melhor modo de visualização da semana.' },
      { label: 'Botão + Novo Encaixe', tip: 'Adiciona agendamentos manuais evitando conflitos de horário.' },
    ],
  },
  {
    tab: 'servicos',
    title: '3. Catálogo de Serviços & Duração',
    subtitle: 'Base automática de cálculo de horários',
    description:
      'Cada serviço cadastrado define o valor e o tempo em minutos. O sistema cruza automaticamente esses minutos com a agenda para nunca encavalar horários.',
    fields: [
      { label: 'Nome do Serviço *', tip: 'Ex: Corte Degradê, Barba Completa ou Combo.' },
      { label: 'Valor (R$) *', tip: 'Preço padrão cobrado no atendimento.' },
      { label: 'Duração (minutos) *', tip: 'Bloqueia exatamente o tempo certo na grade do cliente.' },
    ],
  },
  {
    tab: 'equipe',
    title: '4. Cadastro de Barbeiros & Jornadas',
    subtitle: 'Equipe simples e horários sob medida',
    description:
      'Cadastre cada barbeiro apenas com seus dados essenciais (Nome, Especialidade, Comissão, Celular e E-mail) e ajuste os dias e horários de trabalho clicando em Jornada.',
    fields: [
      { label: 'Nome & Especialidade *', tip: 'Identifica o profissional para o cliente na escolha online.' },
      { label: 'Comissão (%) *', tip: 'Percentual calculado automaticamente ao concluir cortes.' },
      { label: 'Celular & E-mail + Botão Jornada', tip: 'Contatos do barbeiro e expediente individual.' },
    ],
  },
  {
    tab: 'ausencias',
    title: '5. Ausências, Folgas e Férias',
    subtitle: 'Bloqueio automático da agenda online',
    description:
      'Vai viajar, folgar ou fechar em um horário específico? Cadastre aqui e os horários somem na hora do portal de agendamento dos clientes.',
    fields: [
      { label: 'Profissional & Tipo', tip: 'Escolha um barbeiro ou toda a equipe (Folga, Férias, Bloqueio).' },
      { label: 'Data Início / Fim & Período', tip: 'Dia inteiro, turno (Manhã/Tarde/Noite) ou faixa personalizada.' },
      { label: 'Motivo da Ausência *', tip: 'Registrado para histórico e controle interno.' },
    ],
  },
  {
    tab: 'clientes',
    title: '6. Clientes & Histórico Automático',
    subtitle: 'Reconhecimento automático pelo celular',
    description:
      'Cada cliente que agenda pelo site entra na sua base com contagem de visitas e telefone. Você também pode cadastrar ou editar manualmente a qualquer momento.',
    fields: [
      { label: 'Buscar Cliente', tip: 'Pesquise por nome ou número de WhatsApp.' },
      { label: 'Botão + Novo Cliente', tip: 'Cadastre nome, celular e observações de preferência.' },
    ],
  },
  {
    tab: 'financeiro',
    title: '7. Painel Financeiro & Relatórios',
    subtitle: 'Controle exclusivo do proprietário',
    description:
      'Acompanhe faturamento, ticket médio, comissões, despesas a pagar (com botão de Estorno), saldos bancários e exporte relatórios em CSV.',
    fields: [
      { label: 'Filtros por Período, Barbeiro e Pagamento', tip: 'Analise qualquer intervalo de datas.' },
      { label: 'Contas a Pagar & Estorno', tip: 'Dê baixa escolhendo o banco ou estorne se precisar desfazer.' },
      { label: 'Relatórios & CSV', tip: 'Exporte fechamentos por dia, pagamento ou profissional.' },
    ],
  },
  {
    tab: 'empresas',
    title: '8. Empresas & Acessos + Configurações',
    subtitle: 'Nuvem, link exclusivo e sua marca',
    description:
      'Em Empresas & Acessos você libera e-mails Google e copia seu link de agendamento. Em Configurações você altera logomarca, endereço, horários da loja e sua senha de acesso.',
    fields: [
      { label: 'Empresas & Usuários Gmail', tip: 'Gerencie ambientes isolados e e-mails autorizados.' },
      { label: 'Usuário e Senha do Proprietário', tip: 'Personalize suas credenciais de entrada em Configurações.' },
    ],
  },
];

interface BarberAppOnboardingModalProps {
  isOpen: boolean;
  state: AppState;
  onSkipAll: () => void;
  onStartFieldTour: () => void;
  onSaveShopStep: (settings: ShopSettings) => void;
  onSaveServiceStep: (service: ServiceItem, isEdit: boolean) => void;
  onSaveBarberStep: (data: {
    id?: string;
    name: string;
    role: string;
    commission: number;
    phone?: string;
    email?: string;
  }) => Promise<void> | void;
}

export function BarberAppOnboardingModal({
  isOpen,
  state,
  onSkipAll,
  onStartFieldTour,
  onSaveShopStep,
  onSaveServiceStep,
  onSaveBarberStep,
}: BarberAppOnboardingModalProps) {
  // 1: Boas-vindas | 2: Barbearia | 3: Serviço | 4: Barbeiro | 5: Mensagem Final
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Step 2: Shop details
  const [shopName, setShopName] = useState('');
  const [shopPhone, setShopPhone] = useState('');
  const [shopCity, setShopCity] = useState('');
  const [shopSlogan, setShopSlogan] = useState('');

  // Step 3: Initial service
  const firstService = state.services[0] || null;
  const [srvName, setSrvName] = useState('');
  const [srvPrice, setSrvPrice] = useState('');
  const [srvDuration, setSrvDuration] = useState('30');
  const [srvDesc, setSrvDesc] = useState('');

  // Step 4: First barber (only Nome, Especialidade, Comissão, Celular, E-mail)
  const firstBarber: BarberItem | null = state.barbers[0] || null;
  const [barberName, setBarberName] = useState('');
  const [barberRole, setBarberRole] = useState('');
  const [barberCommission, setBarberCommission] = useState('50');
  const [barberPhone, setBarberPhone] = useState('');
  const [barberEmail, setBarberEmail] = useState('');
  const [savingStep, setSavingStep] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setShopName(state.settings.name || 'Minha Barbearia');
      setShopPhone(state.settings.phone || '');
      setShopCity(state.settings.city || '');
      setShopSlogan(state.settings.slogan || '');

      const s0 = state.services[0];
      setSrvName(s0 ? s0.name : 'Corte Degradê / Social');
      setSrvPrice(s0 ? String(s0.price) : '40');
      setSrvDuration(s0 ? String(s0.duration) : '30');
      setSrvDesc(s0 ? s0.desc : 'Acabamento na navalha e finalização.');

      const b0 = state.barbers[0];
      setBarberName(b0 ? b0.name : '');
      setBarberRole(b0 ? b0.role : 'Barbeiro');
      setBarberCommission(b0 ? String(b0.commission) : '50');
      setBarberPhone(b0?.phone ? formatPhoneInput(b0.phone) : '');
      setBarberEmail(b0?.email || '');
      setSavingStep(false);
    }
  }, [isOpen, state.settings, state.services, state.barbers]);

  if (!isOpen) return null;

  const progressPct = step * 20;

  const handleSaveShopAndNext = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveShopStep({
      ...state.settings,
      name: shopName.trim() || state.settings.name,
      phone: shopPhone.trim(),
      city: shopCity.trim(),
      slogan: shopSlogan.trim(),
    });
    setStep(3);
  };

  const handleSaveServiceAndNext = (e: React.FormEvent) => {
    e.preventDefault();
    const isEdit = Boolean(firstService);
    onSaveServiceStep(
      {
        id: firstService ? firstService.id : `s${Date.now()}`,
        name: srvName.trim() || 'Corte Padrão',
        price: parseFloat(srvPrice) || 0,
        duration: Math.max(5, parseInt(srvDuration, 10) || 30),
        desc: srvDesc.trim(),
      },
      isEdit
    );
    setStep(4);
  };

  const handleSaveBarberAndNext = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStep(true);
    try {
      await onSaveBarberStep({
        id: firstBarber?.id,
        name: barberName.trim() || 'Barbeiro Principal',
        role: barberRole.trim() || 'Barbeiro',
        commission: parseFloat(barberCommission) || 50,
        phone: barberPhone.trim() || undefined,
        email: barberEmail.trim() || undefined,
      });
      setStep(5);
    } finally {
      setSavingStep(false);
    }
  };

  return (
    <div
      id="modal-barberapp-onboarding"
      className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-amber-500/40 fade-in space-y-6 max-h-[94vh] overflow-y-auto">
        {/* Topo + Barra de Progresso */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl gold-gradient text-black flex items-center justify-center font-bold shrink-0">
                <i className="fa-solid fa-scissors" />
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wider font-bold text-amber-400 block">
                  BarberApp · Passo {step} de 5
                </span>
                <p className="text-xs text-gray-400">Configuração Guiada Inicial</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSkipAll}
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-gray-300 hover:text-white transition cursor-pointer whitespace-nowrap"
            >
              Pular Tutorial
            </button>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full gold-gradient transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* ETAPA 1: BOAS-VINDAS */}
        {step === 1 && (
          <div className="space-y-5 fade-in">
            <div className="rounded-2xl bg-gradient-to-br from-amber-500/20 via-amber-500/5 to-transparent border border-amber-500/30 p-5 sm:p-6 space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold">
                <i className="fa-solid fa-sparkles" /> Seja muito bem-vindo!
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
                Bem-vindo ao <span className="text-amber-400">BarberApp</span>!
              </h2>
              <p className="text-sm text-gray-200 leading-relaxed">
                Preparamos este guia rápido para deixar sua barbearia pronta para receber
                agendamentos em poucos instantes. Em 3 passinhos simples você confere os dados da
                loja, seu serviço principal e seu primeiro profissional — e depois fazemos um tour
                rápido pelos campos do sistema!
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#0B0C0E] border border-white/10 space-y-1">
                <i className="fa-solid fa-calendar-check text-amber-400 text-base" />
                <p className="font-bold text-white">Agenda Inteligente</p>
                <p className="text-gray-400">Calcula horários livres pela duração de cada corte.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0B0C0E] border border-white/10 space-y-1">
                <i className="fa-solid fa-users text-emerald-400 text-base" />
                <p className="font-bold text-white">Equipe &amp; Clientes</p>
                <p className="text-gray-400">Histórico por celular, folgas e jornadas sob controle.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0B0C0E] border border-white/10 space-y-1">
                <i className="fa-solid fa-wallet text-sky-400 text-base" />
                <p className="font-bold text-white">Caixa &amp; Lucro Real</p>
                <p className="text-gray-400">Comissões, contas bancárias e relatórios em 1 clique.</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={onStartFieldTour}
                className="text-xs font-semibold text-amber-400 hover:underline cursor-pointer"
              >
                Ir direto para o Tour pelos Campos →
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-6 py-3 rounded-xl gold-gradient text-black font-bold text-sm shadow-lg shadow-amber-500/20 hover:brightness-110 transition flex items-center gap-2 cursor-pointer ml-auto"
              >
                Começar Cadastro Prévio <i className="fa-solid fa-arrow-right" />
              </button>
            </div>
          </div>
        )}

        {/* ETAPA 2: CADASTRO PRÉVIO DA BARBEARIA */}
        {step === 2 && (
          <form onSubmit={handleSaveShopAndNext} className="space-y-4 fade-in">
            <div>
              <h3 className="text-lg font-bold text-white">1. Dados da Sua Barbearia</h3>
              <p className="text-xs text-gray-400 mt-0.5">
                Essas informações aparecem no topo da página de agendamento para os clientes.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="onb-shop-name" className="block text-xs font-semibold text-gray-300 mb-1">
                  Nome da Barbearia *
                </label>
                <input
                  id="onb-shop-name"
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="Ex: Barbearia Estilo Premium"
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label htmlFor="onb-shop-phone" className="block text-xs font-semibold text-gray-300 mb-1">
                  WhatsApp da Barbearia
                </label>
                <input
                  id="onb-shop-phone"
                  type="text"
                  value={shopPhone}
                  onChange={(e) => setShopPhone(e.target.value)}
                  placeholder="5538999999999"
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label htmlFor="onb-shop-city" className="block text-xs font-semibold text-gray-300 mb-1">
                  Cidade
                </label>
                <input
                  id="onb-shop-city"
                  type="text"
                  value={shopCity}
                  onChange={(e) => setShopCity(e.target.value)}
                  placeholder="Ex: Montes Claros"
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="onb-shop-slogan" className="block text-xs font-semibold text-gray-300 mb-1">
                  Slogan / Descrição Curta
                </label>
                <input
                  id="onb-shop-slogan"
                  type="text"
                  value={shopSlogan}
                  onChange={(e) => setShopSlogan(e.target.value)}
                  placeholder="Cortes clássicos, degradê e barboterapia"
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                <i className="fa-solid fa-arrow-left mr-1.5" /> Voltar
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl gold-gradient text-black font-bold text-sm cursor-pointer"
              >
                Salvar e Avançar <i className="fa-solid fa-arrow-right ml-1.5" />
              </button>
            </div>
          </form>
        )}

        {/* ETAPA 3: SERVIÇO PRINCIPAL */}
        {step === 3 && (
          <form onSubmit={handleSaveServiceAndNext} className="space-y-4 fade-in">
            <div>
              <h3 className="text-lg font-bold text-white">2. Serviço Principal</h3>
              <p className="text-xs text-gray-400 mt-0.5">
                Ajuste ou confirme seu principal serviço. Depois você pode adicionar quantos quiser na aba Serviços.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="onb-srv-name" className="block text-xs font-semibold text-gray-300 mb-1">
                  Nome do Serviço *
                </label>
                <input
                  id="onb-srv-name"
                  type="text"
                  required
                  value={srvName}
                  onChange={(e) => setSrvName(e.target.value)}
                  placeholder="Ex: Corte Degradê / Social"
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label htmlFor="onb-srv-price" className="block text-xs font-semibold text-gray-300 mb-1">
                  Valor (R$) *
                </label>
                <input
                  id="onb-srv-price"
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  value={srvPrice}
                  onChange={(e) => setSrvPrice(e.target.value)}
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label htmlFor="onb-srv-dur" className="block text-xs font-semibold text-gray-300 mb-1">
                  Duração (minutos) *
                </label>
                <input
                  id="onb-srv-dur"
                  type="number"
                  min={5}
                  step={5}
                  required
                  value={srvDuration}
                  onChange={(e) => setSrvDuration(e.target.value)}
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="onb-srv-desc" className="block text-xs font-semibold text-gray-300 mb-1">
                  Descrição
                </label>
                <input
                  id="onb-srv-desc"
                  type="text"
                  value={srvDesc}
                  onChange={(e) => setSrvDesc(e.target.value)}
                  placeholder="Detalhes do atendimento"
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                <i className="fa-solid fa-arrow-left mr-1.5" /> Voltar
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl gold-gradient text-black font-bold text-sm cursor-pointer"
              >
                Salvar e Avançar <i className="fa-solid fa-arrow-right ml-1.5" />
              </button>
            </div>
          </form>
        )}

        {/* ETAPA 4: CADASTRO DO BARBEIRO */}
        {step === 4 && (
          <form onSubmit={(e) => void handleSaveBarberAndNext(e)} className="space-y-4 fade-in">
            <div>
              <h3 className="text-lg font-bold text-white">3. Cadastro do Barbeiro</h3>
              <p className="text-xs text-gray-400 mt-0.5">
                Informe os dados do profissional que vai aparecer para seus clientes agendarem.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="onb-brb-name" className="block text-xs font-semibold text-gray-300 mb-1">
                  Nome *
                </label>
                <input
                  id="onb-brb-name"
                  type="text"
                  required
                  value={barberName}
                  onChange={(e) => setBarberName(e.target.value)}
                  placeholder="Ex: Fábio Sena"
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label htmlFor="onb-brb-role" className="block text-xs font-semibold text-gray-300 mb-1">
                  Especialidade *
                </label>
                <input
                  id="onb-brb-role"
                  type="text"
                  required
                  value={barberRole}
                  onChange={(e) => setBarberRole(e.target.value)}
                  placeholder="Ex: Degradê e Barba"
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label htmlFor="onb-brb-comm" className="block text-xs font-semibold text-gray-300 mb-1">
                  Comissão (%) *
                </label>
                <input
                  id="onb-brb-comm"
                  type="number"
                  step="0.5"
                  min={0}
                  max={100}
                  required
                  value={barberCommission}
                  onChange={(e) => setBarberCommission(e.target.value)}
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label htmlFor="onb-brb-phone" className="block text-xs font-semibold text-gray-300 mb-1">
                  Celular
                </label>
                <input
                  id="onb-brb-phone"
                  type="tel"
                  value={barberPhone}
                  onChange={(e) => setBarberPhone(formatPhoneInput(e.target.value))}
                  placeholder="(38) 99999-9999"
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label htmlFor="onb-brb-email" className="block text-xs font-semibold text-gray-300 mb-1">
                  E-mail
                </label>
                <input
                  id="onb-brb-email"
                  type="email"
                  value={barberEmail}
                  onChange={(e) => setBarberEmail(e.target.value)}
                  placeholder="barbeiro@email.com"
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                <i className="fa-solid fa-arrow-left mr-1.5" /> Voltar
              </button>
              <button
                type="submit"
                disabled={savingStep}
                className="px-6 py-2.5 rounded-xl gold-gradient text-black font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {savingStep ? 'Salvando...' : 'Finalizar Cadastro Prévio'}{' '}
                <i className="fa-solid fa-check ml-1.5" />
              </button>
            </div>
          </form>
        )}

        {/* ETAPA 5: MENSAGEM FINAL INSPIRADORA */}
        {step === 5 && (
          <div className="space-y-5 fade-in text-center">
            <div className="w-16 h-16 rounded-2xl gold-gradient text-black flex items-center justify-center text-3xl mx-auto shadow-lg shadow-amber-500/25">
              <i className="fa-solid fa-heart" />
            </div>

            <div className="space-y-3">
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                Tudo pronto para brilhar!
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Obrigado de coração por usar o <span className="text-amber-400">BarberApp</span>!
              </h2>
              <div className="rounded-2xl bg-[#0B0C0E] border border-amber-500/30 p-5 text-sm text-gray-200 leading-relaxed space-y-2.5 text-left">
                <p>
                  Sabemos o quanto o seu trabalho transforma a autoestima de cada cliente que se senta
                  na sua cadeira — e cada corte carrega dedicação, talento e história.
                </p>
                <p>
                  O <strong className="text-amber-400">BarberApp</strong> nasce para caminhar junto
                  com você todos os dias: organizando sua agenda sem sufoco, protegendo seu tempo,
                  cuidando do controle dos horários, das comissões e de todo o financeiro da sua
                  barbearia com clareza e leveza.
                </p>
                <p className="text-emerald-300 font-semibold">
                  Desejamos cadeiras sempre cheias, clientes encantados e muito sucesso na gestão da
                  sua barbearia. Conte com o BarberApp em cada conquista!
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={onSkipAll}
                className="flex-1 py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold transition cursor-pointer"
              >
                Ir Direto para o Painel
              </button>
              <button
                type="button"
                onClick={onStartFieldTour}
                className="flex-1 py-3 px-5 rounded-xl gold-gradient text-black font-bold text-sm shadow-lg shadow-amber-500/20 hover:brightness-110 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <i className="fa-solid fa-compass" /> Fazer Tour pelos Campos
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface BarberAppFieldTourOverlayProps {
  isOpen: boolean;
  stepIndex: number;
  steps: TourFieldStep[];
  onPrev: () => void;
  onNext: () => void;
  onFinish: () => void;
}

export function BarberAppFieldTourOverlay({
  isOpen,
  stepIndex,
  steps,
  onPrev,
  onNext,
  onFinish,
}: BarberAppFieldTourOverlayProps) {
  if (!isOpen || steps.length === 0) return null;
  const current = steps[Math.min(stepIndex, steps.length - 1)];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex >= steps.length - 1;

  return (
    <div
      id="barberapp-field-tour"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-md z-[65] card-surface rounded-2xl p-5 shadow-2xl border-2 border-amber-500/60 bg-[#13151A]/95 backdrop-blur-md space-y-4 fade-in"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl gold-gradient text-black flex items-center justify-center font-bold shrink-0">
            <i className="fa-solid fa-compass" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] uppercase tracking-wider font-bold text-amber-400 block">
              Tour pelos Campos · {stepIndex + 1} de {steps.length}
            </span>
            <h4 className="font-bold text-white text-sm sm:text-base truncate">{current.title}</h4>
          </div>
        </div>
        <button
          type="button"
          onClick={onFinish}
          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-gray-300 hover:text-white cursor-pointer shrink-0"
        >
          Pular Tudo
        </button>
      </div>

      <div className="space-y-2.5">
        <p className="text-xs font-semibold text-amber-300">{current.subtitle}</p>
        <p className="text-xs text-gray-200 leading-relaxed">{current.description}</p>
        <div className="space-y-1.5 pt-1">
          {current.fields.map((f) => (
            <div
              key={f.label}
              className="p-2 rounded-xl bg-[#0B0C0E] border border-white/10 text-xs flex flex-col gap-0.5"
            >
              <span className="font-bold text-amber-400">{f.label}</span>
              <span className="text-gray-400 text-[11px]">{f.tip}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
        <button
          type="button"
          disabled={isFirst}
          onClick={onPrev}
          className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
        >
          <i className="fa-solid fa-arrow-left mr-1" /> Anterior
        </button>
        <div className="flex items-center gap-1">
          {steps.map((st, idx) => (
            <span
              key={st.tab}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIndex ? 'w-4 bg-amber-400' : 'w-1.5 bg-white/20'
              }`}
            />
          ))}
        </div>
        {isLast ? (
          <button
            type="button"
            onClick={onFinish}
            className="px-4 py-2 rounded-xl gold-gradient text-black font-bold text-xs cursor-pointer"
          >
            Concluir Tour <i className="fa-solid fa-check ml-1" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onNext}
            className="px-4 py-2 rounded-xl gold-gradient text-black font-bold text-xs cursor-pointer"
          >
            Próximo <i className="fa-solid fa-arrow-right ml-1" />
          </button>
        )}
      </div>
    </div>
  );
}

interface PublicTourModalProps {
  isOpen: boolean;
  shopName: string;
  onClose: () => void;
  onOpenBarberLogin: () => void;
}

const PUBLIC_TOUR_SLIDES = [
  {
    badge: 'Bem-vindo ao BarberApp',
    title: 'Conheça o sistema completo da barbearia',
    icon: 'fa-sparkles',
    text: 'O BarberApp une o agendamento rápido pelo celular para o cliente com um painel de gestão completo para o dono da barbearia.',
    highlights: [
      'Agendamento em 4 passos: Serviço → Barbeiro → Data/Horário → Seus Dados',
      'Seu celular funciona como código para ver ou cancelar horários marcados',
      'Horários calculados automaticamente conforme a duração real de cada corte',
    ],
  },
  {
    badge: 'Para o Dono da Barbearia',
    title: 'Controle total da agenda e do financeiro',
    icon: 'fa-crown',
    text: 'Ao clicar em "Área do Barbeiro" ao lado e entrar como Proprietário, o sistema abre o tutorial inicial de cadastro e um tour passo a passo pelos campos.',
    highlights: [
      'Agenda Diária por colunas, Semanal com filtros e fila Meu Dia',
      'Cadastro de Barbeiros, Jornadas individuais e bloqueio de Ausências',
      'Contas Bancárias, Contas a Pagar com Estorno e Relatórios em CSV',
    ],
  },
  {
    badge: 'Com toda energia!',
    title: 'Sempre que precisar, clique aqui para rever',
    icon: 'fa-compass',
    text: 'Esse botão fica sempre disponível ao lado do login para que você ou seus clientes possam reconhecer cada etapa do BarberApp a qualquer momento.',
    highlights: [
      'Escolha "Entrar na Área do Barbeiro" para configurar sua barbearia agora',
      'Ou clique em "Voltar para Agendamento" para testar como cliente',
    ],
  },
];

export function PublicTourModal({
  isOpen,
  shopName,
  onClose,
  onOpenBarberLogin,
}: PublicTourModalProps) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (isOpen) setIdx(0);
  }, [isOpen]);

  if (!isOpen) return null;
  const slide = PUBLIC_TOUR_SLIDES[idx];
  const isLast = idx === PUBLIC_TOUR_SLIDES.length - 1;

  return (
    <div
      id="modal-public-tour"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-lg w-full p-6 sm:p-7 border border-amber-500/40 shadow-2xl space-y-5 fade-in">
        <div className="flex items-center justify-between gap-3">
          <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
            {slide.badge} · {idx + 1}/{PUBLIC_TOUR_SLIDES.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-gray-400 hover:text-white font-semibold cursor-pointer"
          >
            Pular Tour
          </button>
        </div>

        <div className="space-y-3">
          <div className="w-12 h-12 rounded-xl gold-gradient text-black flex items-center justify-center text-xl">
            <i className={`fa-solid ${slide.icon}`} />
          </div>
          <h3 className="text-xl font-bold text-white">{slide.title}</h3>
          <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
            {slide.text} ({shopName})
          </p>
          <ul className="space-y-2 pt-1">
            {slide.highlights.map((h) => (
              <li
                key={h}
                className="text-xs text-gray-200 bg-[#0B0C0E] border border-white/10 rounded-xl px-3.5 py-2.5 flex items-start gap-2"
              >
                <i className="fa-solid fa-check text-emerald-400 mt-0.5 shrink-0" />
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <button
            type="button"
            disabled={idx === 0}
            onClick={() => setIdx((p) => Math.max(0, p - 1))}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
          >
            Anterior
          </button>
          <div className="flex items-center gap-2 ml-auto">
            {isLast ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
                >
                  Voltar para Agendamento
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBarberLogin();
                  }}
                  className="px-4 py-2 rounded-xl gold-gradient text-black font-bold text-xs cursor-pointer"
                >
                  Entrar na Área do Barbeiro
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setIdx((p) => Math.min(PUBLIC_TOUR_SLIDES.length - 1, p + 1))}
                className="px-5 py-2 rounded-xl gold-gradient text-black font-bold text-xs cursor-pointer"
              >
                Avançar <i className="fa-solid fa-arrow-right ml-1" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
