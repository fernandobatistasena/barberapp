import { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  AppointmentItem,
  AppointmentStatus,
  BarberItem,
  ClientItem,
  PaymentMethod,
  ServiceItem,
  ShopSettings,
  ToastMessage,
} from './types/barber';
import {
  AUTH_KEY,
  loadAppState,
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
      payment: 'Pix',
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
        appointments: [...prev.appointments, { ...newAppt, clientId: nextClients[idx >= 0 ? idx : nextClients.length - 1].id }],
      };
    });

    showToast('Agendamento realizado com sucesso!');
    return newAppt;
  };

  const handleUpdateApptStatus = (id: string, status: AppointmentStatus) => {
    updateState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) => (a.id === id ? { ...a, status } : a)),
    }));
    showToast(`Status atualizado para ${status}.`);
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
      };
    });
    showToast('Cliente excluído com sucesso.');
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
          onAddManualBooking={handleAddManualBooking}
          onSaveService={handleSaveService}
          onDeleteService={handleDeleteService}
          onToggleBarberActive={handleToggleBarberActive}
          onSaveBarber={handleSaveBarber}
          onConfirmDeleteBarber={handleConfirmDeleteBarber}
          onConfirmDeleteClient={handleConfirmDeleteClient}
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
