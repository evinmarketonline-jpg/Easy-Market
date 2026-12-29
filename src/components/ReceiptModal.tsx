import { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  MessageCircle,
  Printer,
  X,
} from 'lucide-react';
import type { Sale, StoreSettings } from '../types';
import {
  buildReceiptPlainText,
  buildWhatsAppUrl,
  downloadReceiptPng,
  printViaWebBluetooth,
  printViaWebSerial,
  triggerThermalBrowserPrint,
} from '../utils/printer';
import { ThermalReceipt } from './ThermalReceipt';

interface ReceiptModalProps {
  sale: Sale;
  settings: StoreSettings;
  isNewSale?: boolean;
  onClose: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function ReceiptModal({
  sale,
  settings,
  isNewSale = false,
  onClose,
  onNotify,
}: ReceiptModalProps) {
  const [printing, setPrinting] = useState(false);

  const handlePrint = async () => {
    const mode = settings.printer.mode;
    const text = buildReceiptPlainText(sale, settings);

    if (mode === 'serial') {
      try {
        setPrinting(true);
        for (let i = 0; i < Math.max(1, settings.ticket.copies); i++) {
          await printViaWebSerial(text, settings);
        }
        onNotify('Ticket enviado a la impresora USB (ESC/POS).');
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Error al imprimir por USB.', 'error');
      } finally {
        setPrinting(false);
      }
      return;
    }

    if (mode === 'bluetooth') {
      try {
        setPrinting(true);
        for (let i = 0; i < Math.max(1, settings.ticket.copies); i++) {
          await printViaWebBluetooth(text, settings);
        }
        onNotify('Ticket enviado por Bluetooth.');
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Error al imprimir por Bluetooth.', 'error');
      } finally {
        setPrinting(false);
      }
      return;
    }

    triggerThermalBrowserPrint(settings);
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(buildReceiptPlainText(sale, settings));
      onNotify('Comprobante copiado al portapapeles.');
    } catch {
      onNotify('No se pudo copiar el texto.', 'error');
    }
  };

  const handleWhatsApp = () => {
    const url = buildWhatsAppUrl(sale, settings);
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  };

  const handleDownload = () => {
    downloadReceiptPng(sale, settings);
    onNotify('Imagen del ticket descargada.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="animate-modal-in flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-2xl border border-emerald-200/90 dark:border-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-emerald-200/90 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            {isNewSale && (
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            )}
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {isNewSale ? 'Venta completada' : `Ticket ${sale.ticketNumber}`}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Formato térmico {settings.ticket.paperWidth} · {settings.printer.mode === 'browser' ? 'Impresión del sistema' : settings.printer.mode === 'serial' ? 'USB ESC/POS' : 'Bluetooth ESC/POS'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar recibo"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-50 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Receipt preview canvas */}
        <div className="flex-1 overflow-y-auto bg-emerald-50/70 p-5 dark:bg-slate-950">
          <ThermalReceipt sale={sale} settings={settings} />
        </div>

        {/* Actions */}
        <div className="space-y-2.5 border-t border-emerald-200/90 bg-white px-5 py-4 pb-safe dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={printing}
              onClick={handlePrint}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white transition hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              <span>{printing ? 'Imprimiendo...' : `Imprimir (${settings.ticket.paperWidth})`}</span>
            </button>
            <button
              type="button"
              onClick={handleWhatsApp}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700 dark:bg-indigo-600 dark:hover:bg-indigo-700"
            >
              <MessageCircle className="h-4 w-4" />
              <span>WhatsApp</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200/90 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-4 w-4" />
              <span>PNG</span>
            </button>
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200/90 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Copy className="h-4 w-4" />
              <span>Copiar</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-emerald-50/70 px-3 text-xs font-bold text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-white"
            >
              {isNewSale ? 'Nueva venta' : 'Cerrar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
