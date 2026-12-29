import { LogOut, Power, X } from 'lucide-react';

interface ExitConfirmModalProps {
  userName: string;
  onLogout: () => void;
  onExitApp: () => void;
  onClose: () => void;
}

export function ExitConfirmModal({
  userName,
  onLogout,
  onExitApp,
  onClose,
}: ExitConfirmModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="animate-modal-in w-full max-w-sm rounded-t-3xl border border-emerald-200/90 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Salir de Easy Market POS
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Sesión actual: <span className="font-semibold text-slate-700 dark:text-slate-200">{userName}</span>. Todos los datos quedan guardados.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancelar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-50 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-2.5 pb-safe">
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-200/90 bg-orange-50 px-4 text-sm font-bold text-slate-900 transition hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
          >
            <LogOut className="h-4 w-4" />
            <span>Cerrar sesión / Cambiar usuario</span>
          </button>

          <button
            type="button"
            onClick={onExitApp}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-bold text-white transition hover:bg-rose-700"
          >
            <Power className="h-4 w-4" />
            <span>Salir y cerrar la aplicación</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-xl text-xs font-semibold text-slate-500 hover:bg-emerald-50 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            Continuar trabajando
          </button>
        </div>
      </div>
    </div>
  );
}
