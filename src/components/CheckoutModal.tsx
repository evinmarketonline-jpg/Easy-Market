import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  Landmark,
  Split,
  X,
} from 'lucide-react';
import type { PaymentBreakdown, PaymentMethod, StoreSettings } from '../types';
import {
  formatMoney,
  formatPrimary,
  formatSecondary,
  fromSecondary,
  roundMoney,
  toSecondary,
} from '../utils/format';

interface CheckoutModalProps {
  totalPrimary: number;
  settings: StoreSettings;
  onConfirm: (payment: PaymentBreakdown, customerName: string, customerDoc: string) => void;
  onClose: () => void;
}

const METHODS: { id: PaymentMethod; label: string; short: string; Icon: typeof Banknote }[] = [
  { id: 'efectivo', label: 'Efectivo', short: 'Efectivo', Icon: Banknote },
  { id: 'tarjeta', label: 'Tarjeta', short: 'Tarjeta', Icon: CreditCard },
  { id: 'transferencia', label: 'Transf. / Pago Móvil', short: 'Pago Móvil', Icon: Landmark },
  { id: 'mixto', label: 'Pago Mixto', short: 'Mixto', Icon: Split },
];

const SIMPLE_METHODS: { id: Exclude<PaymentMethod, 'mixto'>; label: string }[] = [
  { id: 'efectivo', label: 'Efectivo' },
  { id: 'tarjeta', label: 'Tarjeta' },
  { id: 'transferencia', label: 'Transf. / Pago Móvil' },
];

