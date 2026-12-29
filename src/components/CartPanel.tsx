import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CreditCard,
  Minus,
  Percent,
  Plus,
  ShoppingBag,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type { CartItem, DiscountType, StoreSettings } from '../types';
import {
  calculateCartTotals,
  formatPrimary,
  formatQuantity,
  formatSecondary,
  getLineDiscount,
  getLineTotal,
} from '../utils/format';

interface CartPanelProps {
  items: CartItem[];
  settings: StoreSettings;
  globalDiscountValue: number;
  globalDiscountType: DiscountType;
  onChangeGlobalDiscount: (val: number, type: DiscountType) => void;
  onUpdateQty: (lineId: string, deltaOrAbs: number, isAbsolute?: boolean) => void;
  onOpenWeightEdit: (item: CartItem) => void;
  onUpdateItemDiscount: (lineId: string, value: number, type: DiscountType) => void;
  onUpdateItemNote: (lineId: string, note: string) => void;
  onRemoveItem: (lineId: string) => void;
  onClearCart: () => void;
  onCheckout: () => void;
  onCloseMobile?: () => void;
}

export function CartPanel({
  items,
  settings,
  globalDiscountValue,
  globalDiscountType,
  onChangeGlobalDiscount,
  onUpdateQty,
  onOpenWeightEdit,
  onUpdateItemDiscount,
  onUpdateItemNote,
  onRemoveItem,
  onClearCart,
  onCheckout,
  onCloseMobile,
}: CartPanelProps) {
  const [expandedLineId, setExpandedLineId] = useState<string | null>(null);
  const [showGlobalDiscount, setShowGlobalDiscount] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const totals = calculateCartTotals(items, globalDiscountValue, globalDiscountType, settings);

  return (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-emerald-200/90 px-4 py-3.5 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <ShoppingBag className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              Ticket actual
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {items.length} {items.length === 1 ? 'producto' : 'productos'} · {settings.ticket.ticketPrefix}
              {settings.nextTicketSequence}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {items.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              aria-label="Vaciar ticket"
              className="flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
            >
              <Trash2 className="h-4 w-4" />
              <span className="hidden sm:inline">Vaciar</span>
            </button>
          )}
          {confirmClear && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  onClearCart();
                  setConfirmClear(false);
                }}
                className="min-h-[36px] rounded-lg bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Sí, vaciar
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[36px] rounded-lg bg-emerald-50/70 px-2 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                No
              </button>
            </div>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Cerrar carrito"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-50 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {/* Items List */}
      <div className="flex-1 overflow-y-auto px-4 py-2">
        {items.length === 0 ? (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50/70 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
              <ShoppingBag className="h-7 w-7" strokeWidth={1.6} />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
              El carrito está vacío
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Toca un producto o escanea un código de barras para iniciar la venta.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-emerald-100 dark:divide-slate-800">
            {items.map((item) => {
              const isExpanded = expandedLineId === item.id;
              const lineTotal = getLineTotal(item);
              const lineDisc = getLineDiscount(item);
              const isWeighted = item.unit === 'kg' || item.unit === 'g';

              return (
                <li key={item.id} className="py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {formatPrimary(item.unitPrice, settings)}/{item.unit === 'g' ? 'kg' : item.unit}
                        {lineDisc > 0 && (
                          <span className="ml-1.5 text-amber-600 dark:text-amber-400">
                            · Desc. -{formatPrimary(lineDisc, settings)}
                          </span>
                        )}
                      </p>
                      {item.note && !isExpanded && (
                        <p className="mt-1 truncate text-xs text-indigo-600 dark:text-indigo-400">
                          Nota: {item.note}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {formatPrimary(lineTotal, settings)}
                      </p>
                      {settings.showSecondaryCurrency && (
                        <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {formatSecondary(lineTotal, settings)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Controls row */}
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    {isWeighted ? (
                      <button
                        type="button"
                        onClick={() => onOpenWeightEdit(item)}
                        className="min-h-[40px] rounded-lg border border-emerald-200/90 bg-orange-50 px-3 font-mono text-xs font-semibold tabular-nums text-slate-800 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        {formatQuantity(item.quantity, item.unit)} · Editar peso
                      </button>
                    ) : (
                      <div className="inline-flex items-center rounded-xl border border-emerald-200/90 bg-orange-50 dark:border-slate-700 dark:bg-slate-800">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, -1)}
                          aria-label="Restar cantidad"
                          className="flex h-10 w-10 items-center justify-center rounded-l-xl text-slate-700 transition hover:bg-emerald-100/80 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="min-w-[34px] text-center font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, 1)}
                          aria-label="Sumar cantidad"
                          className="flex h-10 w-10 items-center justify-center rounded-r-xl text-slate-700 transition hover:bg-emerald-100/80 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setExpandedLineId(isExpanded ? null : item.id)}
                        className={`inline-flex h-10 items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition ${
                          isExpanded || item.discountValue > 0 || item.note
                            ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : 'text-slate-500 hover:bg-emerald-50 dark:text-slate-400 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Percent className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Nota / Desc.</span>
                        {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Eliminar ${item.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Expanded discount & note controls */}
                  {isExpanded && (
                    <div className="mt-2.5 space-y-2 rounded-xl bg-orange-50 p-3 dark:bg-slate-800/60">
                      <div className="flex items-center gap-2">
                        <div className="flex rounded-lg border border-emerald-200/90 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                          <button
                            type="button"
                            onClick={() => onUpdateItemDiscount(item.id, item.discountValue, 'percent')}
                            className={`min-h-[34px] rounded-md px-2.5 text-xs font-bold ${
                              item.discountType === 'percent'
                                ? 'bg-indigo-600 text-white'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            %
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateItemDiscount(item.id, item.discountValue, 'fixed')}
                            className={`min-h-[34px] rounded-md px-2.5 text-xs font-bold ${
                              item.discountType === 'fixed'
                                ? 'bg-indigo-600 text-white'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {settings.primaryCurrency}
                          </button>
                        </div>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.discountValue === 0 ? '' : item.discountValue}
                          onChange={(e) =>
                            onUpdateItemDiscount(item.id, Math.max(0, parseFloat(e.target.value) || 0), item.discountType)
                          }
                          placeholder={item.discountType === 'percent' ? 'Descuento %' : `Descuento ${settings.primaryCurrency}`}
                          className="min-h-[40px] flex-1 rounded-lg border border-emerald-200/90 bg-white px-3 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                      <div className="relative">
                        <StickyNote className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          value={item.note}
                          onChange={(e) => onUpdateItemNote(item.id, e.target.value)}
                          placeholder="Nota del producto (ej. bien maduro, sin bolsa...)"
                          className="min-h-[40px] w-full rounded-lg border border-emerald-200/90 bg-white pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer Totals + Checkout CTA */}
      <div className="border-t border-emerald-200/90 bg-orange-50/80 px-4 pb-4 pt-3 dark:border-slate-800 dark:bg-slate-950/60 pb-safe">
        {/* Global discount toggle */}
        <div className="mb-2">
          <button
            type="button"
            onClick={() => setShowGlobalDiscount((v) => !v)}
            className="flex min-h-[36px] w-full items-center justify-between text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
          >
            <span className="inline-flex items-center gap-1.5">
              <Percent className="h-3.5 w-3.5" />
              {totals.globalDiscountAmount > 0
                ? `Descuento global aplicado (-${formatPrimary(totals.globalDiscountAmount, settings)})`
                : 'Aplicar descuento global al ticket'}
            </span>
            {showGlobalDiscount ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {showGlobalDiscount && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex rounded-lg border border-emerald-200/90 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => onChangeGlobalDiscount(globalDiscountValue, 'percent')}
                  className={`min-h-[34px] rounded-md px-2.5 text-xs font-bold ${
                    globalDiscountType === 'percent' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  %
                </button>
                <button
                  type="button"
                  onClick={() => onChangeGlobalDiscount(globalDiscountValue, 'fixed')}
                  className={`min-h-[34px] rounded-md px-2.5 text-xs font-bold ${
                    globalDiscountType === 'fixed' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {settings.primaryCurrency}
                </button>
              </div>
              <input
                type="number"
                min="0"
                step="0.01"
                value={globalDiscountValue === 0 ? '' : globalDiscountValue}
                onChange={(e) => onChangeGlobalDiscount(Math.max(0, parseFloat(e.target.value) || 0), globalDiscountType)}
                placeholder={globalDiscountType === 'percent' ? 'Ej. 10%' : `Ej. 2.00`}
                className="min-h-[40px] flex-1 rounded-lg border border-emerald-200/90 bg-white px-3 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          )}
        </div>

        {/* Summary breakdown */}
        <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatPrimary(totals.subtotal, settings)}</span>
          </div>
          {(totals.itemDiscounts > 0 || totals.globalDiscountAmount > 0) && (
            <div className="flex justify-between text-amber-700 dark:text-amber-400">
              <span>Descuentos</span>
              <span>-{formatPrimary(totals.itemDiscounts + totals.globalDiscountAmount, settings)}</span>
            </div>
          )}
          {settings.taxRate > 0 && (
            <div className="flex justify-between">
              <span>
                Impuesto ({settings.taxRate}%{settings.taxIncludedInPrice ? ' incl.' : ''})
              </span>
              <span>{formatPrimary(totals.taxAmount, settings)}</span>
            </div>
          )}
        </div>

        {/* Dual-currency Total */}
        <div className="mt-2.5 flex items-baseline justify-between border-t border-emerald-200/90 pt-2.5 dark:border-slate-800">
          <span className="text-sm font-bold text-slate-900 dark:text-white">Total a cobrar</span>
          <div className="text-right">
            <p className="font-mono text-2xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-white">
              {formatPrimary(totals.total, settings)}
            </p>
            {settings.showSecondaryCurrency && (
              <p className="font-mono text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatSecondary(totals.total, settings)}
              </p>
            )}
          </div>
        </div>

        {settings.showSecondaryCurrency && (
          <p className="mt-0.5 text-right text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Tasa: 1 {settings.primaryCurrency} = {settings.exchangeRate.toFixed(2)} {settings.secondaryCurrency}
          </p>
        )}

        <button
          type="button"
          onClick={onCheckout}
          disabled={items.length === 0}
          className="mt-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-base font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <CreditCard className="h-5 w-5" />
          <span>Cobrar {items.length > 0 ? formatPrimary(totals.total, settings) : ''}</span>
        </button>
      </div>
    </div>
  );
}
