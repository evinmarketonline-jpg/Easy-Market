import { useMemo, useRef, useState } from 'react';
import {
  Database,
  Download,
  ImagePlus,
  KeyRound,
  Lock,
  Moon,
  Printer,
  Receipt,
  RotateCcw,
  ScanBarcode,
  ShieldCheck,
  Store,
  Sun,
  Trash2,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import type {
  PaperWidth,
  PrinterConnectionMode,
  Sale,
  StoreSettings,
  TicketDivider,
  TicketFontSize,
  UserProfile,
} from '../types';
import {
  buildReceiptPlainText,
  isWebBluetoothSupported,
  isWebSerialSupported,
  printViaWebBluetooth,
  printViaWebSerial,
  triggerThermalBrowserPrint,
} from '../utils/printer';
import { exportFullBackup } from '../utils/storage';
import { playScanBeep } from '../utils/audio';
import { PWAInstallButton } from './PWAInstallButton';
import { ThermalReceipt } from './ThermalReceipt';

interface SettingsViewProps {
  settings: StoreSettings;
  currentUser: UserProfile;
  users: UserProfile[];
  onUpdateSettings: (next: StoreSettings) => void;
  onUpdateUser: (updated: UserProfile) => void;
  onResetUserSlot: (slotId: string) => void;
  onImportBackup: (json: string) => void;
  onResetDemoData: () => void;
  onWipeDatabase: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

type SettingsTab = 'store' | 'users' | 'ticket' | 'scanner' | 'printer' | 'data';

const TABS: { id: SettingsTab; label: string; Icon: typeof Store }[] = [
  { id: 'store', label: 'Datos y tasa', Icon: Store },
  { id: 'users', label: 'Usuarios', Icon: Users },
  { id: 'ticket', label: 'Ticket', Icon: Receipt },
  { id: 'scanner', label: 'Escáner', Icon: ScanBarcode },
  { id: 'printer', label: 'Impresora', Icon: Printer },
  { id: 'data', label: 'Respaldo', Icon: Database },
];

function ToggleRow({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={`flex min-h-[48px] items-center justify-between gap-3 py-1.5 ${
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
      }`}
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-900 dark:text-white">{label}</p>
        {description && (
          <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        disabled={disabled}
        aria-checked={checked}
        onClick={() => !disabled && onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </label>
  );
}

export function SettingsView({
  settings,
  currentUser,
  users,
  onUpdateSettings,
  onUpdateUser,
  onResetUserSlot,
  onImportBackup,
  onResetDemoData,
  onWipeDatabase,
  onNotify,
}: SettingsViewProps) {
  const isAdmin = currentUser.role === 'admin';
  const [tab, setTab] = useState<SettingsTab>('store');
  const [testScanInput, setTestScanInput] = useState('');
  const [lastTestScan, setLastTestScan] = useState('');

  // Admin database reset modal state
  const [showDbResetModal, setShowDbResetModal] = useState(false);
  const [dbResetAction, setDbResetAction] = useState<'wipe' | 'demo'>('demo');
  const [adminPinConfirm, setAdminPinConfirm] = useState('');
  const [dbResetError, setDbResetError] = useState('');

  // User editor modal state
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserPin, setEditUserPin] = useState('');

  const logoInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const adminRecord = users.find((u) => u.role === 'admin') ?? currentUser;

  const update = (patch: Partial<StoreSettings>) => {
    onUpdateSettings({ ...settings, ...patch });
  };

  const updateTicket = (patch: Partial<StoreSettings['ticket']>) => {
    onUpdateSettings({
      ...settings,
      ticket: { ...settings.ticket, ...patch },
    });
  };

  const updateScanner = (patch: Partial<StoreSettings['scanner']>) => {
    onUpdateSettings({
      ...settings,
      scanner: { ...settings.scanner, ...patch },
    });
  };

  const updatePrinter = (patch: Partial<StoreSettings['printer']>) => {
    onUpdateSettings({
      ...settings,
      printer: { ...settings.printer, ...patch },
    });
  };

  const sampleSale = useMemo<Sale>(
    () => ({
      id: 'preview',
      ticketNumber: `${settings.ticket.ticketPrefix}${settings.nextTicketSequence}`,
      date: new Date().toISOString(),
      items: [
        {
          id: 'p1',
          productId: 'prod-coffee',
          name: 'Café Molido Arábica 340g',
          sku: 'BEB-001',
          barcode: '7591234000011',
          unitPrice: 5.5,
          cost: 3.4,
          quantity: 1,
          unit: 'un',
          discountValue: 0,
          discountType: 'percent',
          note: 'Molienda media',
          category: 'bebidas',
        },
        {
          id: 'p2',
          productId: 'prod-avocado',
          name: 'Aguacate Hass Selección',
          sku: 'COM-002',
          barcode: '2000000000042',
          unitPrice: 4.8,
          cost: 3.1,
          quantity: 0.75,
          unit: 'kg',
          discountValue: 10,
          discountType: 'percent',
          note: '',
          category: 'comida',
        },
      ],
      subtotal: 9.1,
      itemDiscounts: 0.36,
      globalDiscountValue: 0,
      globalDiscountType: 'fixed',
      globalDiscountAmount: 0,
      taxRate: settings.taxRate,
      taxAmount:
        settings.taxRate > 0
          ? settings.taxIncludedInPrice
            ? Math.round((8.74 - 8.74 / (1 + settings.taxRate / 100)) * 100) / 100
            : Math.round(8.74 * (settings.taxRate / 100) * 100) / 100
          : 0,
      total:
        settings.taxRate > 0 && !settings.taxIncludedInPrice
          ? Math.round(8.74 * (1 + settings.taxRate / 100) * 100) / 100
          : 8.74,
      totalSecondary:
        Math.round(
          (settings.taxRate > 0 && !settings.taxIncludedInPrice
            ? 8.74 * (1 + settings.taxRate / 100)
            : 8.74) *
            settings.exchangeRate *
            100
        ) / 100,
      exchangeRate: settings.exchangeRate,
      estimatedProfit: 3.01,
      payment: {
        method: 'efectivo',
        amountPrimary: 8.74,
        receivedPrimary: 10,
        receivedCurrency: 'primary',
        receivedInput: 10,
        changePrimary: 1.26,
        changeSecondary: Math.round(1.26 * settings.exchangeRate * 100) / 100,
      },
      customerName: 'Cliente Ejemplo',
      customerDoc: 'V-18452901',
      cashierName: currentUser.name,
      status: 'completed',
    }),
    [settings, currentUser.name]
  );

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) return;
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_000_000) {
      onNotify('El logo debe pesar menos de 1 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateTicket({ logoDataUrl: reader.result, showLogo: true });
        onNotify('Logo actualizado correctamente.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmDbReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (adminPinConfirm !== adminRecord.pin) {
      setDbResetError('Clave de administrador incorrecta.');
      return;
    }
    if (dbResetAction === 'wipe') {
      onWipeDatabase();
      onNotify('Base de datos reiniciada en cero.');
    } else {
      onResetDemoData();
      onNotify('Base de datos restablecida con datos de ejemplo.');
    }
    setAdminPinConfirm('');
    setDbResetError('');
    setShowDbResetModal(false);
  };

  const openEditUserModal = (user: UserProfile) => {
    setEditingUser(user);
    setEditUserName(user.name);
    setEditUserPin(user.pin);
  };

  const handleSaveUserEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const cleanName = editUserName.trim();
    const cleanPin = editUserPin.trim();
    if (cleanName.length < 2) {
      onNotify('El nombre debe tener al menos 2 caracteres.', 'error');
      return;
    }
    if (cleanPin.length < 3) {
      onNotify('La clave debe tener al menos 3 caracteres o dígitos.', 'error');
      return;
    }
    onUpdateUser({
      ...editingUser,
      name: cleanName,
      pin: cleanPin,
      configured: true,
    });
    setEditingUser(null);
    onNotify('Perfil de usuario actualizado.');
  };

  const handleExport = () => {
    const blob = new Blob([exportFullBackup()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `easy-market-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Respaldo JSON descargado.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBackup(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleTestPrint = async () => {
    const text = buildReceiptPlainText(sampleSale, settings);
    if (settings.printer.mode === 'serial') {
      try {
        await printViaWebSerial(text, settings);
        onNotify('Ticket de prueba enviado por USB.');
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Error al imprimir por USB.', 'error');
      }
      return;
    }
    if (settings.printer.mode === 'bluetooth') {
      try {
        await printViaWebBluetooth(text, settings);
        onNotify('Ticket de prueba enviado por Bluetooth.');
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Error al imprimir por Bluetooth.', 'error');
      }
      return;
    }
    triggerThermalBrowserPrint(settings);
  };

  const serialSupported = isWebSerialSupported();
  const bluetoothSupported = isWebBluetoothSupported();

  const sortedUsers = useMemo(() => {
    return [...users].sort((a, b) => {
      if (a.role === 'admin') return -1;
      if (b.role === 'admin') return 1;
      return (a.slot ?? 0) - (b.slot ?? 0);
    });
  }, [users]);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-y-auto px-4 py-4 pb-24 lg:px-6 lg:py-6 lg:pb-6">
      <div className="mx-auto w-full max-w-6xl space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Configuración</h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Sesión activa: <span className="font-semibold text-slate-700 dark:text-slate-200">{currentUser.name}</span> ·{' '}
              {isAdmin ? 'Administrador' : 'Usuario estándar'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => update({ darkMode: !settings.darkMode })}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-200/90 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {settings.darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-600" />}
            <span>{settings.darkMode ? 'Modo claro' : 'Modo oscuro'}</span>
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex gap-1.5 overflow-x-auto hide-scrollbar rounded-2xl bg-orange-100/75 border border-emerald-200/80 p-1.5 dark:border-slate-700 dark:bg-slate-800">
          {TABS.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* STORE, LOGO, DB RESET & EXCHANGE RATE TAB */}
        {tab === 'store' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Datos de la empresa y logo (RESTRICTED TO ADMIN) */}
            <section className="space-y-4 rounded-2xl border border-emerald-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Datos de la empresa y logo
                </h2>
                {!isAdmin && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    <Lock className="h-3.5 w-3.5" /> Restringido
                  </span>
                )}
              </div>

              {!isAdmin ? (
                <div className="rounded-2xl border border-dashed border-emerald-300/80 bg-orange-50 p-6 text-center dark:border-slate-700 dark:bg-slate-800/40">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
                    <Lock className="h-6 w-6" />
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                    Acceso exclusivo del Administrador
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Tu perfil ({currentUser.name}) no tiene permisos para modificar los datos de la empresa, cambiar el logo ni reiniciar la base de datos. Inicia sesión con el perfil <strong>Admin</strong>.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Logo Uploader */}
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200/90 bg-orange-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                    {settings.ticket.logoDataUrl ? (
                      <img
                        src={settings.ticket.logoDataUrl}
                        alt="Logo de la empresa"
                        className="h-14 w-14 rounded-xl bg-white object-contain p-1 border border-emerald-200/90"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-white text-slate-400 border border-emerald-200/90 dark:bg-slate-900 dark:border-slate-700">
                        <ImagePlus className="h-6 w-6" />
                      </div>
                    )}
                    <div className="min-w-[140px] flex-1">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Logo de la empresa
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Se mostrará en el encabezado de tus tickets
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="min-h-[40px] rounded-xl border border-emerald-200/90 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-emerald-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {settings.ticket.logoDataUrl ? 'Cambiar logo' : 'Subir logo'}
                      </button>
                      {settings.ticket.logoDataUrl && (
                        <button
                          type="button"
                          onClick={() => updateTicket({ logoDataUrl: '' })}
                          className="min-h-[40px] rounded-xl px-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                        Nombre de la tienda
                      </label>
                      <input
                        type="text"
                        value={settings.storeName}
                        onChange={(e) => update({ storeName: e.target.value })}
                        className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                          RIF / ID fiscal
                        </label>
                        <input
                          type="text"
                          value={settings.taxId}
                          onChange={(e) => update({ taxId: e.target.value })}
                          className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                          Caja / Sucursal
                        </label>
                        <input
                          type="text"
                          value={settings.cashierName}
                          onChange={(e) => update({ cashierName: e.target.value })}
                          className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                        Dirección
                      </label>
                      <input
                        type="text"
                        value={settings.address}
                        onChange={(e) => update({ address: e.target.value })}
                        className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                          Teléfono
                        </label>
                        <input
                          type="tel"
                          value={settings.phone}
                          onChange={(e) => update({ phone: e.target.value })}
                          className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                          Email
                        </label>
                        <input
                          type="email"
                          value={settings.email}
                          onChange={(e) => update({ email: e.target.value })}
                          className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Admin-only Database Reset Button inside Company Data & Logo */}
                  <div className="border-t border-emerald-200/90 pt-4 dark:border-slate-800">
                    <div className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/60 dark:bg-rose-950/30 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm font-bold text-rose-900 dark:text-rose-200">
                          Reinicio de base de datos
                        </p>
                        <p className="text-xs text-rose-700/90 dark:text-rose-300/80">
                          Acción exclusiva del administrador con clave de confirmación.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAdminPinConfirm('');
                          setDbResetError('');
                          setDbResetAction('demo');
                          setShowDbResetModal(true);
                        }}
                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white transition hover:bg-rose-700"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>Reiniciar base de datos</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Moneda, tasa del día e impuestos */}
            <section className="space-y-4 rounded-2xl border border-emerald-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Moneda, tasa del día e impuestos
              </h2>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <label className="mb-1.5 block text-xs font-bold text-emerald-900 dark:text-emerald-300">
                  Tasa de cambio del día (1 {settings.primaryCurrency} en {settings.secondaryCurrency})
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={settings.exchangeRate}
                  onChange={(e) =>
                    update({ exchangeRate: Math.max(0.01, parseFloat(e.target.value) || 0.01) })
                  }
                  className="min-h-[50px] w-full rounded-xl border border-emerald-300 bg-white px-4 font-mono text-2xl font-bold tabular-nums text-slate-900 outline-none focus:border-emerald-600 dark:border-emerald-800 dark:bg-slate-900 dark:text-white"
                />
                <p className="mt-1.5 font-mono text-xs text-emerald-800 dark:text-emerald-400">
                  Referencia: {settings.primaryCurrency} 10.00 = {settings.secondaryCurrency}{' '}
                  {(settings.exchangeRate * 10).toFixed(2)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Moneda principal
                  </label>
                  <input
                    type="text"
                    value={settings.primaryCurrency}
                    onChange={(e) => update({ primaryCurrency: e.target.value || '$' })}
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Moneda secundaria
                  </label>
                  <input
                    type="text"
                    value={settings.secondaryCurrency}
                    onChange={(e) => update({ secondaryCurrency: e.target.value || 'Bs.' })}
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <ToggleRow
                label="Mostrar equivalente convertido"
                description={`Muestra precios y totales en ${settings.secondaryCurrency} en caja y carrito`}
                checked={settings.showSecondaryCurrency}
                onChange={(v) => update({ showSecondaryCurrency: v })}
              />

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Impuesto / IVA (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    step="0.5"
                    value={settings.taxRate}
                    onChange={(e) => update({ taxRate: Math.max(0, parseFloat(e.target.value) || 0) })}
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <ToggleRow
                    label="Incluido en precio"
                    checked={settings.taxIncludedInPrice}
                    onChange={(v) => update({ taxIncludedInPrice: v })}
                  />
                </div>
              </div>

              <div className="border-t border-emerald-200/80 pt-3 dark:border-slate-800 space-y-1">
                <ToggleRow
                  label="Cierre diario automático"
                  description="Registra el cierre de días anteriores al abrir el sistema en una nueva fecha"
                  checked={settings.autoDailyClosing}
                  onChange={(v) => update({ autoDailyClosing: v })}
                />
                <ToggleRow
                  label="Modo PC de bajos recursos (Lite)"
                  description="Desactiva animaciones y desenfoques para equipos antiguos (Windows 7/8 o poca RAM)"
                  checked={settings.lowResourceMode}
                  onChange={(v) => update({ lowResourceMode: v })}
                />
              </div>
            </section>
          </div>
        )}

        {/* USERS & ACCESS PROFILES TAB */}
        {tab === 'users' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {isAdmin ? 'Gestión de perfiles (Admin + 12 usuarios)' : 'Mi perfil de acceso'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isAdmin
                      ? 'Personaliza el nombre y clave del administrador o de cualquiera de los 12 cupos.'
                      : 'Puedes actualizar tu nombre y clave personal. Los datos de la empresa están restringidos.'}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(isAdmin ? sortedUsers : [currentUser]).map((user) => (
                  <div
                    key={user.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200/90 bg-orange-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${
                            user.role === 'admin' ? 'bg-emerald-600' : 'bg-indigo-600'
                          }`}
                        >
                          {user.role === 'admin' ? (
                            <ShieldCheck className="h-5 w-5" />
                          ) : (
                            <User className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {user.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {user.role === 'admin'
                              ? 'Administrador · Acceso total'
                              : user.configured
                                ? `Usuario #${user.slot} · Configurado`
                                : `Usuario #${user.slot} · Libre`}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditUserModal(user)}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200/90 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>Editar nombre / clave</span>
                      </button>
                      {isAdmin && user.role === 'user' && user.configured && (
                        <button
                          type="button"
                          onClick={() => {
                            onResetUserSlot(user.id);
                            onNotify(`Cupo #${user.slot} liberado.`);
                          }}
                          title="Liberar cupo"
                          className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-xl border border-emerald-200/90 bg-white text-slate-400 hover:border-rose-300 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* FULLY CONFIGURABLE TICKET TAB */}
        {tab === 'ticket' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <section className="space-y-4 rounded-2xl border border-emerald-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Formato y textos del comprobante
                </h2>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Ancho papel
                    </label>
                    <select
                      value={settings.ticket.paperWidth}
                      onChange={(e) => updateTicket({ paperWidth: e.target.value as PaperWidth })}
                      className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-2.5 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="80mm">80mm</option>
                      <option value="58mm">58mm</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Fuente
                    </label>
                    <select
                      value={settings.ticket.fontSize}
                      onChange={(e) => updateTicket({ fontSize: e.target.value as TicketFontSize })}
                      className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-2.5 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="compact">Compacta</option>
                      <option value="normal">Normal</option>
                      <option value="large">Grande</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Separador
                    </label>
                    <select
                      value={settings.ticket.dividerStyle}
                      onChange={(e) => updateTicket({ dividerStyle: e.target.value as TicketDivider })}
                      className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-2.5 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="dashed">Guiones ---</option>
                      <option value="double">Doble ===</option>
                      <option value="dotted">Puntos ···</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Título del comprobante
                    </label>
                    <input
                      type="text"
                      value={settings.ticket.ticketTitle}
                      onChange={(e) => updateTicket({ ticketTitle: e.target.value })}
                      className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Prefijo
                    </label>
                    <input
                      type="text"
                      value={settings.ticket.ticketPrefix}
                      onChange={(e) => updateTicket({ ticketPrefix: e.target.value })}
                      className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>

                {/* Logo uploader locked for standard users */}
                {isAdmin ? (
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200/90 bg-orange-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                    {settings.ticket.logoDataUrl ? (
                      <img
                        src={settings.ticket.logoDataUrl}
                        alt="Logo"
                        className="h-12 w-12 rounded-lg bg-white object-contain p-1"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-white text-slate-400 dark:bg-slate-900">
                        <ImagePlus className="h-5 w-5" />
                      </div>
                    )}
                    <div className="flex-1 min-w-[140px]">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Logo en encabezado
                      </p>
                      <p className="text-[11px] text-slate-500">Se imprime en escala de grises</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="min-h-[38px] rounded-lg border border-emerald-200/90 bg-white px-3 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {settings.ticket.logoDataUrl ? 'Cambiar' : 'Subir logo'}
                      </button>
                      {settings.ticket.logoDataUrl && (
                        <button
                          type="button"
                          onClick={() => updateTicket({ logoDataUrl: '' })}
                          className="min-h-[38px] rounded-lg px-2.5 text-xs font-semibold text-rose-600"
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                    <Lock className="h-4 w-4 shrink-0" />
                    <span>El logo de la empresa solo puede ser modificado por el Administrador.</span>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Mensaje de encabezado
                  </label>
                  <input
                    type="text"
                    value={settings.ticket.headerMessage}
                    onChange={(e) => updateTicket({ headerMessage: e.target.value })}
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Mensaje al pie del ticket
                  </label>
                  <textarea
                    rows={2}
                    value={settings.ticket.footerMessage}
                    onChange={(e) => updateTicket({ footerMessage: e.target.value })}
                    className="w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </section>

              <section className="rounded-2xl border border-emerald-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-2 text-base font-bold text-slate-900 dark:text-white">
                  Campos visibles en el ticket
                </h2>
                <div className="grid grid-cols-1 gap-x-6 divide-y divide-emerald-100 dark:divide-slate-800 sm:grid-cols-2">
                  <ToggleRow label="Logo" disabled={!isAdmin} checked={settings.ticket.showLogo} onChange={(v) => updateTicket({ showLogo: v })} />
                  <ToggleRow label="Nombre del negocio" checked={settings.ticket.showStoreName} onChange={(v) => updateTicket({ showStoreName: v })} />
                  <ToggleRow label="RIF / ID fiscal" checked={settings.ticket.showTaxId} onChange={(v) => updateTicket({ showTaxId: v })} />
                  <ToggleRow label="Dirección" checked={settings.ticket.showAddress} onChange={(v) => updateTicket({ showAddress: v })} />
                  <ToggleRow label="Teléfono" checked={settings.ticket.showPhone} onChange={(v) => updateTicket({ showPhone: v })} />
                  <ToggleRow label="Correo electrónico" checked={settings.ticket.showEmail} onChange={(v) => updateTicket({ showEmail: v })} />
                  <ToggleRow label="Fecha y hora" checked={settings.ticket.showDateTime} onChange={(v) => updateTicket({ showDateTime: v })} />
                  <ToggleRow label="Número de ticket" checked={settings.ticket.showTicketNumber} onChange={(v) => updateTicket({ showTicketNumber: v })} />
                  <ToggleRow label="Nombre del cajero" checked={settings.ticket.showCashier} onChange={(v) => updateTicket({ showCashier: v })} />
                  <ToggleRow label="Datos del cliente" checked={settings.ticket.showCustomer} onChange={(v) => updateTicket({ showCustomer: v })} />
                  <ToggleRow label="Código SKU por ítem" checked={settings.ticket.showSku} onChange={(v) => updateTicket({ showSku: v })} />
                  <ToggleRow label="Precio unitario" checked={settings.ticket.showUnitPrice} onChange={(v) => updateTicket({ showUnitPrice: v })} />
                  <ToggleRow label="Notas de productos" checked={settings.ticket.showItemNotes} onChange={(v) => updateTicket({ showItemNotes: v })} />
                  <ToggleRow label="Desglose descuentos" checked={settings.ticket.showDiscounts} onChange={(v) => updateTicket({ showDiscounts: v })} />
                  <ToggleRow label="Impuesto / IVA" checked={settings.ticket.showTax} onChange={(v) => updateTicket({ showTax: v })} />
                  <ToggleRow label={`Total en ${settings.secondaryCurrency}`} checked={settings.ticket.showSecondaryCurrency} onChange={(v) => updateTicket({ showSecondaryCurrency: v })} />
                  <ToggleRow label="Tasa de cambio" checked={settings.ticket.showExchangeRate} onChange={(v) => updateTicket({ showExchangeRate: v })} />
                  <ToggleRow label="Detalle de pago y vuelto" checked={settings.ticket.showPaymentDetails} onChange={(v) => updateTicket({ showPaymentDetails: v })} />
                  <ToggleRow label="Código de barras" checked={settings.ticket.showBarcode} onChange={(v) => updateTicket({ showBarcode: v })} />
                  <ToggleRow label="Código QR" checked={settings.ticket.showQrPlaceholder} onChange={(v) => updateTicket({ showQrPlaceholder: v })} />
                </div>
              </section>
            </div>

            <div className="lg:col-span-5">
              <div className="sticky top-4 space-y-3 rounded-2xl border border-emerald-200/90 bg-emerald-50/70 p-4 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    Vista previa en vivo ({settings.ticket.paperWidth})
                  </p>
                  <button
                    type="button"
                    onClick={handleTestPrint}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-600"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Probar</span>
                  </button>
                </div>
                <ThermalReceipt sale={sampleSale} settings={settings} />
              </div>
            </div>
          </div>
        )}

        {/* BARCODE SCANNER CONFIG TAB */}
        {tab === 'scanner' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="space-y-2 rounded-2xl border border-emerald-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-2 text-base font-bold text-slate-900 dark:text-white">
                Lectura de código de barras
              </h2>
              <ToggleRow
                label="Pistola lectora USB / Bluetooth"
                description="Detecta automáticamente ráfagas de teclado terminadas en Enter"
                checked={settings.scanner.enableHardwareScanner}
                onChange={(v) => updateScanner({ enableHardwareScanner: v })}
              />
              <ToggleRow
                label="Botón de escáner con cámara"
                description="Muestra el acceso directo de cámara en la barra de búsqueda"
                checked={settings.scanner.enableCameraButton}
                onChange={(v) => updateScanner({ enableCameraButton: v })}
              />
              <ToggleRow
                label="Agregar automáticamente al carrito"
                description="Al escanear un código existente se suma directo al ticket"
                checked={settings.scanner.autoAddToCart}
                onChange={(v) => updateScanner({ autoAddToCart: v })}
              />
              <ToggleRow
                label="Escaneo continuo con cámara"
                description="Mantiene la cámara abierta para escanear varios productos seguidos"
                checked={settings.scanner.continuousScan}
                onChange={(v) => updateScanner({ continuousScan: v })}
              />
              <ToggleRow
                label="Sonido beep al escanear"
                checked={settings.scanner.beepOnScan}
                onChange={(v) => updateScanner({ beepOnScan: v })}
              />
            </section>

            <section className="space-y-4 rounded-2xl border border-emerald-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Ajustes y probador en vivo
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Cámara preferida
                  </label>
                  <select
                    value={settings.scanner.preferredCamera}
                    onChange={(e) =>
                      updateScanner({ preferredCamera: e.target.value as 'environment' | 'user' })
                    }
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="environment">Trasera (principal)</option>
                    <option value="user">Frontal</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Sensibilidad pistola (ms)
                  </label>
                  <input
                    type="number"
                    min="30"
                    max="200"
                    step="5"
                    value={settings.scanner.hardwareTimeoutMs}
                    onChange={(e) =>
                      updateScanner({ hardwareTimeoutMs: Math.max(30, parseInt(e.target.value, 10) || 65) })
                    }
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <span>Volumen beep</span>
                  <span className="font-mono">{Math.round(settings.scanner.beepVolume * 100)}%</span>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.05"
                    value={settings.scanner.beepVolume}
                    onChange={(e) => updateScanner({ beepVolume: parseFloat(e.target.value) })}
                    className="flex-1 accent-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => playScanBeep(settings.scanner.beepVolume)}
                    className="min-h-[38px] rounded-lg border border-emerald-200/90 px-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                  >
                    Probar beep
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200/90 bg-orange-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/50">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Probador de pistola lectora
                </label>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!testScanInput.trim()) return;
                    setLastTestScan(testScanInput.trim());
                    if (settings.scanner.beepOnScan) playScanBeep(settings.scanner.beepVolume);
                    setTestScanInput('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={testScanInput}
                    onChange={(e) => setTestScanInput(e.target.value)}
                    placeholder="Enfoca aquí y dispara el lector..."
                    className="min-h-[42px] flex-1 rounded-xl border border-emerald-200/90 bg-white px-3 font-mono text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white"
                  >
                    Probar
                  </button>
                </form>
                {lastTestScan && (
                  <p className="mt-2 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    Código recibido: {lastTestScan}
                  </p>
                )}
              </div>
            </section>
          </div>
        )}

        {/* THERMAL PRINTER CONFIG TAB */}
        {tab === 'printer' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="space-y-4 rounded-2xl border border-emerald-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Conexión con impresora térmica
              </h2>

              <div className="space-y-2.5">
                {(
                  [
                    {
                      id: 'browser',
                      title: 'Impresión del sistema (80mm / 58mm)',
                      desc: 'Compatible con cualquier impresora instalada en Windows, macOS, Android o iOS.',
                      ok: true,
                    },
                    {
                      id: 'serial',
                      title: 'USB directo (Web Serial · ESC/POS)',
                      desc: serialSupported
                        ? 'Compatible en este navegador para enviar comandos ESC/POS directos.'
                        : 'Requiere Chrome o Edge en computadora de escritorio.',
                      ok: serialSupported,
                    },
                    {
                      id: 'bluetooth',
                      title: 'Bluetooth portátil (Web Bluetooth · ESC/POS)',
                      desc: bluetoothSupported
                        ? 'Compatible con mini-impresoras térmicas Bluetooth 58mm/80mm.'
                        : 'Tu navegador no expone Web Bluetooth; usa impresión del sistema.',
                      ok: bluetoothSupported,
                    },
                  ] as { id: PrinterConnectionMode; title: string; desc: string; ok: boolean }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePrinter({ mode: opt.id })}
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition ${
                      settings.printer.mode === opt.id
                        ? 'border-emerald-600 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/40'
                        : 'border-emerald-200/90 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/40'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{opt.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{opt.desc}</p>
                    </div>
                    <span
                      className={`mt-0.5 shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        opt.ok
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300'
                      }`}
                    >
                      {opt.ok ? 'Disponible' : 'Limitado'}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-emerald-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Opciones de impresión y corte
              </h2>

              <ToggleRow
                label="Imprimir automáticamente al cobrar"
                checked={settings.ticket.autoPrintAfterSale}
                onChange={(v) => updateTicket({ autoPrintAfterSale: v })}
              />
              <ToggleRow
                label="Corte automático de papel (ESC/POS)"
                checked={settings.printer.cutPaper}
                onChange={(v) => updatePrinter({ cutPaper: v })}
              />
              <ToggleRow
                label="Abrir gaveta de dinero (RJ11)"
                checked={settings.printer.openDrawer}
                onChange={(v) => updatePrinter({ openDrawer: v })}
              />

              <div className="grid grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Copias
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="3"
                    value={settings.ticket.copies}
                    onChange={(e) =>
                      updateTicket({ copies: Math.max(1, Math.min(3, parseInt(e.target.value, 10) || 1)) })
                    }
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Líneas finales
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={settings.printer.feedLines}
                    onChange={(e) =>
                      updatePrinter({ feedLines: Math.max(1, Math.min(10, parseInt(e.target.value, 10) || 3)) })
                    }
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Baudios USB
                  </label>
                  <select
                    value={settings.printer.baudRate}
                    onChange={(e) => updatePrinter({ baudRate: parseInt(e.target.value, 10) })}
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value={9600}>9600</option>
                    <option value={19200}>19200</option>
                    <option value={38400}>38400</option>
                    <option value={115200}>115200</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={handleTestPrint}
                className="mt-2 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <Printer className="h-4 w-4" />
                <span>Imprimir ticket de prueba</span>
              </button>
            </section>
          </div>
        )}

        {/* BACKUP TAB */}
        {tab === 'data' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="space-y-4 rounded-2xl border border-emerald-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Respaldo local (LocalStorage)
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Todos tus productos, ventas, cierres de caja, usuarios y configuración se guardan automáticamente en este dispositivo.
              </p>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700"
                >
                  <Download className="h-4 w-4" />
                  <span>Exportar respaldo</span>
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-emerald-200/90 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <Upload className="h-4 w-4" />
                  <span>Importar JSON</span>
                </button>
              </div>
              {!isAdmin && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  Solo el Administrador puede importar respaldos o reiniciar la base de datos.
                </p>
              )}
              <div className="pt-2">
                <PWAInstallButton className="w-full" />
              </div>
            </section>

            <section className="space-y-4 rounded-2xl border border-emerald-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Instalador para Windows (7, 8, 10 y 11)
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Descarga la guía paso a paso en formato <span className="font-mono font-semibold">.txt</span> con las instrucciones para generar el instalador <span className="font-mono font-semibold">.exe</span> optimizado para equipos de bajos recursos y almacenamiento local en disco.
              </p>
              <a
                href="/GUIA_INSTALADOR_WINDOWS.txt"
                download="GUIA_INSTALADOR_WINDOWS.txt"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" />
                <span>Descargar guía Windows (.txt)</span>
              </a>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Incluye scripts <span className="font-mono">.bat</span> listos para Windows 10/11, Windows 7/8 y modo local ligero.
              </p>
            </section>
          </div>
        )}
      </div>

      {/* Admin Database Reset Verification Modal */}
      {showDbResetModal && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4">
          <form
            onSubmit={handleConfirmDbReset}
            className="animate-modal-in w-full max-w-md rounded-t-3xl border border-emerald-200/90 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Reiniciar base de datos
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Confirma con tu clave de Administrador para continuar.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDbResetModal(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-50 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => setDbResetAction('demo')}
                className={`w-full rounded-xl border p-3.5 text-left transition ${
                  dbResetAction === 'demo'
                    ? 'border-rose-600 bg-rose-50 dark:border-rose-500 dark:bg-rose-950/40'
                    : 'border-emerald-200/90 dark:border-slate-700'
                }`}
              >
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Restablecer datos de prueba
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Carga nuevamente los 10 productos y 3 ventas de ejemplo.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setDbResetAction('wipe')}
                className={`w-full rounded-xl border p-3.5 text-left transition ${
                  dbResetAction === 'wipe'
                    ? 'border-rose-600 bg-rose-50 dark:border-rose-500 dark:bg-rose-950/40'
                    : 'border-emerald-200/90 dark:border-slate-700'
                }`}
              >
                <p className="text-sm font-bold text-rose-700 dark:text-rose-300">
                  Vaciar base de datos (iniciar en cero)
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Elimina todos los productos, ventas y cierres de caja para empezar desde cero.
                </p>
              </button>
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Clave del Administrador ({adminRecord.name})
              </label>
              <input
                type="password"
                required
                autoFocus
                value={adminPinConfirm}
                onChange={(e) => {
                  setDbResetError('');
                  setAdminPinConfirm(e.target.value);
                }}
                placeholder="Ingresa la clave de administrador"
                className="min-h-[46px] w-full rounded-xl border border-emerald-300/80 bg-orange-50 px-3.5 font-mono text-base font-bold text-slate-900 outline-none focus:border-rose-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              {dbResetError && (
                <p className="mt-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {dbResetError}
                </p>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5 pb-safe">
              <button
                type="button"
                onClick={() => setShowDbResetModal(false)}
                className="min-h-[46px] rounded-xl border border-emerald-200/90 bg-white text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[46px] rounded-xl bg-rose-600 text-sm font-bold text-white hover:bg-rose-700"
              >
                Confirmar reinicio
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4">
          <form
            onSubmit={handleSaveUserEdit}
            className="animate-modal-in w-full max-w-sm rounded-t-3xl border border-emerald-200/90 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingUser.role === 'admin' ? 'Editar perfil Admin' : `Editar Usuario #${editingUser.slot}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-50 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 pb-safe">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Nombre de acceso
                </label>
                <input
                  type="text"
                  required
                  value={editUserName}
                  onChange={(e) => setEditUserName(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Clave de acceso
                </label>
                <input
                  type="text"
                  required
                  value={editUserPin}
                  onChange={(e) => setEditUserPin(e.target.value)}
                  placeholder="Mínimo 3 caracteres"
                  className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-base font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="min-h-[46px] rounded-xl border border-emerald-200/90 bg-white text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[46px] rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700"
                >
                  Guardar
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
