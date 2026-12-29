import type { CashClosing, Sale, StoreSettings } from '../types';
import {
  formatDateTime,
  formatMoney,
  formatQuantity,
  getLineDiscount,
  getLineTotal,
  getPaymentMethodLabel,
} from './format';

function getDivider(settings: StoreSettings): string {
  const len = settings.ticket.paperWidth === '58mm' ? 32 : 42;
  if (settings.ticket.dividerStyle === 'double') return '='.repeat(len);
  if (settings.ticket.dividerStyle === 'dotted') return '·'.repeat(len);
  return '-'.repeat(len);
}

function centerText(text: string, width: number): string {
  if (text.length >= width) return text;
  const pad = Math.floor((width - text.length) / 2);
  return ' '.repeat(pad) + text;
}

function leftRight(left: string, right: string, width: number): string {
  const space = width - left.length - right.length;
  if (space >= 1) return left + ' '.repeat(space) + right;
  const trimmedLeft = left.slice(0, Math.max(1, width - right.length - 1));
  return trimmedLeft + ' ' + right;
}

export function buildReceiptPlainText(sale: Sale, settings: StoreSettings): string {
  const t = settings.ticket;
  const width = t.paperWidth === '58mm' ? 32 : 42;
  const div = getDivider(settings);
  const lines: string[] = [];

  if (t.showStoreName) lines.push(centerText(settings.storeName.toUpperCase(), width));
  if (t.showTaxId && settings.taxId) lines.push(centerText(`RIF/ID: ${settings.taxId}`, width));
  if (t.showAddress && settings.address) lines.push(centerText(settings.address, width));
  if (t.showPhone && settings.phone) lines.push(centerText(`Tel: ${settings.phone}`, width));
  if (t.showEmail && settings.email) lines.push(centerText(settings.email, width));
  if (t.headerMessage) {
    lines.push('');
    lines.push(centerText(t.headerMessage, width));
  }

  lines.push(div);
  if (t.ticketTitle) lines.push(centerText(t.ticketTitle, width));
  if (t.showTicketNumber) lines.push(`Ticket: ${sale.ticketNumber}`);
  if (t.showDateTime) lines.push(`Fecha: ${formatDateTime(sale.date)}`);
  if (t.showCashier) lines.push(`Cajero: ${sale.cashierName}`);
  if (t.showCustomer && sale.customerName) lines.push(`Cliente: ${sale.customerName}`);
  if (sale.status === 'voided') lines.push(centerText('*** ANULADA ***', width));
  lines.push(div);

  for (const item of sale.items) {
    const qtyLabel = formatQuantity(item.quantity, item.unit);
    const totalStr = formatMoney(getLineTotal(item), settings.primaryCurrency);
    lines.push(leftRight(`${qtyLabel}x ${item.name}`, totalStr, width));
    if (t.showSku || t.showUnitPrice) {
      const parts: string[] = [];
      if (t.showSku && item.sku) parts.push(item.sku);
      if (t.showUnitPrice) parts.push(`${formatMoney(item.unitPrice, settings.primaryCurrency)}/${item.unit}`);
      lines.push(`  ${parts.join(' · ')}`);
    }
    const disc = getLineDiscount(item);
    if (t.showDiscounts && disc > 0) {
      lines.push(leftRight('  Desc. item', `-${formatMoney(disc, settings.primaryCurrency)}`, width));
    }
    if (t.showItemNotes && item.note) {
      lines.push(`  Nota: ${item.note}`);
    }
  }

  lines.push(div);
  lines.push(leftRight('Subtotal:', formatMoney(sale.subtotal, settings.primaryCurrency), width));
  if (t.showDiscounts && sale.itemDiscounts > 0) {
    lines.push(leftRight('Desc. items:', `-${formatMoney(sale.itemDiscounts, settings.primaryCurrency)}`, width));
  }
  if (t.showDiscounts && sale.globalDiscountAmount > 0) {
    lines.push(leftRight('Desc. global:', `-${formatMoney(sale.globalDiscountAmount, settings.primaryCurrency)}`, width));
  }
  if (t.showTax && sale.taxRate > 0) {
    lines.push(leftRight(`Impuesto (${sale.taxRate}%):`, formatMoney(sale.taxAmount, settings.primaryCurrency), width));
  }
  lines.push(leftRight(`TOTAL (${settings.primaryCurrency}):`, formatMoney(sale.total, settings.primaryCurrency), width));
  if (t.showSecondaryCurrency) {
    lines.push(leftRight(`TOTAL (${settings.secondaryCurrency}):`, formatMoney(sale.totalSecondary, settings.secondaryCurrency), width));
  }
  if (t.showExchangeRate) {
    lines.push(leftRight('Tasa:', `1 ${settings.primaryCurrency} = ${sale.exchangeRate.toFixed(2)} ${settings.secondaryCurrency}`, width));
  }

  if (t.showPaymentDetails) {
    lines.push(div);
    lines.push(leftRight('Pago:', getPaymentMethodLabel(sale.payment.method), width));
    if (sale.payment.method === 'mixto' && sale.payment.splitMethod1 && sale.payment.splitMethod2) {
      lines.push(leftRight(`  ${getPaymentMethodLabel(sale.payment.splitMethod1)}:`, formatMoney(sale.payment.splitAmount1 ?? 0, settings.primaryCurrency), width));
      lines.push(leftRight(`  ${getPaymentMethodLabel(sale.payment.splitMethod2)}:`, formatMoney(sale.payment.splitAmount2 ?? 0, settings.primaryCurrency), width));
    }
    if (sale.payment.reference) {
      lines.push(leftRight('Ref:', sale.payment.reference, width));
    }
    if (sale.payment.receivedPrimary > 0 && sale.payment.method === 'efectivo') {
      const sym = sale.payment.receivedCurrency === 'secondary' ? settings.secondaryCurrency : settings.primaryCurrency;
      lines.push(leftRight('Recibido:', formatMoney(sale.payment.receivedInput, sym), width));
      lines.push(leftRight('Vuelto:', formatMoney(sale.payment.changePrimary, settings.primaryCurrency), width));
      if (t.showSecondaryCurrency && sale.payment.changeSecondary > 0) {
        lines.push(leftRight('Vuelto (Bs):', formatMoney(sale.payment.changeSecondary, settings.secondaryCurrency), width));
      }
    }
  }

  if (t.footerMessage) {
    lines.push(div);
    lines.push(centerText(t.footerMessage, width));
  }

  return lines.join('\n');
}

