import type { Sale, StoreSettings } from '../types';
import {
  formatDateTime,
  formatMoney,
  formatQuantity,
  getLineDiscount,
  getLineTotal,
  getPaymentMethodLabel,
} from '../utils/format';

interface ThermalReceiptProps {
  sale: Sale;
  settings: StoreSettings;
  className?: string;
  forPrint?: boolean;
}

function BarcodeSvg({ value }: { value: string }) {
  // Deterministic visual Code-128-style bars generated from ticket number
  const bars: { x: number; w: number }[] = [];
  let x = 4;
  const seed = value || 'EM1001';
  for (let i = 0; i < seed.length; i++) {
    const code = seed.charCodeAt(i);
    for (let b = 0; b < 4; b++) {
      const w = ((code >> b) & 1) ? 2.6 : 1.3;
      const gap = ((code >> (b + 2)) & 1) ? 2.2 : 1.2;
      bars.push({ x, w });
      x += w + gap;
    }
  }
  const viewW = Math.max(120, x + 4);
  return (
    <svg
      viewBox={`0 0 ${viewW} 40`}
      className="mx-auto h-10 w-full max-w-[200px]"
      role="img"
      aria-label={`Código de ticket ${value}`}
    >
      {bars.map((bar, i) => (
        <rect key={i} x={bar.x} y={2} width={bar.w} height={34} fill="#000000" />
      ))}
    </svg>
  );
}

function QrSvg({ value }: { value: string }) {
  // Clean deterministic 13x13 QR-style verification matrix
  const size = 13;
  const cells: boolean[][] = [];
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let r = 0; r < size; r++) {
    cells[r] = [];
    for (let c = 0; c < size; c++) {
      const isCorner =
        (r < 4 && c < 4) || (r < 4 && c >= size - 4) || (r >= size - 4 && c < 4);
      if (isCorner) {
        const rr = r >= size - 4 ? r - (size - 4) : r;
        const cc = c >= size - 4 ? c - (size - 4) : c;
        cells[r][c] = rr === 0 || rr === 3 || cc === 0 || cc === 3 || (rr === 1 && cc === 1);
      } else {
        hash = Math.imul(hash ^ (r * 31 + c), 2654435761);
        cells[r][c] = (hash & 1) === 1;
      }
    }
  }
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="mx-auto h-20 w-20"
      role="img"
      aria-label={`QR de ticket ${value}`}
    >
      {cells.map((row, r) =>
        row.map((on, c) =>
          on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#000000" /> : null
        )
      )}
    </svg>
  );
}