export function CheckoutModal({
  totalPrimary,
  settings,
  onConfirm,
  onClose,
}: CheckoutModalProps) {
  const totalSecondary = toSecondary(totalPrimary, settings.exchangeRate);

  const [method, setMethod] = useState<PaymentMethod>('efectivo');
  const [cashCurrency, setCashCurrency] = useState<'primary' | 'secondary'>('primary');
  const [receivedRaw, setReceivedRaw] = useState<string>(totalPrimary.toFixed(2));
  const [reference, setReference] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerDoc, setCustomerDoc] = useState('');

  // Split payment state
  const [splitMethod1, setSplitMethod1] = useState<Exclude<PaymentMethod, 'mixto'>>('efectivo');
  const [splitMethod2, setSplitMethod2] = useState<Exclude<PaymentMethod, 'mixto'>>('transferencia');
  const [splitRaw1, setSplitRaw1] = useState<string>(roundMoney(totalPrimary / 2).toFixed(2));

  const receivedInput = parseFloat(receivedRaw) || 0;
  const receivedPrimary = useMemo(() => {
    if (method !== 'efectivo') return totalPrimary;
    return cashCurrency === 'secondary'
      ? fromSecondary(receivedInput, settings.exchangeRate)
      : receivedInput;
  }, [method, cashCurrency, receivedInput, settings.exchangeRate, totalPrimary]);

  const changePrimary = roundMoney(Math.max(0, receivedPrimary - totalPrimary));
  const changeSecondary = toSecondary(changePrimary, settings.exchangeRate);
  const shortagePrimary = roundMoney(Math.max(0, totalPrimary - receivedPrimary));

  const splitAmount1 = roundMoney(Math.min(totalPrimary, Math.max(0, parseFloat(splitRaw1) || 0)));
  const splitAmount2 = roundMoney(Math.max(0, totalPrimary - splitAmount1));

  const canConfirm =
    method === 'efectivo'
      ? receivedPrimary + 0.009 >= totalPrimary
      : method === 'mixto'
        ? splitAmount1 > 0 && splitAmount2 > 0
        : true;

  const quickCashValues =
    cashCurrency === 'primary'
      ? [
          totalPrimary,
          Math.ceil(totalPrimary / 5) * 5,
          Math.ceil(totalPrimary / 10) * 10,
          Math.ceil(totalPrimary / 20) * 20,
          Math.ceil(totalPrimary / 50) * 50,
        ].filter((v, i, arr) => v >= totalPrimary && arr.indexOf(v) === i)
      : [
          totalSecondary,
          Math.ceil(totalSecondary / 100) * 100,
          Math.ceil(totalSecondary / 500) * 500,
          Math.ceil(totalSecondary / 1000) * 1000,
        ].filter((v, i, arr) => v >= totalSecondary && arr.indexOf(v) === i);

  const handleCurrencyToggle = (curr: 'primary' | 'secondary') => {
    setCashCurrency(curr);
    setReceivedRaw(curr === 'secondary' ? totalSecondary.toFixed(2) : totalPrimary.toFixed(2));
  };

  const handleConfirm = () => {
    if (!canConfirm) return;
    const breakdown: PaymentBreakdown = {
      method,
      amountPrimary: totalPrimary,
      receivedPrimary: method === 'efectivo' ? receivedPrimary : totalPrimary,
      receivedCurrency: method === 'efectivo' ? cashCurrency : 'primary',
      receivedInput: method === 'efectivo' ? receivedInput : totalPrimary,
      changePrimary: method === 'efectivo' ? changePrimary : 0,
      changeSecondary: method === 'efectivo' ? changeSecondary : 0,
      reference: reference.trim() || undefined,
      ...(method === 'mixto'
        ? {
            splitMethod1,
            splitAmount1,
            splitMethod2,
            splitAmount2,
          }
        : {}),
    };
    onConfirm(breakdown, customerName.trim(), customerDoc.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="animate-modal-in flex max-h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-2xl border border-emerald-200/90 dark:border-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-emerald-200/90 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Cobrar venta</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Selecciona el método de pago y verifica el vuelto
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar cobro"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-50 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Amount Due Banner */}
          <div className="flex items-center justify-between rounded-2xl bg-slate-900 px-5 py-4 text-white dark:bg-slate-950 border border-slate-800">
            <div>
              <p className="text-xs font-medium text-slate-300">Total a pagar</p>
              <p className="font-mono text-3xl font-extrabold tabular-nums tracking-tight">
                {formatPrimary(totalPrimary, settings)}
              </p>
            </div>
            {settings.showSecondaryCurrency && (
              <div className="text-right">
                <p className="text-xs font-medium text-emerald-300">
                  Equivalente ({settings.secondaryCurrency})
                </p>
                <p className="font-mono text-xl font-bold tabular-nums text-emerald-400">
                  {formatSecondary(totalPrimary, settings)}
                </p>
                <p className="font-mono text-[11px] text-slate-400">
                  Tasa {settings.exchangeRate.toFixed(2)}
                </p>
              </div>
            )}
          </div>

          {/* Payment Method Selector */}
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
              Método de pago
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {METHODS.map(({ id, label, Icon }) => {
                const active = method === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMethod(id)}
                    className={`flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-xl border p-2.5 text-center transition active:scale-[0.98] ${
                      active
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800 shadow-xs dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'border-emerald-200/90 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="text-xs font-semibold leading-tight">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cash Calculator */}
          {method === 'efectivo' && (
            <div className="space-y-3 rounded-2xl border border-emerald-200/90 bg-orange-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Monto recibido
                </label>
                {settings.showSecondaryCurrency && (
                  <div className="inline-flex rounded-lg border border-emerald-200/90 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => handleCurrencyToggle('primary')}
                      className={`min-h-[32px] rounded-md px-2.5 text-xs font-bold ${
                        cashCurrency === 'primary'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {settings.primaryCurrency}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCurrencyToggle('secondary')}
                      className={`min-h-[32px] rounded-md px-2.5 text-xs font-bold ${
                        cashCurrency === 'secondary'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {settings.secondaryCurrency}
                    </button>
                  </div>
                )}
              </div>

              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-base font-bold text-slate-400">
                  {cashCurrency === 'secondary' ? settings.secondaryCurrency : settings.primaryCurrency}
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={receivedRaw}
                  onChange={(e) => setReceivedRaw(e.target.value)}
                  className="min-h-[52px] w-full rounded-xl border border-emerald-300/80 bg-white pl-12 pr-4 font-mono text-2xl font-bold tabular-nums text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                />
              </div>

              {/* Quick cash presets */}
              <div className="flex flex-wrap gap-1.5">
                {quickCashValues.slice(0, 5).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setReceivedRaw(val.toFixed(2))}
                    className="min-h-[38px] rounded-lg border border-emerald-200/90 bg-white px-3 font-mono text-xs font-semibold tabular-nums text-slate-700 hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {formatMoney(
                      val,
                      cashCurrency === 'secondary' ? settings.secondaryCurrency : settings.primaryCurrency
                    )}
                  </button>
                ))}
              </div>

              {/* Change / Shortage readout */}
              <div
                className={`flex items-center justify-between rounded-xl px-4 py-3 ${
                  shortagePrimary > 0.009
                    ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                    : 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <ArrowLeftRight className="h-4 w-4" />
                  {shortagePrimary > 0.009 ? 'Falta por pagar' : 'Vuelto / Cambio'}
                </span>
                <div className="text-right font-mono tabular-nums">
                  <p className="text-lg font-extrabold">
                    {formatPrimary(shortagePrimary > 0.009 ? shortagePrimary : changePrimary, settings)}
                  </p>
                  {settings.showSecondaryCurrency && (
                    <p className="text-xs font-semibold opacity-80">
                      {formatSecondary(shortagePrimary > 0.009 ? shortagePrimary : changePrimary, settings)}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Reference field for card / transfer */}
          {(method === 'tarjeta' || method === 'transferencia') && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Número de referencia / últimos 4 dígitos (opcional)
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder={method === 'tarjeta' ? 'Ej. VISA-4821 o Lote #12' : 'Ej. PM-904123'}
                className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          )}

          {/* Split / Mixed payment */}
          {method === 'mixto' && (
            <div className="space-y-3 rounded-2xl border border-emerald-200/90 bg-orange-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Método 1
                  </label>
                  <select
                    value={splitMethod1}
                    onChange={(e) => setSplitMethod1(e.target.value as Exclude<PaymentMethod, 'mixto'>)}
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-white px-3 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {SIMPLE_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    max={totalPrimary}
                    step="0.01"
                    value={splitRaw1}
                    onChange={(e) => setSplitRaw1(e.target.value)}
                    className="mt-2 min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-white px-3 font-mono text-base font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  {settings.showSecondaryCurrency && (
                    <p className="mt-1 font-mono text-[11px] text-slate-500">
                      {formatSecondary(splitAmount1, settings)}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Método 2 (restante)
                  </label>
                  <select
                    value={splitMethod2}
                    onChange={(e) => setSplitMethod2(e.target.value as Exclude<PaymentMethod, 'mixto'>)}
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-white px-3 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {SIMPLE_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <div className="mt-2 flex min-h-[44px] items-center rounded-xl border border-emerald-200/90 bg-emerald-50/70 px-3 font-mono text-base font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                    {formatPrimary(splitAmount2, settings)}
                  </div>
                  {settings.showSecondaryCurrency && (
                    <p className="mt-1 font-mono text-[11px] text-slate-500">
                      {formatSecondary(splitAmount2, settings)}
                    </p>
                  )}
                </div>
              </div>

              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Referencia (opcional)"
                className="min-h-[42px] w-full rounded-xl border border-emerald-200/90 bg-white px-3.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          )}

          {/* Optional customer details */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Cliente (opcional)
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Consumidor Final"
                className="min-h-[42px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                CI / RIF cliente (opcional)
              </label>
              <input
                type="text"
                value={customerDoc}
                onChange={(e) => setCustomerDoc(e.target.value)}
                placeholder="V-12345678"
                className="min-h-[42px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3 font-mono text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="grid grid-cols-3 gap-2.5 border-t border-emerald-200/90 bg-orange-50 px-5 py-4 pb-safe dark:border-slate-800 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[50px] rounded-xl border border-emerald-200/90 bg-white text-sm font-semibold text-slate-700 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className="col-span-2 inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-base font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <CheckCircle2 className="h-5 w-5" />
            <span>Confirmar cobro</span>
          </button>
        </div>
      </div>
    </div>
  );
}
