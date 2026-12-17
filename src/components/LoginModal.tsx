import React, { useEffect, useState } from 'react';

interface LoginModalProps {
  isOpen: boolean;
  adminUser?: string;
  adminPass?: string;
  onClose: () => void;
  onLoginSuccess?: (remember: boolean) => void;
  onProfileLogin?: (params: {
    role: 'proprietario';
    username: string;
    password: string;
    remember: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onGoogleLogin: () => Promise<{ ok: boolean; error?: string }>;
}

export function LoginModal({ isOpen, onClose, onGoogleLogin }: LoginModalProps) {
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setGoogleError(null);
      setGoogleLoading(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleGoogleClick = async () => {
    setGoogleError(null);
    setGoogleLoading(true);
    try {
      const res = await onGoogleLogin();
      if (!res.ok) {
        setGoogleError(res.error || 'Não foi possível entrar com sua conta Google.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div
      id="login-modal"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-amber-500/30 fade-in space-y-5 max-h-[94vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl gold-gradient text-black flex items-center justify-center font-bold">
              <i className="fa-solid fa-crown" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-white">Área do Barbeiro</h3>
              <p className="text-xs text-gray-400">Acesso exclusivo do proprietário</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar login"
            className="text-gray-400 hover:text-white p-1.5 cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={googleLoading}
            onClick={handleGoogleClick}
            className="w-full py-3.5 px-4 rounded-xl gold-gradient text-black font-bold text-sm hover:brightness-110 transition flex items-center justify-center gap-2.5 shadow-lg shadow-amber-500/15 cursor-pointer disabled:opacity-60"
          >
            <i className={googleLoading ? 'fa-solid fa-spinner fa-spin' : 'fa-brands fa-google'} />
            <span>
              {googleLoading ? 'Conectando...' : 'Entrar com Google (Nuvem)'}
            </span>
          </button>
          {googleError && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg p-2.5">
              {googleError}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

