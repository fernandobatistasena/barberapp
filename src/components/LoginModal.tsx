import React, { useEffect, useRef, useState } from 'react';

interface LoginModalProps {
  isOpen: boolean;
  adminUser: string;
  adminPass: string;
  onClose: () => void;
  onLoginSuccess: (remember: boolean) => void;
  onGoogleLogin: () => Promise<{ ok: boolean; error?: string }>;
}

export function LoginModal({
  isOpen,
  adminUser,
  adminPass,
  onClose,
  onLoginSuccess,
  onGoogleLogin,
}: LoginModalProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showLocalForm, setShowLocalForm] = useState(false);
  const userInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setUsername('');
      setPassword('');
      setHasError(false);
      setGoogleError(null);
      setGoogleLoading(false);
      setShowPassword(false);
      setShowLocalForm(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && showLocalForm) {
      const timer = setTimeout(() => {
        userInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen, showLocalForm]);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim() === adminUser && password === adminPass) {
      setHasError(false);
      onLoginSuccess(remember);
    } else {
      setHasError(true);
    }
  };

  const fillDefaultCredentials = () => {
    setUsername(adminUser);
    setPassword(adminPass);
    setHasError(false);
  };

  return (
    <div
      id="login-modal"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="card-surface rounded-2xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-amber-500/30 fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl gold-gradient text-black flex items-center justify-center font-bold">
              <i className="fa-solid fa-lock" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-white">Área do Barbeiro</h3>
              <p className="text-xs text-gray-400">Acesso e sincronização na nuvem</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white p-1.5 cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>

        <div className="space-y-3">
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
          <p className="text-[11px] text-gray-400 text-center">
            Use sua conta Google autorizada para sincronizar agenda, clientes e financeiro em todos os dispositivos.
          </p>
          {googleError && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg p-2.5">
              {googleError}
            </p>
          )}
        </div>

        <div className="border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => setShowLocalForm((prev) => !prev)}
            className="w-full text-xs text-gray-400 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>{showLocalForm ? 'Ocultar acesso local' : 'Entrar com usuário e senha local'}</span>
            <i className={`fa-solid ${showLocalForm ? 'fa-chevron-up' : 'fa-chevron-down'}`} />
          </button>

          {showLocalForm && (
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">Usuário</label>
                <input
                  ref={userInputRef}
                  type="text"
                  id="login-username"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Digite seu usuário"
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">Senha</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="login-password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Digite sua senha"
                    className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-4 py-3 pr-11 text-white focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white p-1 cursor-pointer"
                  >
                    <i
                      id="login-eye-icon"
                      className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}
                    />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-gray-400 cursor-pointer">
                  <input
                    type="checkbox"
                    id="login-remember"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="accent-amber-500 rounded"
                  />
                  <span>Manter conectado</span>
                </label>
                <button
                  type="button"
                  onClick={fillDefaultCredentials}
                  className="text-amber-400 hover:underline font-medium cursor-pointer"
                >
                  Preencher acesso padrão
                </button>
              </div>

              {hasError && (
                <p
                  id="login-error-msg"
                  className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg p-2.5"
                >
                  Usuário ou senha incorretos. Tente novamente.
                </p>
              )}

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-sm transition cursor-pointer"
              >
                Entrar no Modo Local
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
