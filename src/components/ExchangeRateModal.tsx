import { useState } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import type { StoreSettings } from '../types';

interface ExchangeRateModalProps {
  settings: StoreSettings;
  onSave: (rate: number) => void;
  onClose: () => void;
}

export function ExchangeRateModal({ settings, onSave, onClose }: ExchangeRateModalProps) {
  const [raw, setRaw] = useState(String(settings.exchangeRate));

  const parsed = parseFloat(raw.replace(',', '.'));
  const valid = Number.isFinite(parsed) && parsed > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    onSave(Math.round(parsed * 10000) / 10000);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="animate-modal-in w-full max-w-sm rounded-2xl border border-emerald-200/90 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <ArrowLeftRight className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Tasa de cambio del día
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Conversión de {settings.primaryCurrency} a {settings.secondaryCurrency}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-50 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            1 {settings.primaryCurrency} equivale a ({settings.secondaryCurrency})
          </label>
          <input
            type="number"
            min="0.01"
            step="0.01"
            autoFocus
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            className="min-h-[52px] w-full rounded-xl border border-emerald-300/80 bg-orange-50 px-4 font-mono text-2xl font-bold tabular-nums text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          {valid && (
            <p className="mt-2 font-mono text-xs text-slate-500 dark:text-slate-400">
              Ejemplo: {settings.primaryCurrency} 10.00 = {settings.secondaryCurrency} {(parsed * 10).toFixed(2)}
            </p>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-xl border border-emerald-200/90 bg-white text-sm font-semibold text-slate-700 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!valid}
            className="min-h-[46px] rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
          >
            Actualizar tasa
          </button>
        </div>
      </form>
    </div>
  );
}
