import * as XLSX from 'xlsx';
import type { Sale, StoreSettings } from '../types';
import {
  formatDateTime,
  getLineTotal,
  getPaymentMethodLabel,
  isSameDay,
  roundMoney,
  toSecondary,
} from './format';

export type FinancialPeriod = 'daily' | 'weekly' | 'monthly';

function sanitizeCell(value: string | undefined | null): string {
  const str = (value ?? '').toString();
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function filterSalesByPeriod(sales: Sale[], period: FinancialPeriod): Sale[] {
  const now = new Date();
  if (period === 'daily') {
    return sales.filter((s) => isSameDay(s.date, now));
  }
  const days = period === 'weekly' ? 7 : 30;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return sales.filter((s) => new Date(s.date).getTime() >= start.getTime());
}

export function getPeriodLabel(period: FinancialPeriod): string {
  if (period === 'daily') return 'Diario';
  if (period === 'weekly') return 'Semanal';
  return 'Mensual';
}

export function exportFinancialReportExcel(
  sales: Sale[],
  period: FinancialPeriod,
  settings: StoreSettings
): { count: number; filename: string } {
  const scoped = filterSalesByPeriod(sales, period);
  const completed = scoped.filter((s) => s.status === 'completed');
  const voided = scoped.filter((s) => s.status === 'voided');

  const totalPrimary = roundMoney(completed.reduce((sum, s) => sum + s.total, 0));
  const totalSecondary = roundMoney(
    completed.reduce((sum, s) => sum + s.totalSecondary, 0)
  );
  const totalProfit = roundMoney(completed.reduce((sum, s) => sum + s.estimatedProfit, 0));
  const totalDiscounts = roundMoney(
    completed.reduce((sum, s) => sum + s.itemDiscounts + s.globalDiscountAmount, 0)
  );
  const totalTax = roundMoney(completed.reduce((sum, s) => sum + s.taxAmount, 0));
  const avgTicket = completed.length > 0 ? roundMoney(totalPrimary / completed.length) : 0;

  const byMethod = {
    efectivo: 0,
    tarjeta: 0,
    transferencia: 0,
  };
  for (const s of completed) {
    if (s.payment.method === 'mixto') {
      if (s.payment.splitMethod1) byMethod[s.payment.splitMethod1] += s.payment.splitAmount1 ?? 0;
      if (s.payment.splitMethod2) byMethod[s.payment.splitMethod2] += s.payment.splitAmount2 ?? 0;
    } else {
      byMethod[s.payment.method] += s.total;
    }
  }
  byMethod.efectivo = roundMoney(byMethod.efectivo);
  byMethod.tarjeta = roundMoney(byMethod.tarjeta);
  byMethod.transferencia = roundMoney(byMethod.transferencia);

  const periodLabel = getPeriodLabel(period);
  const pSym = settings.primaryCurrency;
  const sSym = settings.secondaryCurrency;

  // Sheet 1: Resumen Financiero
  const summaryRows = [
    ['Easy Market POS — Resumen Financiero'],
    ['Negocio', sanitizeCell(settings.storeName)],
    ['RIF / ID Fiscal', sanitizeCell(settings.taxId)],
    ['Periodo', periodLabel],
    ['Generado el', formatDateTime(new Date().toISOString())],
    ['Tasa actual', `1 ${pSym} = ${settings.exchangeRate.toFixed(2)} ${sSym}`],
    [],
    ['Indicador', `Monto (${pSym})`, `Equivalente (${sSym})`],
    ['Ventas totales', totalPrimary, totalSecondary],
    ['Ganancia estimada', totalProfit, toSecondary(totalProfit, settings.exchangeRate)],
    ['Descuentos aplicados', totalDiscounts, toSecondary(totalDiscounts, settings.exchangeRate)],
    ['Impuestos recaudados', totalTax, toSecondary(totalTax, settings.exchangeRate)],
    ['Ticket promedio', avgTicket, toSecondary(avgTicket, settings.exchangeRate)],
    ['Tickets completados', completed.length, ''],
    ['Tickets anulados', voided.length, ''],
    [],
    ['Desglose por método de pago', `Monto (${pSym})`, `Equivalente (${sSym})`],
    ['Efectivo', byMethod.efectivo, toSecondary(byMethod.efectivo, settings.exchangeRate)],
    ['Tarjeta', byMethod.tarjeta, toSecondary(byMethod.tarjeta, settings.exchangeRate)],
    [
      'Transferencia / Pago Móvil',
      byMethod.transferencia,
      toSecondary(byMethod.transferencia, settings.exchangeRate),
    ],
  ];

  // Sheet 2: Detalle de Ventas
  const salesHeader = [
    'Ticket',
    'Fecha',
    'Estado',
    'Cajero',
    'Cliente',
    'CI/RIF',
    'Método de Pago',
    'Referencia',
    `Subtotal (${pSym})`,
    `Descuentos (${pSym})`,
    `Impuesto (${pSym})`,
    `Total (${pSym})`,
    `Total (${sSym})`,
    'Tasa',
    `Ganancia Est. (${pSym})`,
  ];

  const salesRows = scoped
    .slice()
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .map((s) => [
      sanitizeCell(s.ticketNumber),
      formatDateTime(s.date),
      s.status === 'voided' ? 'Anulada' : 'Completada',
      sanitizeCell(s.cashierName),
      sanitizeCell(s.customerName || 'Consumidor Final'),
      sanitizeCell(s.customerDoc || ''),
      getPaymentMethodLabel(s.payment.method),
      sanitizeCell(s.payment.reference || ''),
      s.subtotal,
      roundMoney(s.itemDiscounts + s.globalDiscountAmount),
      s.taxAmount,
      s.total,
      s.totalSecondary,
      s.exchangeRate,
      s.estimatedProfit,
    ]);

  // Sheet 3: Productos Vendidos (agrupado)
  const productAgg = new Map<
    string,
    { sku: string; name: string; unit: string; qty: number; revenue: number; profit: number }
  >();
  for (const s of completed) {
    for (const item of s.items) {
      const existing = productAgg.get(item.productId);
      const lineRev = getLineTotal(item);
      const lineCost = item.unit === 'g' ? (item.quantity / 1000) * item.cost : item.quantity * item.cost;
      const lineProfit = roundMoney(lineRev - lineCost);
      if (existing) {
        existing.qty = Math.round((existing.qty + item.quantity) * 1000) / 1000;
        existing.revenue = roundMoney(existing.revenue + lineRev);
        existing.profit = roundMoney(existing.profit + lineProfit);
      } else {
        productAgg.set(item.productId, {
          sku: item.sku,
          name: item.name,
          unit: item.unit,
          qty: item.quantity,
          revenue: lineRev,
          profit: lineProfit,
        });
      }
    }
  }

  const productHeader = ['SKU', 'Producto', 'Unidad', 'Cantidad Vendida', `Ingresos (${pSym})`, `Ganancia Est. (${pSym})`];
  const productRows = Array.from(productAgg.values())
    .sort((a, b) => b.revenue - a.revenue)
    .map((p) => [sanitizeCell(p.sku), sanitizeCell(p.name), p.unit, p.qty, p.revenue, p.profit]);

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 30 }, { wch: 18 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen');

  const wsSales = XLSX.utils.aoa_to_sheet([salesHeader, ...salesRows]);
  wsSales['!cols'] = [
    { wch: 12 },
    { wch: 20 },
    { wch: 12 },
    { wch: 16 },
    { wch: 22 },
    { wch: 14 },
    { wch: 22 },
    { wch: 14 },
    { wch: 13 },
    { wch: 14 },
    { wch: 13 },
    { wch: 13 },
    { wch: 14 },
    { wch: 10 },
    { wch: 15 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSales, 'Ventas');

  const wsProducts = XLSX.utils.aoa_to_sheet([productHeader, ...productRows]);
  wsProducts['!cols'] = [{ wch: 12 }, { wch: 30 }, { wch: 9 }, { wch: 17 }, { wch: 15 }, { wch: 17 }];
  XLSX.utils.book_append_sheet(wb, wsProducts, 'Productos');

  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `resumen-financiero-${periodLabel.toLowerCase()}-${dateStamp}.xlsx`;
  XLSX.writeFile(wb, filename);

  return { count: completed.length, filename };
}
