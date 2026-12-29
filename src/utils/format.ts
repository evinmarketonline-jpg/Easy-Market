import type { CartItem, DiscountType, PaymentMethod, StoreSettings, UnitType } from '../types';

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundQty(value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export function formatMoney(amount: number, symbol = '$'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${symbol} ${safe.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPrimary(amount: number, settings: StoreSettings): string {
  return formatMoney(amount, settings.primaryCurrency);
}

export function formatSecondary(amountPrimary: number, settings: StoreSettings, overrideRate?: number): string {
  const rate = overrideRate ?? settings.exchangeRate;
  return formatMoney(roundMoney(amountPrimary * rate), settings.secondaryCurrency);
}

export function toSecondary(amountPrimary: number, exchangeRate: number): number {
  return roundMoney(amountPrimary * exchangeRate);
}

export function fromSecondary(amountSecondary: number, exchangeRate: number): number {
  if (!exchangeRate || exchangeRate <= 0) return 0;
  return roundMoney(amountSecondary / exchangeRate);
}

export function formatQuantity(qty: number, unit: UnitType): string {
  if (unit === 'kg') {
    return `${qty.toLocaleString('es-VE', { minimumFractionDigits: qty % 1 === 0 ? 0 : 2, maximumFractionDigits: 3 })} kg`;
  }
  if (unit === 'g') {
    return `${Math.round(qty)} g`;
  }
  return `${qty}`;
}

export function getLineGross(item: CartItem): number {
  if (item.unit === 'g') {
    return roundMoney((item.quantity / 1000) * item.unitPrice);
  }
  return roundMoney(item.quantity * item.unitPrice);
}

export function getLineDiscount(item: CartItem): number {
  const gross = getLineGross(item);
  if (item.discountValue <= 0) return 0;
  if (item.discountType === 'percent') {
    return roundMoney(Math.min(gross, (gross * Math.min(100, item.discountValue)) / 100));
  }
  return roundMoney(Math.min(gross, item.discountValue));
}

export function getLineTotal(item: CartItem): number {
  return roundMoney(Math.max(0, getLineGross(item) - getLineDiscount(item)));
}

export function getLineCost(item: CartItem): number {
  if (item.unit === 'g') {
    return roundMoney((item.quantity / 1000) * item.cost);
  }
  return roundMoney(item.quantity * item.cost);
}

export interface CartTotals {
  subtotal: number;
  itemDiscounts: number;
  afterItemDiscounts: number;
  globalDiscountAmount: number;
  taxableBase: number;
  taxAmount: number;
  total: number;
  totalSecondary: number;
  estimatedProfit: number;
  itemCount: number;
}

export function calculateCartTotals(
  items: CartItem[],
  globalDiscountValue: number,
  globalDiscountType: DiscountType,
  settings: StoreSettings
): CartTotals {
  let subtotal = 0;
  let itemDiscounts = 0;
  let totalCost = 0;

  for (const item of items) {
    subtotal += getLineGross(item);
    itemDiscounts += getLineDiscount(item);
    totalCost += getLineCost(item);
  }

  subtotal = roundMoney(subtotal);
  itemDiscounts = roundMoney(itemDiscounts);
  const afterItemDiscounts = roundMoney(Math.max(0, subtotal - itemDiscounts));

  let globalDiscountAmount = 0;
  if (globalDiscountValue > 0 && afterItemDiscounts > 0) {
    if (globalDiscountType === 'percent') {
      globalDiscountAmount = roundMoney(
        Math.min(afterItemDiscounts, (afterItemDiscounts * Math.min(100, globalDiscountValue)) / 100)
      );
    } else {
      globalDiscountAmount = roundMoney(Math.min(afterItemDiscounts, globalDiscountValue));
    }
  }

  const netBeforeTax = roundMoney(Math.max(0, afterItemDiscounts - globalDiscountAmount));
  let taxableBase = netBeforeTax;
  let taxAmount = 0;
  let total = netBeforeTax;

  if (settings.taxRate > 0) {
    if (settings.taxIncludedInPrice) {
      taxableBase = roundMoney(netBeforeTax / (1 + settings.taxRate / 100));
      taxAmount = roundMoney(netBeforeTax - taxableBase);
      total = netBeforeTax;
    } else {
      taxableBase = netBeforeTax;
      taxAmount = roundMoney((netBeforeTax * settings.taxRate) / 100);
      total = roundMoney(netBeforeTax + taxAmount);
    }
  }

  const totalSecondary = toSecondary(total, settings.exchangeRate);
  const estimatedProfit = roundMoney(netBeforeTax - taxAmount * (settings.taxIncludedInPrice ? 1 : 0) - totalCost);

  return {
    subtotal,
    itemDiscounts,
    afterItemDiscounts,
    globalDiscountAmount,
    taxableBase,
    taxAmount,
    total,
    totalSecondary,
    estimatedProfit,
    itemCount: items.length,
  };
}

export function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return iso;
  }
}

export function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString('es-VE', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return iso;
  }
}

export function isSameDay(isoA: string, dateB: Date = new Date()): boolean {
  const a = new Date(isoA);
  return (
    a.getFullYear() === dateB.getFullYear() &&
    a.getMonth() === dateB.getMonth() &&
    a.getDate() === dateB.getDate()
  );
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'efectivo':
      return 'Efectivo';
    case 'tarjeta':
      return 'Tarjeta';
    case 'transferencia':
      return 'Transferencia / Pago Móvil';
    case 'mixto':
      return 'Pago Mixto';
  }
}

export function generateBarcode(): string {
  const prefix = '759';
  let digits = prefix;
  for (let i = 0; i < 9; i++) {
    digits += Math.floor(Math.random() * 10).toString();
  }
  // EAN-13 check digit
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const num = parseInt(digits[i], 10);
    sum += i % 2 === 0 ? num : num * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return digits + check.toString();
}
