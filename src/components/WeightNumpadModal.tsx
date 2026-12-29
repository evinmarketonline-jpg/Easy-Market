import { useState } from 'react';
import { Delete, Scale, X } from 'lucide-react';
import type { Product, StoreSettings } from '../types';
import { formatPrimary, formatSecondary } from '../utils/format';

interface WeightNumpadModalProps {
  product: Product;
  settings: StoreSettings;
  initialQty?: number;
  onConfirm: (qty: number) => void;
  onClose: () => void;
}

const KG_PRESETS = [0.25, 0.5, 0.75, 1, 1.5, 2];
const G_PRESETS = [100, 250, 500, 750, 1000];

export function WeightNumpadModal({
  product,
  settings,
  initialQty,
  onConfirm,
  onClose,
}: WeightNumpadModalProps) {
  const [inputMode, setInputMode] = useState<'kg' | 'g'>(product.unit === 'g' ? 'g' : 'kg');
  const [raw, setRaw] = useState(() => {
    if (initialQty && initialQty > 0) return String(initialQty);
    return inputMode === 'g' ? '250' : '0.500';
  });

  const numericValue = parseFloat(raw.replace(',', '.')) || 0;

  // Quantity stored in the product's native unit
  const convertedQty =
    product.unit === 'kg'
      ? inputMode === 'g'
        ? numericValue / 1000
        : numericValue
      : inputMode === 'kg'
        ? numericValue * 1000
        : numericValue;

  const estimatedTotal =
    product.unit === 'g'
      ? (convertedQty / 1000) * product.price
      : convertedQty * product.price;

  const append = (char: string) => {
    setRaw((prev) => {
      if (char === '.' && prev.includes('.')) return prev;
      if (prev === '0' && char !== '.') return char;
      if (prev.length >= 8) return prev;
      return prev + char;
    });
  };

  const backspace = () => {
    setRaw((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
  };

  const handleModeSwitch = (mode: 'kg' | 'g') => {
    if (mode === inputMode) return;
    const val = parseFloat(raw.replace(',', '.')) || 0;
    if (mode === 'g') {
      setRaw(String(Math.round(val * 1000)));
    } else {
      setRaw((val / 1000).toFixed(3).replace(/\.?0+$/, '') || '0');
    }
    setInputMode(mode);
  };

  const handleSubmit = () => {
    if (convertedQty <= 0) return;
    onConfirm(Math.round(convertedQty * 1000) / 1000);
  };

  const presets = inputMode === 'kg' ? KG_PRESETS : G_PRESETS;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="animate-modal-in w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-slate-900 sm:rounded-2xl border border-emerald-200/90 dark:border-slate-800">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Scale className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                {product.name}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {formatPrimary(product.price, settings)} / kg · Stock: {product.stock} {product.unit}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-50 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Unit switcher */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-emerald-50/70 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => handleModeSwitch('kg')}
            className={`min-h-[44px] rounded-lg text-sm font-semibold transition ${
              inputMode === 'kg'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Kilogramos (kg)
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('g')}
            className={`min-h-[44px] rounded-lg text-sm font-semibold transition ${
              inputMode === 'g'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Gramos (g)
          </button>
        </div>

        {/* Readout */}
        <div className="mt-4 flex items-end justify-between rounded-xl border border-emerald-200/90 bg-orange-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-950">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Peso ingresado</p>
            <p className="mt-0.5 font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
              {raw} <span className="text-lg font-medium text-slate-500">{inputMode}</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Importe</p>
            <p className="font-mono text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatPrimary(estimatedTotal, settings)}
            </p>
            {settings.showSecondaryCurrency && (
              <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {formatSecondary(estimatedTotal, settings)}
              </p>
            )}
          </div>
        </div>

        {/* Quick presets */}
        <div className="mt-3 flex gap-1.5 overflow-x-auto hide-scrollbar pb-1">
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setRaw(String(p))}
              className="min-h-[40px] shrink-0 rounded-lg border border-emerald-200/90 bg-white px-3 text-xs font-semibold font-mono tabular-nums text-slate-700 transition hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500"
            >
              {p} {inputMode}
            </button>
          ))}
        </div>

        {/* Numpad */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => append(key)}
              className="min-h-[52px] rounded-xl bg-emerald-50/70 font-mono text-xl font-semibold text-slate-900 transition hover:bg-emerald-100/80 active:scale-[0.97] dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
            >
              {key}
            </button>
          ))}
          <button
            type="button"
            onClick={backspace}
            aria-label="Borrar dígito"
            className="flex min-h-[52px] items-center justify-center rounded-xl bg-emerald-50/70 text-slate-700 transition hover:bg-emerald-100/80 active:scale-[0.97] dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl border border-emerald-200/90 bg-white text-sm font-semibold text-slate-700 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={convertedQty <= 0}
            className="min-h-[48px] rounded-xl bg-emerald-600 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-40"
          >
            Agregar peso
          </button>
        </div>
      </div>
    </div>
  );
}
