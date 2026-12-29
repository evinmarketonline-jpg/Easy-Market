import { useMemo, useState } from 'react';
import {
  Banknote,
  Calculator,
  CreditCard,
  DollarSign,
  FileSpreadsheet,
  Landmark,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  TrendingUp,
  X,
} from 'lucide-react';
import type { CashClosing, Sale, StoreSettings } from '../types';
import {
  exportFinancialReportExcel,
  type FinancialPeriod,
  getPeriodLabel,
} from '../utils/excelExport';
import {
  formatDateTime,
  formatPrimary,
  formatSecondary,
  formatShortTime,
  getPaymentMethodLabel,
  isSameDay,
  roundMoney,
  toSecondary,
} from '../utils/format';
import { buildClosingPlainText, printViaWebBluetooth, printViaWebSerial } from '../utils/printer';

interface SalesDashboardViewProps {
  sales: Sale[];
  closings: CashClosing[];
  settings: StoreSettings;
  onViewReceipt: (sale: Sale) => void;
  onVoidSale: (saleId: string, reason: string) => void;
  onCreateClosing: (closing: CashClosing) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function SalesDashboardView({
  sales,
  closings,
  settings,
  onViewReceipt,
  onVoidSale,
  onCreateClosing,
  onNotify,
}: SalesDashboardViewProps) {
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<'today' | 'all'>('today');
  const [voidTarget, setVoidTarget] = useState<Sale | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [showClosingModal, setShowClosingModal] = useState(false);
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [closingNotes, setClosingNotes] = useState('');

  const handleExportExcel = (period: FinancialPeriod) => {
    try {
      const result = exportFinancialReportExcel(sales, period, settings);
      setShowExcelModal(false);
      onNotify(`Excel ${getPeriodLabel(period)} descargado (${result.count} ventas).`);
    } catch {
      onNotify('No se pudo generar el archivo Excel.', 'error');
    }
  };

  const scopedSales = useMemo(() => {
    return sales.filter((s) => (dateFilter === 'today' ? isSameDay(s.date) : true));
  }, [sales, dateFilter]);

  const metrics = useMemo(() => {
    const valid = scopedSales.filter((s) => s.status === 'completed');
    const voided = scopedSales.filter((s) => s.status === 'voided');
    const totalSales = roundMoney(valid.reduce((sum, s) => sum + s.total, 0));
    const totalProfit = roundMoney(valid.reduce((sum, s) => sum + s.estimatedProfit, 0));
    const ticketsCount = valid.length;
    const avgTicket = ticketsCount > 0 ? roundMoney(totalSales / ticketsCount) : 0;

    const byMethod = {
      efectivo: 0,
      tarjeta: 0,
      transferencia: 0,
    };

    for (const s of valid) {
      if (s.payment.method === 'mixto') {
        if (s.payment.splitMethod1) {
          byMethod[s.payment.splitMethod1] += s.payment.splitAmount1 ?? 0;
        }
        if (s.payment.splitMethod2) {
          byMethod[s.payment.splitMethod2] += s.payment.splitAmount2 ?? 0;
        }
      } else {
        byMethod[s.payment.method] += s.total;
      }
    }

    byMethod.efectivo = roundMoney(byMethod.efectivo);
    byMethod.tarjeta = roundMoney(byMethod.tarjeta);
    byMethod.transferencia = roundMoney(byMethod.transferencia);

    return {
      totalSales,
      totalSecondary: toSecondary(totalSales, settings.exchangeRate),
      totalProfit,
      ticketsCount,
      voidedCount: voided.length,
      avgTicket,
      byMethod,
    };
  }, [scopedSales, settings.exchangeRate]);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedSales
      .filter((s) => {
        if (!q) return true;
        return (
          s.ticketNumber.toLowerCase().includes(q) ||
          (s.customerName ?? '').toLowerCase().includes(q) ||
          s.payment.method.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [scopedSales, search]);

  const handleConfirmVoid = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget) return;
    onVoidSale(voidTarget.id, voidReason.trim() || 'Anulada desde historial');
    setVoidTarget(null);
    setVoidReason('');
    onNotify('Venta anulada y stock devuelto al inventario.');
  };

  const handleSaveClosing = async () => {
    const closing: CashClosing = {
      id: `close-${Date.now()}`,
      date: new Date().toISOString(),
      closedBy: settings.cashierName,
      ticketsCount: metrics.ticketsCount,
      voidedCount: metrics.voidedCount,
      totalSales: metrics.totalSales,
      totalSecondary: metrics.totalSecondary,
      totalProfit: metrics.totalProfit,
      exchangeRate: settings.exchangeRate,
      byMethod: { ...metrics.byMethod },
      notes: closingNotes.trim() || undefined,
    };
    onCreateClosing(closing);
    setClosingNotes('');
    setShowClosingModal(false);
    onNotify('Cierre de caja registrado correctamente.');

    if (settings.printer.mode === 'serial') {
      try {
        await printViaWebSerial(buildClosingPlainText(closing, settings), settings);
      } catch {
        // user can reprint later
      }
    } else if (settings.printer.mode === 'bluetooth') {
      try {
        await printViaWebBluetooth(buildClosingPlainText(closing, settings), settings);
      } catch {
        // ignore
      }
    }
  };

  const handleCopyClosing = async (closing: CashClosing) => {
    try {
      await navigator.clipboard.writeText(buildClosingPlainText(closing, settings));
      onNotify('Resumen de cierre copiado.');
    } catch {
      onNotify('No se pudo copiar el resumen.', 'error');
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-y-auto px-4 py-4 pb-24 lg:px-6 lg:py-6 lg:pb-6">
      <div className="mx-auto w-full max-w-6xl space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Ventas y cierre de caja
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Resumen operativo, historial de tickets y corte por método de pago
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-orange-100/75 border border-emerald-200/80 p-1 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setDateFilter('today')}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition ${
                  dateFilter === 'today'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => setDateFilter('all')}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition ${
                  dateFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Todo
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowExcelModal(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 text-sm font-bold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() => setShowClosingModal(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white transition hover:bg-indigo-700 active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <Calculator className="h-4 w-4" />
              <span>Corte / Cierre</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-emerald-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold">Ventas totales</span>
              <DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {formatPrimary(metrics.totalSales, settings)}
            </p>
            {settings.showSecondaryCurrency && (
              <p className="mt-0.5 font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatSecondary(metrics.totalSales, settings)}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-emerald-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold">Ganancia estimada</span>
              <TrendingUp className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {formatPrimary(metrics.totalProfit, settings)}
            </p>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              Margen:{' '}
              {metrics.totalSales > 0
                ? `${((metrics.totalProfit / metrics.totalSales) * 100).toFixed(1)}%`
                : '0%'}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold">Tickets emitidos</span>
              <Receipt className="h-4 w-4 text-slate-500 dark:text-slate-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {metrics.ticketsCount}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {metrics.voidedCount} {metrics.voidedCount === 1 ? 'anulada' : 'anuladas'}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold">Ticket promedio</span>
              <Calculator className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {formatPrimary(metrics.avgTicket, settings)}
            </p>
            {settings.showSecondaryCurrency && (
              <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {formatSecondary(metrics.avgTicket, settings)}
              </p>
            )}
          </div>
        </div>

        {/* Breakdown by payment method */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-2xl border border-emerald-200/90 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Banknote className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Efectivo
              </span>
            </div>
            <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
              {formatPrimary(metrics.byMethod.efectivo, settings)}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-emerald-200/90 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                <CreditCard className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Tarjeta
              </span>
            </div>
            <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
              {formatPrimary(metrics.byMethod.tarjeta, settings)}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-emerald-200/90 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                <Landmark className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Transf. / P. Móvil
              </span>
            </div>
            <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
              {formatPrimary(metrics.byMethod.transferencia, settings)}
            </span>
          </div>
        </div>

        {/* Search transactions */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar ticket por número, cliente o método de pago..."
            className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-white pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>

        {/* Transactions Table */}
        <div className="overflow-hidden rounded-2xl border border-emerald-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
          {filteredSales.length === 0 ? (
            <div className="p-10 text-center">
              <Receipt className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
                Sin ventas registradas en este periodo
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-emerald-100 dark:divide-slate-800">
              {filteredSales.map((sale) => (
                <li
                  key={sale.id}
                  className="flex flex-col gap-3 p-4 transition hover:bg-orange-50/70 dark:hover:bg-slate-800/30 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        {sale.ticketNumber}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {dateFilter === 'today' ? formatShortTime(sale.date) : formatDateTime(sale.date)}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        {getPaymentMethodLabel(sale.payment.method)}
                      </span>
                      {sale.status === 'voided' && (
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                          Anulada
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                      {sale.customerName || 'Consumidor Final'} · {sale.items.length}{' '}
                      {sale.items.length === 1 ? 'ítem' : 'ítems'}
                      {sale.payment.reference ? ` · Ref: ${sale.payment.reference}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <p
                        className={`font-mono text-base font-bold tabular-nums ${
                          sale.status === 'voided'
                            ? 'text-slate-400 line-through'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {formatPrimary(sale.total, settings)}
                      </p>
                      {settings.showSecondaryCurrency && (
                        <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {formatSecondary(sale.total, settings, sale.exchangeRate)}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onViewReceipt(sale)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-200/90 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>Recibo</span>
                      </button>
                      {sale.status === 'completed' && (
                        <button
                          type="button"
                          onClick={() => setVoidTarget(sale)}
                          aria-label={`Anular ${sale.ticketNumber}`}
                          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                        >
                          <RotateCcw className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Previous Cash Closings */}
        {closings.length > 0 && (
          <div className="space-y-2.5">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Cierres de caja recientes
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {closings.slice(0, 6).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {formatDateTime(c.date)} · {c.closedBy}
                      {c.automatic ? ' (Auto)' : ''}
                    </p>
                    <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatPrimary(c.totalSales, settings)}{' '}
                      <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        ({c.ticketsCount} tickets)
                      </span>
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      Efe: {formatPrimary(c.byMethod.efectivo, settings)} · Tarj:{' '}
                      {formatPrimary(c.byMethod.tarjeta, settings)} · Transf:{' '}
                      {formatPrimary(c.byMethod.transferencia, settings)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyClosing(c)}
                    className="min-h-[40px] shrink-0 rounded-xl border border-emerald-200/90 px-3 text-xs font-semibold text-slate-700 hover:bg-orange-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Copiar
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Void confirmation modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmVoid}
            className="animate-modal-in w-full max-w-sm rounded-2xl border border-emerald-200/90 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Anular ticket {voidTarget.ticketNumber}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Se devolverá el stock de todos los productos al inventario automáticamente.
            </p>
            <input
              type="text"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="Motivo de anulación (opcional)"
              className="mt-4 min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="min-h-[44px] rounded-xl border border-emerald-200/90 bg-white text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-rose-600 text-sm font-bold text-white hover:bg-rose-700"
              >
                Sí, anular
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cash Closing Modal */}
      {showClosingModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="animate-modal-in w-full max-w-md rounded-t-3xl border border-emerald-200/90 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Corte / Cierre de caja
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Periodo: {dateFilter === 'today' ? 'Ventas de hoy' : 'Historial completo'} · Cajero:{' '}
                  {settings.cashierName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowClosingModal(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-50 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2 rounded-2xl bg-orange-50 p-4 font-mono text-sm tabular-nums dark:bg-slate-800/60">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">Tickets cobrados</span>
                <span className="font-bold text-slate-900 dark:text-white">{metrics.ticketsCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">Ventas anuladas</span>
                <span className="font-bold text-rose-600 dark:text-rose-400">{metrics.voidedCount}</span>
              </div>
              <div className="border-t border-emerald-200/90 pt-2 dark:border-slate-700" />
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">Efectivo</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {formatPrimary(metrics.byMethod.efectivo, settings)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">Tarjeta</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {formatPrimary(metrics.byMethod.tarjeta, settings)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">Transf. / Pago Móvil</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {formatPrimary(metrics.byMethod.transferencia, settings)}
                </span>
              </div>
              <div className="border-t border-emerald-200/90 pt-2 dark:border-slate-700" />
              <div className="flex justify-between text-base">
                <span className="font-bold text-slate-900 dark:text-white">Total ({settings.primaryCurrency})</span>
                <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                  {formatPrimary(metrics.totalSales, settings)}
                </span>
              </div>
              {settings.showSecondaryCurrency && (
                <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Equivalente ({settings.secondaryCurrency})</span>
                  <span>{formatSecondary(metrics.totalSales, settings)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Ganancia estimada</span>
                <span>{formatPrimary(metrics.totalProfit, settings)}</span>
              </div>
            </div>

            <textarea
              rows={2}
              value={closingNotes}
              onChange={(e) => setClosingNotes(e.target.value)}
              placeholder="Notas del cierre (fondo de caja, sobrante/faltante...)"
              className="mt-3 w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />

            <div className="mt-4 grid grid-cols-2 gap-2.5 pb-safe">
              <button
                type="button"
                onClick={() => setShowClosingModal(false)}
                className="min-h-[46px] rounded-xl border border-emerald-200/90 bg-white text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveClosing}
                className="min-h-[46px] rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700"
              >
                Registrar cierre
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Excel Export Modal */}
      {showExcelModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="animate-modal-in w-full max-w-sm rounded-t-3xl border border-emerald-200/90 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Exportar resumen en Excel
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Incluye hojas de resumen, ventas y productos
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowExcelModal(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-50 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 pb-safe">
              {(
                [
                  { id: 'daily', title: 'Resumen Diario (Hoy)', desc: 'Todas las operaciones del día actual' },
                  { id: 'weekly', title: 'Resumen Semanal (7 días)', desc: 'Consolidado de los últimos 7 días' },
                  { id: 'monthly', title: 'Resumen Mensual (30 días)', desc: 'Consolidado de los últimos 30 días' },
                ] as { id: FinancialPeriod; title: string; desc: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleExportExcel(opt.id)}
                  className="flex min-h-[58px] w-full items-center justify-between gap-3 rounded-xl border border-emerald-200/90 bg-orange-50 px-4 py-3 text-left transition hover:border-emerald-500 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-emerald-500"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{opt.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{opt.desc}</p>
                  </div>
                  <FileSpreadsheet className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
