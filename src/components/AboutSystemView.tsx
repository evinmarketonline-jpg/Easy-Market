import {
  ArrowLeftRight,
  FileSpreadsheet,
  MessageCircle,
  Package,
  Phone,
  Printer,
  ScanBarcode,
  ShieldCheck,
  Store,
  WifiOff,
} from 'lucide-react';

const BENEFITS = [
  {
    Icon: ArrowLeftRight,
    title: 'Doble moneda automática',
    desc: 'Precios, carrito y tickets en moneda principal ($) y equivalente convertido (Bs.) según la tasa del día.',
  },
  {
    Icon: ScanBarcode,
    title: 'Escáner por cámara y pistola',
    desc: 'Lectura instantánea de códigos de barras desde la cámara del teléfono o con lectores USB/Bluetooth.',
  },
  {
    Icon: Printer,
    title: 'Tickets térmicos configurables',
    desc: 'Compatible con papel de 58mm y 80mm, impresión ESC/POS, envío por WhatsApp y descarga en PNG.',
  },
  {
    Icon: Package,
    title: 'Inventario inteligente',
    desc: 'Control de stock por unidad o peso (kg/g) con alertas visuales de inventario bajo o agotado.',
  },
  {
    Icon: FileSpreadsheet,
    title: 'Reportes financieros en Excel',
    desc: 'Exportación rápida de resúmenes diarios, semanales y mensuales listos para contabilidad.',
  },
  {
    Icon: ShieldCheck,
    title: 'Perfiles de acceso y seguridad',
    desc: 'Cuenta Admin protegida y 12 perfiles de usuario con restricciones sobre datos de la empresa y logo.',
  },
  {
    Icon: WifiOff,
    title: 'Instalable y modo offline',
    desc: 'Funciona como app instalable (PWA) en celulares y computadoras guardando los datos localmente.',
  },
];

export function AboutSystemContent({ compact = false }: { compact?: boolean }) {
  return (
    <div className="space-y-5">
      {/* Identity Card */}
      <div className="rounded-2xl border border-emerald-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white">
            <Store className="h-7 w-7" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Easy Market POS
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Sistema de Punto de Venta rápido, moderno y adaptable a celulares, tablets y computadoras, diseñado para agilizar las ventas, el control de inventario y la gestión diaria de comercios.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Creador del sistema
            </p>
            <p className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
              Felix Lucena
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Contacto y soporte
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">
              +58 414-4803062
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <a
            href="tel:+584144803062"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 sm:flex-none"
          >
            <Phone className="h-4 w-4" />
            <span>Llamar</span>
          </a>
          <a
            href="https://wa.me/584144803062?text=Hola%20Felix%2C%20quiero%20informaci%C3%B3n%20sobre%20Easy%20Market%20POS"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 dark:bg-indigo-600 dark:hover:bg-indigo-700 sm:flex-none"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Escribir por WhatsApp</span>
          </a>
          <a
            href="/GUIA_INSTALADOR_WINDOWS.txt"
            download="GUIA_INSTALADOR_WINDOWS.txt"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-200/90 bg-orange-50 px-4 text-sm font-semibold text-slate-800 transition hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 sm:flex-none"
          >
            <span>Guía Windows (.txt)</span>
          </a>
        </div>
      </div>

      {/* Benefits Summary */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
          Bondades principales del sistema
        </h3>
        <div className={`grid grid-cols-1 gap-3 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
          {BENEFITS.map(({ Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl border border-emerald-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Icon className="h-4 w-4" />
              </div>
              <h4 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">{title}</h4>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AboutSystemView() {
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-y-auto px-4 py-4 pb-24 lg:px-6 lg:py-6 lg:pb-6">
      <div className="mx-auto w-full max-w-5xl space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Acerca del Sistema
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Información del desarrollador, contacto y resumen de funcionalidades
          </p>
        </div>
        <AboutSystemContent />
      </div>
    </div>
  );
}
