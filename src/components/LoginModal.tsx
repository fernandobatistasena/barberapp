import React, { useEffect, useRef, useState } from 'react';

interface LoginModalProps {
  isOpen: boolean;
  adminUser: string;
  adminPass: string;
  onClose: () => void;
  onLoginSuccess: (remember: boolean) => void;
  onProfileLogin?: (params: {
    role: 'proprietario';
    username: string;
    password: string;
    remember: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onGoogleLogin: () => Promise<{ ok: boolean; error?: string }>;
}

export function LoginModal({
  isOpen,
  adminUser,
  adminPass,
  onClose,
  onLoginSuccess,
  onProfileLogin,
  onGoogleLogin,
}: LoginModalProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [localLoading, setLocalLoading] = useState(false);
  const userInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setUsername('');
      setPassword('');
      setErrorMsg(null);
      setGoogleError(null);
      setGoogleLoading(false);
      setLocalLoading(false);
      setShowPassword(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        userInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (onProfileLogin) {
      setLocalLoading(true);
      try {
        const res = await onProfileLogin({
          role: 'proprietario',
          username: username.trim(),
          password,
          remember,
        });
        if (!res.ok) {
          setErrorMsg(res.error || 'Usuário ou senha incorretos.');
        }
      } finally {
        setLocalLoading(false);
      }
      return;
    }

    if (username.trim() === adminUser && password === adminPass) {
      setErrorMsg(null);
      onLoginSuccess(remember);
    } else {
      setErrorMsg('Usuário ou senha incorretos. Tente novamente.');
    }
  };

  const fillDefaultCredentials = () => {
    setUsername(adminUser);
    setPassword(adminPass);
    setErrorMsg(null);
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
            className="w-full py-3 px-4 rounded-xl gold-gradient text-black font-bold text-sm hover:brightness-110 transition flex items-center justify-center gap-2.5 shadow-lg shadow-amber-500/15 cursor-pointer disabled:opacity-60"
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

        <div className="border-t border-white/10 pt-4">
          <p className="text-xs font-semibold text-gray-300 mb-3">
            Ou entre com usuário e senha do proprietário
          </p>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <div>
              <label htmlFor="login-username" className="block text-xs font-semibold text-gray-400 mb-1.5">
                Usuário de Acesso *
              </label>
              <input
                ref={userInputRef}
                type="text"
                id="login-username"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Digite seu usuário (ex: admin)"
                className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-gray-400 mb-1.5">
                Senha *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="login-password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite sua senha"
                  className="w-full bg-[#0B0C0E] border border-white/15 rounded-xl px-4 py-2.5 pr-11 text-sm text-white focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Mostrar ou ocultar senha"
                  title={showPassword ? 'Ocultar senha' : 'Visualizar senha'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-amber-400 p-1 cursor-pointer"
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

            {errorMsg && (
              <p
                id="login-error-msg"
                className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg p-2.5"
              >
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={localLoading}
              className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-sm transition cursor-pointer disabled:opacity-50"
            >
              {localLoading ? 'Entrando...' : 'Entrar no Painel do Proprietário'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

