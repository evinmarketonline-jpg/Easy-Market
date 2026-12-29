import type { CashClosing, Product, Sale, StoreSettings, UserProfile } from '../types';
import { roundMoney, toSecondary } from './format';

export function getDayKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Checks if there are completed or voided transactions from previous days
 * that do not yet have a daily closing record, and generates automatic closings for them.
 */
export function buildMissingDailyClosings(
  sales: Sale[],
  existingClosings: CashClosing[],
  settings: StoreSettings
): CashClosing[] {
  const todayKey = getDayKey(new Date());
  const closedDays = new Set<string>();

  for (const c of existingClosings) {
    closedDays.add(c.dayKey ?? getDayKey(c.date));
  }

  // Group past-day sales by YYYY-MM-DD
  const byDay = new Map<string, Sale[]>();
  for (const sale of sales) {
    const key = getDayKey(sale.date);
    if (key >= todayKey) continue; // Only auto-close completed past days
    if (closedDays.has(key)) continue;
    const list = byDay.get(key) ?? [];
    list.push(sale);
    byDay.set(key, list);
  }

  const generated: CashClosing[] = [];
  for (const [dayKey, daySales] of byDay.entries()) {
    const valid = daySales.filter((s) => s.status === 'completed');
    const voided = daySales.filter((s) => s.status === 'voided');
    if (valid.length === 0 && voided.length === 0) continue;

    const totalSales = roundMoney(valid.reduce((sum, s) => sum + s.total, 0));
    const totalProfit = roundMoney(valid.reduce((sum, s) => sum + s.estimatedProfit, 0));
    const byMethod = { efectivo: 0, tarjeta: 0, transferencia: 0 };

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

    const lastRate = valid[0]?.exchangeRate ?? settings.exchangeRate;
    const [y, m, d] = dayKey.split('-').map((n) => parseInt(n, 10));
    const endOfDay = new Date(y, m - 1, d, 23, 59, 0).toISOString();

    generated.push({
      id: `close-auto-${dayKey}`,
      dayKey,
      date: endOfDay,
      closedBy: 'Cierre automático',
      ticketsCount: valid.length,
      voidedCount: voided.length,
      totalSales,
      totalSecondary: toSecondary(totalSales, lastRate),
      totalProfit,
      exchangeRate: lastRate,
      byMethod,
      notes: `Cierre diario automático correspondiente al ${dayKey}`,
      automatic: true,
    });
  }

  return generated.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export interface DesktopBridge {
  isDesktop: boolean;
  getDataPath: () => Promise<string>;
  saveSnapshot: (payload: {
    products: Product[];
    sales: Sale[];
    settings: StoreSettings;
    closings: CashClosing[];
    users: UserProfile[];
    updatedAt: string;
  }) => Promise<boolean>;
  loadSnapshot: () => Promise<{
    products?: Product[];
    sales?: Sale[];
    settings?: StoreSettings;
    closings?: CashClosing[];
    users?: UserProfile[];
  } | null>;
  saveDailyBackup: (dayKey: string, jsonText: string) => Promise<boolean>;
  quitApp: () => void;
}

export function getDesktopBridge(): DesktopBridge | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { easyMarketDesktop?: DesktopBridge };
  return win.easyMarketDesktop ?? null;
}
