import { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  AppointmentItem,
  AppointmentStatus,
  BankAccountItem,
  BarberItem,
  CategoryKind,
  ClientItem,
  ExpenseItem,
  FinancialEntryItem,
  PaymentMethod,
  ServiceItem,
  ShopSettings,
  ToastMessage,
} from './types/barber';
import {
  AUTH_KEY,
  formatBRL,
  loadAppState,
  roundCurrency,
  safeSession,
  safeStorage,
  STORAGE_KEY,
} from './data/defaultState';
import { ToastContainer } from './components/ToastContainer';
import { ClientPortal } from './components/ClientPortal';
import { LoginModal } from './components/LoginModal';
import { AdminPanel } from './components/AdminPanel';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    () => safeSession.get(AUTH_KEY) === 'true' || safeStorage.get(AUTH_KEY) === 'true'
  );
  const [viewMode, setViewMode] = useState<'client' | 'admin'>('client');
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = 't_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const updateState = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const next = updater(prev);
      safeStorage.set(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  useEffect(() => {
    document.title = `${state.settings.name} — Agendamento & Gestão`;
  }, [state.settings.name]);

  const handleRequestBarberArea = () => {
    if (isAuthenticated) {
      setViewMode('admin');
    } else {
      setLoginModalOpen(true);
    }
  };

  const handleLoginSuccess = (remember: boolean) => {
    setIsAuthenticated(true);
    safeSession.set(AUTH_KEY, 'true');
    if (remember) {
      safeStorage.set(AUTH_KEY, 'true');
    }
    setLoginModalOpen(false);
    setViewMode('admin');
    showToast('Bem-vindo à Área do Barbeiro!');
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    safeSession.remove(AUTH_KEY);
    safeStorage.remove(AUTH_KEY);
    setViewMode('client');
    showToast('Sessão encerrada com segurança.');
  };

  const handleClientBooking = (params: {
    clientName: string;
    clientPhone: string;
    notes: string;
    service: ServiceItem;
    barber: BarberItem;
    date: string;
    time: string;
  }): AppointmentItem => {
    const cleanTargetPhone = params.clientPhone.replace(/\D/g, '');
    const existingClient = state.clients.find(
      (c) => c.phone.replace(/\D/g, '') === cleanTargetPhone
    );
    const clientId = existingClient ? existingClient.id : 'c' + Date.now();

    const newAppt: AppointmentItem = {
      id: 'a' + Date.now(),
      clientId,
      clientName: params.clientName,
      clientPhone: params.clientPhone,
      serviceId: params.service.id,
      serviceName: params.service.name,
      price: params.service.price,
      barberId: params.barber.id,
      barberName: params.barber.name,
      date: params.date,
      time: params.time,
      notes: params.notes,
      status: 'Confirmado',
      payment: 'PIX',
    };

    updateState((prev) => {
      const idx = prev.clients.findIndex(
        (c) => c.phone.replace(/\D/g, '') === cleanTargetPhone
      );
      let nextClients: ClientItem[];
      if (idx >= 0) {
        nextClients = prev.clients.map((c, i) =>
          i === idx
            ? {
                ...c,
                name: params.clientName,
                visits: c.visits + 1,
                lastVisit: params.date,
              }
            : c
        );
      } else {
        nextClients = [
          ...prev.clients,
          {
            id: clientId,
            name: params.clientName,
            phone: params.clientPhone,
            visits: 1,
            lastVisit: params.date,
          },
        ];
      }
      return {
        ...prev,
        clients: nextClients,
        appointments: [
          ...prev.appointments,
          { ...newAppt, clientId: nextClients[idx >= 0 ? idx : nextClients.length - 1].id },
        ],
      };
    });

    showToast('Agendamento realizado com sucesso!');
    return newAppt;
  };

  const handleUpdateApptStatus = (id: string, status: AppointmentStatus) => {
    const target = state.appointments.find((a) => a.id === id);
    updateState((prev) => {
      const existing = prev.appointments.find((a) => a.id === id);
      const shouldRevert =
        existing &&
        existing.status === 'Concluído' &&
        status !== 'Concluído' &&
        Boolean(existing.bankAccountId);

      return {
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === id
            ? {
                ...a,
                status,
                bankAccountId: shouldRevert ? undefined : a.bankAccountId,
                bankAccountName: shouldRevert ? undefined : a.bankAccountName,
              }
            : a
        ),
        bankAccounts: shouldRevert && existing?.bankAccountId
          ? prev.bankAccounts.map((b) =>
              b.id === existing.bankAccountId
                ? { ...b, balance: roundCurrency(Number(b.balance) - Number(existing.price)) }
                : b
            )
          : prev.bankAccounts,
      };
    });
    if (target?.status === 'Concluído' && status !== 'Concluído' && target.bankAccountId) {
      showToast(
        `Status atualizado para ${status} e ${formatBRL(target.price)} estornado de ${
          target.bankAccountName || 'conta'
        }.`
      );
    } else {
      showToast(`Status atualizado para ${status}.`);
    }
  };

  const handleRevertAppointment = (appointmentId: string) => {
    const appt = state.appointments.find((a) => a.id === appointmentId);
    if (!appt || appt.status !== 'Concluído') return;

    const acc = appt.bankAccountId
      ? state.bankAccounts.find((b) => b.id === appt.bankAccountId)
      : undefined;

    updateState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              status: 'Confirmado',
              bankAccountId: undefined,
              bankAccountName: undefined,
            }
          : a
      ),
      bankAccounts: appt.bankAccountId
        ? prev.bankAccounts.map((b) =>
            b.id === appt.bankAccountId
              ? { ...b, balance: roundCurrency(Number(b.balance) - Number(appt.price)) }
              : b
          )
        : prev.bankAccounts,
    }));

    if (acc) {
      showToast(
        `Atendimento estornado! ${formatBRL(appt.price)} revertido do saldo de ${acc.name}.`
      );
    } else {
      showToast('Atendimento reaberto para Confirmado.');
    }
  };

  const handleCompleteAppointment = (
    appointmentId: string,
    payment: PaymentMethod,
    bankAccountId: string
  ) => {
    const appt = state.appointments.find((a) => a.id === appointmentId);
    const acc = state.bankAccounts.find((b) => b.id === bankAccountId);
    if (!appt || !acc || appt.status === 'Concluído') return;

    updateState((prev) => {
      const targetAppt = prev.appointments.find((a) => a.id === appointmentId);
      if (!targetAppt || targetAppt.status === 'Concluído') return prev;
      return {
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === appointmentId
            ? {
                ...a,
                status: 'Concluído',
                payment,
                bankAccountId: acc.id,
                bankAccountName: acc.name,
              }
            : a
        ),
        bankAccounts: prev.bankAccounts.map((b) =>
          b.id === acc.id
            ? { ...b, balance: roundCurrency(Number(b.balance) + Number(targetAppt.price)) }
            : b
        ),
      };
    });

    showToast(
      `Atendimento concluído! ${formatBRL(appt.price)} (${payment}) creditado em ${acc.name}.`
    );
  };

  const handleAddManualBooking = (data: {
    clientName: string;
    clientPhone: string;
    service: ServiceItem;
    barber: BarberItem;
    date: string;
    time: string;
    payment: PaymentMethod;
  }) => {
    const cleanTargetPhone = data.clientPhone.replace(/\D/g, '');
    updateState((prev) => {
      const idx = prev.clients.findIndex(
        (c) => c.phone.replace(/\D/g, '') === cleanTargetPhone
      );
      const clientId = idx >= 0 ? prev.clients[idx].id : 'c' + Date.now();
      const nextClients =
        idx >= 0
          ? prev.clients.map((c, i) =>
              i === idx ? { ...c, visits: c.visits + 1, lastVisit: data.date } : c
            )
          : [
              ...prev.clients,
              {
                id: clientId,
                name: data.clientName,
                phone: data.clientPhone,
                visits: 1,
                lastVisit: data.date,
              },
            ];

      const newAppt: AppointmentItem = {
        id: 'a' + Date.now(),
        clientId,
        clientName: data.clientName,
        clientPhone: data.clientPhone,
        serviceId: data.service.id,
        serviceName: data.service.name,
        price: data.service.price,
        barberId: data.barber.id,
        barberName: data.barber.name,
        date: data.date,
        time: data.time,
        status: 'Confirmado',
        payment: data.payment,
      };

      return {
        ...prev,
        clients: nextClients,
        appointments: [...prev.appointments, newAppt],
      };
    });
    showToast('Encaixe agendado!');
  };

  const handleSaveService = (service: ServiceItem, isEdit: boolean) => {
    updateState((prev) => ({
      ...prev,
      services: isEdit
        ? prev.services.map((s) => (s.id === service.id ? service : s))
        : [...prev.services, service],
    }));
    showToast('Serviço salvo!');
  };

  const handleDeleteService = (id: string) => {
    updateState((prev) => ({
      ...prev,
      services: prev.services.filter((s) => s.id !== id),
    }));
    showToast('Serviço removido.');
  };

  const handleToggleBarberActive = (id: string) => {
    updateState((prev) => ({
      ...prev,
      barbers: prev.barbers.map((b) => (b.id === id ? { ...b, active: !b.active } : b)),
    }));
  };

  const handleSaveBarber = (data: {
    id?: string;
    name: string;
    role: string;
    commission: number;
  }) => {
    updateState((prev) => ({
      ...prev,
      barbers: data.id
        ? prev.barbers.map((b) =>
            b.id === data.id
              ? { ...b, name: data.name, role: data.role, commission: data.commission }
              : b
          )
        : [
            ...prev.barbers,
            {
              id: 'b' + Date.now(),
              name: data.name,
              role: data.role,
              commission: data.commission,
              active: true,
            },
          ],
    }));
    showToast('Profissional salvo com sucesso!');
  };

  const handleConfirmDeleteBarber = (barberId: string, reassignAction: string) => {
    updateState((prev) => {
      const targetBarber =
        reassignAction && reassignAction !== 'cancel'
          ? prev.barbers.find((b) => b.id === reassignAction)
          : null;

      const nextAppointments = prev.appointments.map((a) => {
        if (a.barberId !== barberId) return a;
        if (a.status === 'Confirmado' || a.status === 'Em Atendimento') {
          if (targetBarber) {
            return { ...a, barberId: targetBarber.id, barberName: targetBarber.name };
          }
          return { ...a, status: 'Cancelado' as AppointmentStatus };
        }
        return { ...a, barberName: 'Profissional Removido' };
      });

      return {
        ...prev,
        barbers: prev.barbers.filter((b) => b.id !== barberId),
        appointments: nextAppointments,
      };
    });
    showToast('Barbeiro removido da equipe.');
  };

  const handleConfirmDeleteClient = (
    clientId: string,
    mode: 'keep_finance' | 'purge_all'
  ) => {
    updateState((prev) => {
      let nextBankAccounts = prev.bankAccounts;
      if (mode === 'purge_all') {
        const revertByAccount: Record<string, number> = {};
        prev.appointments.forEach((a) => {
          if (a.clientId === clientId && a.status === 'Concluído' && a.bankAccountId) {
            revertByAccount[a.bankAccountId] =
              (revertByAccount[a.bankAccountId] || 0) + Number(a.price);
          }
        });
        if (Object.keys(revertByAccount).length > 0) {
          nextBankAccounts = prev.bankAccounts.map((b) =>
            revertByAccount[b.id]
              ? { ...b, balance: roundCurrency(Number(b.balance) - revertByAccount[b.id]) }
              : b
          );
        }
      }

      const nextAppointments =
        mode === 'purge_all'
          ? prev.appointments.filter((a) => a.clientId !== clientId)
          : prev.appointments.map((a) => {
              if (a.clientId !== clientId) return a;
              return {
                ...a,
                status:
                  a.status === 'Confirmado' || a.status === 'Em Atendimento'
                    ? ('Cancelado' as AppointmentStatus)
                    : a.status,
                clientName: 'Cliente Removido',
              };
            });

      return {
        ...prev,
        clients: prev.clients.filter((c) => c.id !== clientId),
        appointments: nextAppointments,
        bankAccounts: nextBankAccounts,
      };
    });
    showToast('Cliente excluído com sucesso.');
  };

  const handleSaveBankAccount = (account: BankAccountItem, isEdit: boolean) => {
    updateState((prev) => ({
      ...prev,
      bankAccounts: isEdit
        ? prev.bankAccounts.map((b) => (b.id === account.id ? account : b))
        : [...prev.bankAccounts, account],
      appointments: isEdit
        ? prev.appointments.map((a) =>
            a.bankAccountId === account.id ? { ...a, bankAccountName: account.name } : a
          )
        : prev.appointments,
      expenses: isEdit
        ? prev.expenses.map((e) =>
            e.bankAccountId === account.id ? { ...e, bankAccountName: account.name } : e
          )
        : prev.expenses,
      financialEntries: isEdit
        ? prev.financialEntries.map((f) =>
            f.bankAccountId === account.id ? { ...f, bankAccountName: account.name } : f
          )
        : prev.financialEntries,
    }));
    showToast(isEdit ? 'Conta bancária atualizada!' : 'Conta bancária cadastrada!');
  };

  const handleDeleteBankAccount = (id: string) => {
    updateState((prev) => ({
      ...prev,
      bankAccounts: prev.bankAccounts.filter((b) => b.id !== id),
    }));
    showToast('Conta bancária removida.');
  };

  const handleSaveExpense = (data: {
    expenses: ExpenseItem[];
    isEdit: boolean;
    deductAccountId?: string;
  }) => {
    const firstExpense = data.expenses[0];
    if (!firstExpense) return;

    updateState((prev) => {
      const accountDeltas: Record<string, number> = {};

      if (data.isEdit) {
        const existing = prev.expenses.find((e) => e.id === firstExpense.id);
        if (existing && existing.status === 'Pago' && existing.bankAccountId) {
          accountDeltas[existing.bankAccountId] =
            (accountDeltas[existing.bankAccountId] || 0) + Number(existing.amount);
        }
        if (firstExpense.status === 'Pago' && firstExpense.bankAccountId) {
          accountDeltas[firstExpense.bankAccountId] =
            (accountDeltas[firstExpense.bankAccountId] || 0) - Number(firstExpense.amount);
        }
      } else if (data.deductAccountId) {
        accountDeltas[data.deductAccountId] =
          (accountDeltas[data.deductAccountId] || 0) - Number(firstExpense.amount);
      }

      const hasBalanceChanges = Object.values(accountDeltas).some((d) => Math.abs(d) > 0.0001);

      return {
        ...prev,
        expenses: data.isEdit
          ? prev.expenses.map((e) => (e.id === firstExpense.id ? firstExpense : e))
          : [...prev.expenses, ...data.expenses],
        bankAccounts: hasBalanceChanges
          ? prev.bankAccounts.map((b) =>
              accountDeltas[b.id]
                ? { ...b, balance: roundCurrency(Number(b.balance) + accountDeltas[b.id]) }
                : b
            )
          : prev.bankAccounts,
      };
    });
    showToast(
      data.isEdit
        ? 'Despesa atualizada!'
        : data.deductAccountId
          ? 'Despesa paga e debitada da conta!'
          : data.expenses.length > 1
            ? `${data.expenses.length} parcelas de contas a pagar geradas!`
            : 'Conta a pagar gerada!'
    );
  };

  const handlePayExpense = (expenseId: string, bankAccountId: string, paidDate: string) => {
    const exp = state.expenses.find((e) => e.id === expenseId);
    const acc = state.bankAccounts.find((b) => b.id === bankAccountId);
    if (!exp || !acc || exp.status === 'Pago') return;

    updateState((prev) => {
      const targetExp = prev.expenses.find((e) => e.id === expenseId);
      if (!targetExp || targetExp.status === 'Pago') return prev;
      return {
        ...prev,
        expenses: prev.expenses.map((e) =>
          e.id === expenseId
            ? {
                ...e,
                status: 'Pago',
                paidDate,
                bankAccountId: acc.id,
                bankAccountName: acc.name,
              }
            : e
        ),
        bankAccounts: prev.bankAccounts.map((b) =>
          b.id === acc.id
            ? { ...b, balance: roundCurrency(Number(b.balance) - Number(targetExp.amount)) }
            : b
        ),
      };
    });

    showToast(`Baixa confirmada! ${formatBRL(exp.amount)} debitado de ${acc.name}.`);
  };

  const handleRevertExpense = (expenseId: string) => {
    const exp = state.expenses.find((e) => e.id === expenseId);
    if (!exp || exp.status !== 'Pago') return;
    const acc = exp.bankAccountId
      ? state.bankAccounts.find((b) => b.id === exp.bankAccountId)
      : undefined;

    updateState((prev) => {
      const targetExp = prev.expenses.find((e) => e.id === expenseId);
      if (!targetExp || targetExp.status !== 'Pago') return prev;
      return {
        ...prev,
        expenses: prev.expenses.map((e) =>
          e.id === expenseId
            ? {
                ...e,
                status: 'Pendente',
                paidDate: undefined,
                bankAccountId: undefined,
                bankAccountName: undefined,
              }
            : e
        ),
        bankAccounts: targetExp.bankAccountId
          ? prev.bankAccounts.map((b) =>
              b.id === targetExp.bankAccountId
                ? { ...b, balance: roundCurrency(Number(b.balance) + Number(targetExp.amount)) }
                : b
            )
          : prev.bankAccounts,
      };
    });

    if (acc) {
      showToast(
        `Baixa estornada! ${formatBRL(exp.amount)} devolvido para ${acc.name} e a conta voltou para Pendente.`
      );
    } else {
      showToast('Baixa estornada! A conta voltou para Pendente.');
    }
  };

  const handleDeleteExpense = (id: string) => {
    const exp = state.expenses.find((e) => e.id === id);
    const acc = exp?.bankAccountId
      ? state.bankAccounts.find((b) => b.id === exp.bankAccountId)
      : undefined;

    updateState((prev) => {
      const target = prev.expenses.find((e) => e.id === id);
      const shouldRefund = Boolean(target && target.status === 'Pago' && target.bankAccountId);

      return {
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
        bankAccounts:
          shouldRefund && target?.bankAccountId
            ? prev.bankAccounts.map((b) =>
                b.id === target.bankAccountId
                  ? { ...b, balance: roundCurrency(Number(b.balance) + Number(target.amount)) }
                  : b
              )
            : prev.bankAccounts,
      };
    });

    if (exp && exp.status === 'Pago' && acc) {
      showToast(`Despesa removida! ${formatBRL(exp.amount)} estornado para ${acc.name}.`);
    } else {
      showToast('Despesa removida.');
    }
  };

  const handleSaveFinancialEntry = (entry: FinancialEntryItem, isEdit: boolean) => {
    updateState((prev) => {
      const accountDeltas: Record<string, number> = {};

      if (isEdit) {
        const existing = prev.financialEntries.find((f) => f.id === entry.id);
        if (existing && existing.bankAccountId) {
          const revertDelta =
            existing.type === 'Entrada' ? -Number(existing.amount) : Number(existing.amount);
          accountDeltas[existing.bankAccountId] =
            (accountDeltas[existing.bankAccountId] || 0) + revertDelta;
        }
      }

      if (entry.bankAccountId) {
        const applyDelta = entry.type === 'Entrada' ? Number(entry.amount) : -Number(entry.amount);
        accountDeltas[entry.bankAccountId] =
          (accountDeltas[entry.bankAccountId] || 0) + applyDelta;
      }

      const hasBalanceChanges = Object.values(accountDeltas).some((d) => Math.abs(d) > 0.0001);

      return {
        ...prev,
        financialEntries: isEdit
          ? prev.financialEntries.map((f) => (f.id === entry.id ? entry : f))
          : [...prev.financialEntries, entry],
        bankAccounts: hasBalanceChanges
          ? prev.bankAccounts.map((b) =>
              accountDeltas[b.id]
                ? { ...b, balance: roundCurrency(Number(b.balance) + accountDeltas[b.id]) }
                : b
            )
          : prev.bankAccounts,
      };
    });

    const actionText = entry.type === 'Entrada' ? 'creditado em' : 'debitado de';
    showToast(
      isEdit
        ? `Lançamento atualizado e saldo de ${entry.bankAccountName} ajustado!`
        : `Lançamento registrado! ${formatBRL(entry.amount)} ${actionText} ${entry.bankAccountName}.`
    );
  };

  const handleDeleteFinancialEntry = (id: string) => {
    const entry = state.financialEntries.find((f) => f.id === id);
    const acc = entry?.bankAccountId
      ? state.bankAccounts.find((b) => b.id === entry.bankAccountId)
      : undefined;

    updateState((prev) => {
      const target = prev.financialEntries.find((f) => f.id === id);
      const revertDelta = target
        ? target.type === 'Entrada'
          ? -Number(target.amount)
          : Number(target.amount)
        : 0;

      return {
        ...prev,
        financialEntries: prev.financialEntries.filter((f) => f.id !== id),
        bankAccounts:
          target?.bankAccountId && revertDelta !== 0
            ? prev.bankAccounts.map((b) =>
                b.id === target.bankAccountId
                  ? { ...b, balance: roundCurrency(Number(b.balance) + revertDelta) }
                  : b
              )
            : prev.bankAccounts,
      };
    });

    if (entry && acc) {
      showToast(
        `Lançamento excluído! Saldo de ${acc.name} estornado em ${formatBRL(entry.amount)}.`
      );
    } else {
      showToast('Lançamento excluído.');
    }
  };

  const handleAddCategory = (name: string, kind: CategoryKind): boolean => {
    const trimmed = name.trim();
    if (!trimmed) {
      showToast('Informe o nome da categoria.', 'error');
      return false;
    }
    const list = kind === 'Receita' ? state.incomeCategories : state.expenseCategories;
    const exists = list.some((c) => c.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      showToast(`Essa categoria de ${kind.toLowerCase()} já está cadastrada.`, 'error');
      return false;
    }
    updateState((prev) => ({
      ...prev,
      incomeCategories:
        kind === 'Receita' ? [...prev.incomeCategories, trimmed] : prev.incomeCategories,
      expenseCategories:
        kind === 'Despesa' ? [...prev.expenseCategories, trimmed] : prev.expenseCategories,
    }));
    showToast(`Categoria de ${kind.toLowerCase()} incluída com sucesso!`);
    return true;
  };

  const handleEditCategory = (oldName: string, newName: string, kind: CategoryKind): boolean => {
    const trimmed = newName.trim();
    if (!trimmed) {
      showToast('Informe o nome da categoria.', 'error');
      return false;
    }
    const list = kind === 'Receita' ? state.incomeCategories : state.expenseCategories;
    const duplicate = list.some(
      (c) => c !== oldName && c.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      showToast(`Já existe outra categoria de ${kind.toLowerCase()} com esse nome.`, 'error');
      return false;
    }
    updateState((prev) => ({
      ...prev,
      incomeCategories:
        kind === 'Receita'
          ? prev.incomeCategories.map((c) => (c === oldName ? trimmed : c))
          : prev.incomeCategories,
      expenseCategories:
        kind === 'Despesa'
          ? prev.expenseCategories.map((c) => (c === oldName ? trimmed : c))
          : prev.expenseCategories,
      expenses:
        kind === 'Despesa'
          ? prev.expenses.map((e) => (e.category === oldName ? { ...e, category: trimmed } : e))
          : prev.expenses,
      financialEntries: prev.financialEntries.map((f) => {
        const matchesKind =
          (kind === 'Receita' && f.type === 'Entrada') ||
          (kind === 'Despesa' && f.type === 'Saída');
        return matchesKind && f.category === oldName ? { ...f, category: trimmed } : f;
      }),
    }));
    showToast('Categoria alterada com sucesso!');
    return true;
  };

  const handleDeleteCategory = (name: string, kind: CategoryKind) => {
    const list = kind === 'Receita' ? state.incomeCategories : state.expenseCategories;
    if (list.length <= 1) {
      showToast(
        `É necessário manter pelo menos uma categoria de ${kind.toLowerCase()} cadastrada.`,
        'error'
      );
      return;
    }
    updateState((prev) => ({
      ...prev,
      incomeCategories:
        kind === 'Receita'
          ? prev.incomeCategories.filter((c) => c !== name)
          : prev.incomeCategories,
      expenseCategories:
        kind === 'Despesa'
          ? prev.expenseCategories.filter((c) => c !== name)
          : prev.expenseCategories,
    }));
    showToast('Categoria excluída.');
  };

  const handleSaveSettings = (settings: ShopSettings) => {
    updateState((prev) => ({ ...prev, settings }));
    showToast('Configurações da barbearia salvas!');
  };

  return (
    <>
      <ToastContainer toasts={toasts} />

      {viewMode === 'client' ? (
        <ClientPortal
          state={state}
          onRequestBarberArea={handleRequestBarberArea}
          onConfirmBooking={handleClientBooking}
        />
      ) : (
        <AdminPanel
          state={state}
          onSwitchToClientView={() => setViewMode('client')}
          onLogout={handleLogout}
          onUpdateApptStatus={handleUpdateApptStatus}
          onCompleteAppointment={handleCompleteAppointment}
          onRevertAppointment={handleRevertAppointment}
          onAddManualBooking={handleAddManualBooking}
          onSaveService={handleSaveService}
          onDeleteService={handleDeleteService}
          onToggleBarberActive={handleToggleBarberActive}
          onSaveBarber={handleSaveBarber}
          onConfirmDeleteBarber={handleConfirmDeleteBarber}
          onConfirmDeleteClient={handleConfirmDeleteClient}
          onSaveBankAccount={handleSaveBankAccount}
          onDeleteBankAccount={handleDeleteBankAccount}
          onSaveExpense={handleSaveExpense}
          onPayExpense={handlePayExpense}
          onRevertExpense={handleRevertExpense}
          onDeleteExpense={handleDeleteExpense}
          onSaveFinancialEntry={handleSaveFinancialEntry}
          onDeleteFinancialEntry={handleDeleteFinancialEntry}
          onAddCategory={handleAddCategory}
          onEditCategory={handleEditCategory}
          onDeleteCategory={handleDeleteCategory}
          onSaveSettings={handleSaveSettings}
          onShowToast={showToast}
        />
      )}

      <LoginModal
        isOpen={loginModalOpen}
        adminUser={state.settings.adminUser}
        adminPass={state.settings.adminPass}
        onClose={() => setLoginModalOpen(false)}
        onLoginSuccess={handleLoginSuccess}
      />
    </>
  );
}
