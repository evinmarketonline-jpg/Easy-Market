import { useState } from 'react';
import {
  ArrowLeftRight,
  Delete,
  Info,
  KeyRound,
  Lock,
  Moon,
  ShieldCheck,
  Store,
  Sun,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import type { StoreSettings, UserProfile } from '../types';
import { AboutSystemContent } from './AboutSystemView';
import { ExchangeRateModal } from './ExchangeRateModal';

interface LoginScreenProps {
  users: UserProfile[];
  settings: StoreSettings;
  onLogin: (user: UserProfile) => void;
  onUpdateUser: (updated: UserProfile) => void;
  onUpdateRate: (rate: number) => void;
  onToggleDarkMode: () => void;
}

export function LoginScreen({
  users,
  settings,
  onLogin,
  onUpdateUser,
  onUpdateRate,
  onToggleDarkMode,
}: LoginScreenProps) {
  const [selected, setSelected] = useState<UserProfile | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState('');
  const [setupName, setSetupName] = useState('');
  const [setupPin, setSetupPin] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [rateOpen, setRateOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const adminUser = users.find((u) => u.role === 'admin') ?? users[0];
  const standardUsers = users
    .filter((u) => u.role === 'user')
    .sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));

  const openProfile = (user: UserProfile) => {
    setSelected(user);
    setPinInput('');
    setError('');
    setSetupName(user.configured ? user.name : '');
    setSetupPin('');
    setSetupConfirm('');
  };

  const handlePinSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selected) return;
    if (pinInput !== selected.pin) {
      setError('Clave incorrecta. Intenta de nuevo.');
      setPinInput('');
      return;
    }
    onLogin(selected);
  };

  const handleFirstTimeSetup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const cleanName = setupName.trim();
    const cleanPin = setupPin.trim();
    if (cleanName.length < 2) {
      setError('Ingresa un nombre válido (mínimo 2 caracteres).');
      return;
    }
    if (cleanPin.length < 3) {
      setError('La clave debe tener al menos 3 caracteres o dígitos.');
      return;
    }
    if (cleanPin !== setupConfirm.trim()) {
      setError('Las claves no coinciden.');
      return;
    }
    const updated: UserProfile = {
      ...selected,
      name: cleanName,
      pin: cleanPin,
      configured: true,
    };
    onUpdateUser(updated);
    onLogin(updated);
  };

  const appendDigit = (digit: string) => {
    setError('');
    setPinInput((prev) => (prev.length >= 12 ? prev : prev + digit));
  };

  const backspaceDigit = () => {
    setError('');
    setPinInput((prev) => prev.slice(0, -1));
  };

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-orange-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-emerald-200/90 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 lg:px-8">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Store className="h-5 w-5" />
          </div>
          <span className="truncate text-base font-extrabold tracking-tight text-slate-900 dark:text-white lg:text-lg">
            Easy Market POS
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-200/90 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Info className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span className="hidden sm:inline">Acerca del Sistema</span>
          </button>
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={settings.darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-emerald-50 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {settings.darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-6 lg:py-10">
        {/* Top Hero + Quick Dollar Rate Control */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl text-balance">
              {settings.storeName}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Selecciona tu perfil para ingresar al punto de venta
            </p>
          </div>

          {/* Exchange Rate Card on Start Page */}
          <button
            type="button"
            onClick={() => setRateOpen(true)}
            className="inline-flex min-h-[60px] items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-left shadow-xs transition hover:border-emerald-500 dark:border-emerald-900/70 dark:bg-slate-900"
          >
            <div>
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                Precio del dólar / Tasa del día
              </p>
              <p className="font-mono text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                1 {settings.primaryCurrency} = {settings.exchangeRate.toFixed(2)}{' '}
                {settings.secondaryCurrency}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <ArrowLeftRight className="h-4 w-4" />
            </span>
          </button>
        </div>

        {/* Admin Profile Card */}
        <div className="mt-6 flex flex-col items-center">
          <p className="mb-2.5 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
            Acceso administrativo
          </p>
          <button
            type="button"
            onClick={() => openProfile(adminUser)}
            className="mx-auto flex min-h-[76px] w-full max-w-md items-center justify-between gap-4 rounded-2xl border border-emerald-200/90 bg-white px-5 py-4 text-left shadow-xs transition hover:border-emerald-500 hover:shadow-md active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500 sm:w-auto sm:min-w-[360px]"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  {adminUser.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Control total · Empresa, logo y reinicio de datos
                </p>
              </div>
            </div>
            <KeyRound className="h-5 w-5 shrink-0 text-slate-400" />
          </button>
        </div>

        {/* 12 User Profiles Grid */}
        <div className="mt-7">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Perfiles de usuarios (12 cupos disponibles)
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Los datos de la empresa y logo están restringidos
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
            {standardUsers.map((user) => (
              <button
                key={user.id}
                type="button"
                onClick={() => openProfile(user)}
                className="flex min-h-[72px] flex-col items-start justify-between rounded-2xl border border-emerald-200/90 bg-white p-3.5 text-left transition hover:border-indigo-500 hover:shadow-xs active:scale-[0.98] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      user.configured
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'bg-emerald-50/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {user.configured ? <User className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-slate-400">
                    #{user.slot}
                  </span>
                </div>
                <div className="mt-2.5 w-full min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {user.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {user.configured ? 'Ingresar con clave' : 'Configurar nombre y clave'}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </main>

      {/* Footer note */}
      <footer className="border-t border-emerald-200/80 px-4 py-3 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        Easy Market POS · Creado por <span className="font-semibold text-slate-700 dark:text-slate-200">Felix Lucena</span> ·{' '}
        <a href="tel:+584144803062" className="font-mono hover:text-emerald-600">
          +58 414-4803062
        </a>
      </footer>

      {/* Auth Modal (PIN login or First-Time User Setup) */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="animate-modal-in w-full max-w-sm rounded-t-3xl border border-emerald-200/90 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white ${
                    selected.role === 'admin' ? 'bg-emerald-600' : 'bg-indigo-600'
                  }`}
                >
                  {selected.role === 'admin' ? (
                    <ShieldCheck className="h-5 w-5" />
                  ) : (
                    <User className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-base font-bold text-slate-900 dark:text-white">
                    {selected.configured ? selected.name : `Configurar perfil #${selected.slot}`}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selected.configured
                      ? 'Ingresa tu clave de acceso'
                      : 'Elige tu nombre y clave personal'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Cerrar"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-50 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selected.configured ? (
              <form onSubmit={handlePinSubmit} className="mt-4 space-y-3 pb-safe">
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    autoFocus
                    value={pinInput}
                    onChange={(e) => {
                      setError('');
                      setPinInput(e.target.value);
                    }}
                    placeholder="Clave de acceso"
                    className="min-h-[50px] w-full rounded-xl border border-emerald-300/80 bg-orange-50 pl-10 pr-4 font-mono text-xl font-bold tracking-widest text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                {error && (
                  <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                    {error}
                  </p>
                )}

                {/* Tactile Numpad for fast touch PIN entry */}
                <div className="grid grid-cols-3 gap-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => appendDigit(d)}
                      className="min-h-[48px] rounded-xl bg-emerald-50/70 font-mono text-lg font-bold text-slate-900 transition hover:bg-emerald-100/80 active:scale-[0.97] dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
                    >
                      {d}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPinInput('')}
                    className="min-h-[48px] rounded-xl bg-emerald-50/70 text-xs font-bold text-slate-600 hover:bg-emerald-100/80 dark:bg-slate-800 dark:text-slate-300"
                  >
                    Limpiar
                  </button>
                  <button
                    type="button"
                    onClick={() => appendDigit('0')}
                    className="min-h-[48px] rounded-xl bg-emerald-50/70 font-mono text-lg font-bold text-slate-900 transition hover:bg-emerald-100/80 active:scale-[0.97] dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={backspaceDigit}
                    aria-label="Borrar dígito"
                    className="flex min-h-[48px] items-center justify-center rounded-xl bg-emerald-50/70 text-slate-700 hover:bg-emerald-100/80 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Delete className="h-5 w-5" />
                  </button>
                </div>

                <button
                  type="submit"
                  className="min-h-[50px] w-full rounded-xl bg-emerald-600 text-sm font-bold text-white transition hover:bg-emerald-700"
                >
                  Ingresar
                </button>
              </form>
            ) : (
              <form onSubmit={handleFirstTimeSetup} className="mt-4 space-y-3 pb-safe">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Nombre del usuario
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={setupName}
                    onChange={(e) => {
                      setError('');
                      setSetupName(e.target.value);
                    }}
                    placeholder="Ej. María Pérez"
                    className="min-h-[46px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Clave de acceso personal
                  </label>
                  <input
                    type="password"
                    required
                    value={setupPin}
                    onChange={(e) => {
                      setError('');
                      setSetupPin(e.target.value);
                    }}
                    placeholder="Mínimo 3 caracteres o dígitos"
                    className="min-h-[46px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Confirmar clave
                  </label>
                  <input
                    type="password"
                    required
                    value={setupConfirm}
                    onChange={(e) => {
                      setError('');
                      setSetupConfirm(e.target.value);
                    }}
                    placeholder="Repite la clave"
                    className="min-h-[46px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                {error && (
                  <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="min-h-[48px] w-full rounded-xl bg-indigo-600 text-sm font-bold text-white transition hover:bg-indigo-700"
                >
                  Guardar y entrar
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {rateOpen && (
        <ExchangeRateModal
          settings={settings}
          onSave={onUpdateRate}
          onClose={() => setRateOpen(false)}
        />
      )}

      {aboutOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="animate-modal-in max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-emerald-200/90 bg-orange-50 p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-950 sm:rounded-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Acerca del Sistema
              </h2>
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-100/80 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <AboutSystemContent compact />
          </div>
        </div>
      )}
    </div>
  );
}