export function buildClosingPlainText(closing: CashClosing, settings: StoreSettings): string {
  const width = settings.ticket.paperWidth === '58mm' ? 32 : 42;
  const div = getDivider(settings);
  const lines: string[] = [
    centerText(settings.storeName.toUpperCase(), width),
    centerText('CIERRE DE CAJA', width),
    div,
    `Fecha: ${formatDateTime(closing.date)}`,
    `Cajero: ${closing.closedBy}`,
    div,
    leftRight('Tickets emitidos:', String(closing.ticketsCount), width),
    leftRight('Ventas anuladas:', String(closing.voidedCount), width),
    div,
    leftRight('Efectivo:', formatMoney(closing.byMethod.efectivo, settings.primaryCurrency), width),
    leftRight('Tarjeta:', formatMoney(closing.byMethod.tarjeta, settings.primaryCurrency), width),
    leftRight('Transf./P.Movil:', formatMoney(closing.byMethod.transferencia, settings.primaryCurrency), width),
    div,
    leftRight(`TOTAL (${settings.primaryCurrency}):`, formatMoney(closing.totalSales, settings.primaryCurrency), width),
    leftRight(`TOTAL (${settings.secondaryCurrency}):`, formatMoney(closing.totalSecondary, settings.secondaryCurrency), width),
    leftRight('Ganancia est.:', formatMoney(closing.totalProfit, settings.primaryCurrency), width),
    leftRight('Tasa:', `1 ${settings.primaryCurrency} = ${closing.exchangeRate.toFixed(2)} ${settings.secondaryCurrency}`, width),
  ];
  if (closing.notes) {
    lines.push(div);
    lines.push(`Notas: ${closing.notes}`);
  }
  return lines.join('\n');
}