export function ThermalReceipt({ sale, settings, className = '', forPrint = false }: ThermalReceiptProps) {
  const t = settings.ticket;
  const is58 = t.paperWidth === '58mm';

  const dividerClass =
    t.dividerStyle === 'double'
      ? 'border-t-2 border-double border-black'
      : t.dividerStyle === 'dotted'
        ? 'border-t border-dotted border-black'
        : 'border-t border-dashed border-black';

  const fontSizeClass =
    t.fontSize === 'compact'
      ? 'text-[10px] leading-[1.35]'
      : t.fontSize === 'large'
        ? 'text-[13px] leading-[1.45]'
        : 'text-[11px] leading-[1.4]';

  const widthClass = forPrint
    ? 'w-full'
    : is58
      ? 'w-[240px] max-w-full'
      : 'w-[310px] max-w-full';

  return (
    <div
      className={`mx-auto bg-white text-black font-mono ${fontSizeClass} ${widthClass} ${
        forPrint ? 'p-1' : 'rounded-lg border border-slate-200 p-4 shadow-sm'
      } ${className}`}
    >
      {/* Header */}
      <div className="text-center">
        {t.showLogo && t.logoDataUrl && (
          <img
            src={t.logoDataUrl}
            alt="Logo del negocio"
            className="mx-auto mb-2 max-h-14 max-w-[140px] object-contain grayscale contrast-125"
          />
        )}
        {t.showStoreName && (
          <p className="text-[1.25em] font-bold tracking-tight uppercase">{settings.storeName}</p>
        )}
        {t.showTaxId && settings.taxId && <p>RIF/ID: {settings.taxId}</p>}
        {t.showAddress && settings.address && <p className="mt-0.5">{settings.address}</p>}
        {t.showPhone && settings.phone && <p>Tel: {settings.phone}</p>}
        {t.showEmail && settings.email && <p>{settings.email}</p>}
        {t.headerMessage && <p className="mt-1.5 italic">{t.headerMessage}</p>}
      </div>

      <div className={`my-2.5 ${dividerClass}`} />

      {/* Ticket Meta */}
      <div className="space-y-0.5">
        {t.ticketTitle && <p className="text-center font-bold">{t.ticketTitle}</p>}
        {sale.status === 'voided' && (
          <p className="my-1 border border-black py-0.5 text-center font-bold">
            *** VENTA ANULADA ***
          </p>
        )}
        {t.showTicketNumber && (
          <div className="flex justify-between">
            <span>Ticket:</span>
            <span className="font-bold">{sale.ticketNumber}</span>
          </div>
        )}
        {t.showDateTime && (
          <div className="flex justify-between gap-2">
            <span>Fecha:</span>
            <span className="text-right">{formatDateTime(sale.date)}</span>
          </div>
        )}
        {t.showCashier && (
          <div className="flex justify-between">
            <span>Cajero:</span>
            <span>{sale.cashierName}</span>
          </div>
        )}
        {t.showCustomer && sale.customerName && (
          <div className="flex justify-between gap-2">
            <span>Cliente:</span>
            <span className="text-right truncate">{sale.customerName}</span>
          </div>
        )}
        {t.showCustomer && sale.customerDoc && (
          <div className="flex justify-between">
            <span>CI/RIF:</span>
            <span>{sale.customerDoc}</span>
          </div>
        )}
      </div>

      <div className={`my-2.5 ${dividerClass}`} />

      {/* Items */}
      <div className="space-y-2">
        {sale.items.map((item) => {
          const lineTotal = getLineTotal(item);
          const lineDisc = getLineDiscount(item);
          return (
            <div key={item.id}>
              <div className="flex items-start justify-between gap-2">
                <span className="font-semibold break-words">
                  {formatQuantity(item.quantity, item.unit)}x {item.name}
                </span>
                <span className="shrink-0 font-bold tabular-nums">
                  {formatMoney(lineTotal, settings.primaryCurrency)}
                </span>
              </div>
              {(t.showSku || t.showUnitPrice) && (
                <p className="text-[0.9em] text-black/80">
                  {t.showSku && item.sku ? `${item.sku}` : ''}
                  {t.showSku && item.sku && t.showUnitPrice ? ' · ' : ''}
                  {t.showUnitPrice
                    ? `${formatMoney(item.unitPrice, settings.primaryCurrency)}/${item.unit === 'g' ? 'kg' : item.unit}`
                    : ''}
                </p>
              )}
              {t.showDiscounts && lineDisc > 0 && (
                <div className="flex justify-between text-[0.9em]">
                  <span>Desc. item</span>
                  <span>-{formatMoney(lineDisc, settings.primaryCurrency)}</span>
                </div>
              )}
              {t.showItemNotes && item.note && (
                <p className="text-[0.9em] italic">Nota: {item.note}</p>
              )}
            </div>
          );
        })}
      </div>

      <div className={`my-2.5 ${dividerClass}`} />

      {/* Totals */}
      <div className="space-y-0.5 tabular-nums">
        <div className="flex justify-between">
          <span>Subtotal:</span>
          <span>{formatMoney(sale.subtotal, settings.primaryCurrency)}</span>
        </div>
        {t.showDiscounts && sale.itemDiscounts > 0 && (
          <div className="flex justify-between">
            <span>Desc. items:</span>
            <span>-{formatMoney(sale.itemDiscounts, settings.primaryCurrency)}</span>
          </div>
        )}
        {t.showDiscounts && sale.globalDiscountAmount > 0 && (
          <div className="flex justify-between">
            <span>Desc. global:</span>
            <span>-{formatMoney(sale.globalDiscountAmount, settings.primaryCurrency)}</span>
          </div>
        )}
        {t.showTax && sale.taxRate > 0 && (
          <div className="flex justify-between">
            <span>Impuesto ({sale.taxRate}%):</span>
            <span>{formatMoney(sale.taxAmount, settings.primaryCurrency)}</span>
          </div>
        )}
        <div className="mt-1 flex justify-between text-[1.25em] font-bold">
          <span>TOTAL {settings.primaryCurrency}:</span>
          <span>{formatMoney(sale.total, settings.primaryCurrency)}</span>
        </div>
        {t.showSecondaryCurrency && (
          <div className="flex justify-between font-bold">
            <span>TOTAL {settings.secondaryCurrency}:</span>
            <span>{formatMoney(sale.totalSecondary, settings.secondaryCurrency)}</span>
          </div>
        )}
        {t.showExchangeRate && (
          <div className="flex justify-between text-[0.9em] text-black/80">
            <span>Tasa del día:</span>
            <span>
              1 {settings.primaryCurrency} = {sale.exchangeRate.toFixed(2)} {settings.secondaryCurrency}
            </span>
          </div>
        )}
      </div>

      {/* Payment details */}
      {t.showPaymentDetails && (
        <>
          <div className={`my-2.5 ${dividerClass}`} />
          <div className="space-y-0.5 tabular-nums">
            <div className="flex justify-between">
              <span>Método:</span>
              <span className="font-semibold">{getPaymentMethodLabel(sale.payment.method)}</span>
            </div>
            {sale.payment.method === 'mixto' &&
              sale.payment.splitMethod1 &&
              sale.payment.splitMethod2 && (
                <>
                  <div className="flex justify-between pl-2">
                    <span>{getPaymentMethodLabel(sale.payment.splitMethod1)}:</span>
                    <span>{formatMoney(sale.payment.splitAmount1 ?? 0, settings.primaryCurrency)}</span>
                  </div>
                  <div className="flex justify-between pl-2">
                    <span>{getPaymentMethodLabel(sale.payment.splitMethod2)}:</span>
                    <span>{formatMoney(sale.payment.splitAmount2 ?? 0, settings.primaryCurrency)}</span>
                  </div>
                </>
              )}
            {sale.payment.reference && (
              <div className="flex justify-between">
                <span>Ref:</span>
                <span>{sale.payment.reference}</span>
              </div>
            )}
            {sale.payment.method === 'efectivo' && sale.payment.receivedPrimary > 0 && (
              <>
                <div className="flex justify-between">
                  <span>Recibido:</span>
                  <span>
                    {formatMoney(
                      sale.payment.receivedInput,
                      sale.payment.receivedCurrency === 'secondary'
                        ? settings.secondaryCurrency
                        : settings.primaryCurrency
                    )}
                  </span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>Vuelto ({settings.primaryCurrency}):</span>
                  <span>{formatMoney(sale.payment.changePrimary, settings.primaryCurrency)}</span>
                </div>
                {t.showSecondaryCurrency && sale.payment.changeSecondary > 0 && (
                  <div className="flex justify-between">
                    <span>Vuelto ({settings.secondaryCurrency}):</span>
                    <span>{formatMoney(sale.payment.changeSecondary, settings.secondaryCurrency)}</span>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}

      {/* Codes */}
      {(t.showBarcode || t.showQrPlaceholder) && (
        <>
          <div className={`my-2.5 ${dividerClass}`} />
          <div className="space-y-2 text-center">
            {t.showBarcode && <BarcodeSvg value={sale.ticketNumber} />}
            {t.showQrPlaceholder && <QrSvg value={`${settings.storeName}|${sale.ticketNumber}|${sale.total}`} />}
          </div>
        </>
      )}

      {/* Footer */}
      {t.footerMessage && (
        <>
          <div className={`my-2.5 ${dividerClass}`} />
          <p className="text-center font-medium whitespace-pre-line">{t.footerMessage}</p>
        </>
      )}
    </div>
  );
}