export function buildWhatsAppUrl(sale: Sale, settings: StoreSettings): string {
  const text = buildReceiptPlainText(sale, settings);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function triggerThermalBrowserPrint(settings: StoreSettings): void {
  document.documentElement.style.setProperty(
    '--ticket-print-width',
    settings.ticket.paperWidth === '58mm' ? '58mm' : '80mm'
  );
  setTimeout(() => {
    window.print();
  }, 80);
}

// ESC/POS byte builder for compatible thermal USB/Serial or Bluetooth printers
function buildEscPosBytes(text: string, settings: StoreSettings): Uint8Array {
  const encoder = new TextEncoder();
  const normalized = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/·/g, '.');

  const chunks: number[] = [];
  // Initialize printer: ESC @
  chunks.push(0x1b, 0x40);
  // Open cash drawer if configured: ESC p 0 25 250
  if (settings.printer.openDrawer) {
    chunks.push(0x1b, 0x70, 0x00, 0x19, 0xfa);
  }
  // Content
  const textBytes = encoder.encode(normalized + '\n');
  for (let i = 0; i < textBytes.length; i++) {
    chunks.push(textBytes[i]);
  }
  // Feed lines
  const feed = Math.max(1, Math.min(10, settings.printer.feedLines));
  for (let i = 0; i < feed; i++) {
    chunks.push(0x0a);
  }
  // Full/partial cut: GS V 66 0
  if (settings.printer.cutPaper) {
    chunks.push(0x1d, 0x56, 0x42, 0x00);
  }
  return new Uint8Array(chunks);
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export async function printViaWebSerial(text: string, settings: StoreSettings): Promise<void> {
  if (!isWebSerialSupported()) {
    throw new Error('Tu navegador no soporta Web Serial (usa Chrome/Edge en escritorio).');
  }
  const nav = navigator as unknown as {
    serial: {
      requestPort: () => Promise<{
        open: (opts: { baudRate: number }) => Promise<void>;
        close: () => Promise<void>;
        writable: WritableStream<Uint8Array> | null;
      }>;
    };
  };
  const port = await nav.serial.requestPort();
  await port.open({ baudRate: settings.printer.baudRate || 9600 });
  if (!port.writable) {
    await port.close();
    throw new Error('No se pudo abrir el canal de escritura de la impresora.');
  }
  const writer = port.writable.getWriter();
  const payload = buildEscPosBytes(text, settings);
  await writer.write(payload);
  writer.releaseLock();
  await port.close();
}

export async function printViaWebBluetooth(text: string, settings: StoreSettings): Promise<void> {
  if (!isWebBluetoothSupported()) {
    throw new Error('Tu navegador no soporta Web Bluetooth.');
  }
  const nav = navigator as unknown as {
    bluetooth: {
      requestDevice: (opts: unknown) => Promise<{
        gatt?: {
          connect: () => Promise<{
            getPrimaryServices: () => Promise<
              Array<{
                getCharacteristics: () => Promise<
                  Array<{
                    properties: { write: boolean; writeWithoutResponse: boolean };
                    writeValue: (val: BufferSource) => Promise<void>;
                  }>
                >;
              }>
            >;
          }>;
        };
      }>;
    };
  };
  const device = await nav.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: [
      '000018f0-0000-1000-8000-00805f9b34fb',
      '49535343-fe7d-4ae5-8fa9-9fafd205e455',
      'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
    ],
  });
  const server = await device.gatt?.connect();
  if (!server) throw new Error('No se pudo conectar por Bluetooth.');
  const services = await server.getPrimaryServices();
  for (const service of services) {
    const chars = await service.getCharacteristics();
    const writable = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse);
    if (writable) {
      const payload = buildEscPosBytes(text, settings);
      const chunkSize = 180;
      for (let i = 0; i < payload.length; i += chunkSize) {
        await writable.writeValue(payload.slice(i, i + chunkSize));
      }
      return;
    }
  }
  throw new Error('No se encontró una característica de impresión compatible.');
}

export function downloadReceiptPng(sale: Sale, settings: StoreSettings): void {
  const text = buildReceiptPlainText(sale, settings);
  const lines = text.split('\n');
  const isNarrow = settings.ticket.paperWidth === '58mm';
  const width = isNarrow ? 340 : 440;
  const lineHeight = 22;
  const padding = 24;
  const headerExtra = settings.ticket.showLogo && settings.ticket.logoDataUrl ? 64 : 0;
  const height = padding * 2 + headerExtra + lines.length * lineHeight + 24;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Subtle top accent border
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, 4);

  const renderLines = (startY: number) => {
    ctx.fillStyle = '#0f172a';
    ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
    ctx.textBaseline = 'top';
    lines.forEach((line, idx) => {
      ctx.fillText(line, padding, startY + idx * lineHeight);
    });

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `ticket-${sale.ticketNumber}.png`;
    a.click();
  };

  if (settings.ticket.showLogo && settings.ticket.logoDataUrl) {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(120 / img.width, 48 / img.height);
      const drawW = img.width * ratio;
      const drawH = img.height * ratio;
      ctx.drawImage(img, (width - drawW) / 2, padding, drawW, drawH);
      renderLines(padding + headerExtra);
    };
    img.onerror = () => renderLines(padding);
    img.src = settings.ticket.logoDataUrl;
  } else {
    renderLines(padding);
  }
}
