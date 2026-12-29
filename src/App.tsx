import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Info,
  LogOut,
  Moon,
  Package,
  Power,
  Settings,
  ShoppingCart,
  Sun,
} from 'lucide-react';
import type {
  AppView,
  CartItem,
  CashClosing,
  DiscountType,
  PaymentBreakdown,
  Product,
  Sale,
  StoreSettings,
  UserProfile,
} from './types';
import { AboutSystemView } from './components/AboutSystemView';
import { BarcodeScannerModal } from './components/BarcodeScannerModal';
import { CheckoutModal } from './components/CheckoutModal';
import { ExchangeRateModal } from './components/ExchangeRateModal';
import { ExitConfirmModal } from './components/ExitConfirmModal';
import { InventoryView } from './components/InventoryView';
import { LoginScreen } from './components/LoginScreen';
import { POSTerminalView } from './components/POSTerminalView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ReceiptModal } from './components/ReceiptModal';
import { SalesDashboardView } from './components/SalesDashboardView';
import { SettingsView } from './components/SettingsView';
import { ThermalReceipt } from './components/ThermalReceipt';
import { WeightNumpadModal } from './components/WeightNumpadModal';
import { useHardwareScanner } from './hooks/useHardwareScanner';
import { playErrorBeep, playScanBeep, playSuccessChime } from './utils/audio';
import {
  buildMissingDailyClosings,
  getDayKey,
  getDesktopBridge,
} from './utils/dailyClosing';
import { calculateCartTotals, roundQty } from './utils/format';
import { triggerThermalBrowserPrint } from './utils/printer';
import {
  loadClosings,
  loadProducts,
  loadSales,
  loadSessionUserId,
  loadSettings,
  loadUsers,
  resetAllDemoData,
  saveClosings,
  saveProducts,
  saveSales,
  saveSessionUserId,
  saveSettings,
  saveUsers,
  wipeDatabaseToZero,
} from './utils/storage';

const NAV_ITEMS: { id: AppView; label: string; Icon: typeof ShoppingCart }[] = [
  { id: 'pos', label: 'Caja', Icon: ShoppingCart },
  { id: 'inventory', label: 'Inventario', Icon: Package },
  { id: 'sales', label: 'Ventas', Icon: BarChart3 },
  { id: 'settings', label: 'Ajustes', Icon: Settings },
  { id: 'about', label: 'Acerca', Icon: Info },
];

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error';
}

export default function App() {
  const [view, setView] = useState<AppView>('pos');
  const [products, setProducts] = useState<Product[]>(() => loadProducts());
  const [sales, setSales] = useState<Sale[]>(() => loadSales());
  const [settings, setSettings] = useState<StoreSettings>(() => loadSettings());
  const [closings, setClosings] = useState<CashClosing[]>(() => loadClosings());
  const [users, setUsers] = useState<UserProfile[]>(() => loadUsers());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => loadSessionUserId());
  const [appClosed, setAppClosed] = useState(false);

  const currentUser = users.find((u) => u.id === currentUserId) ?? null;

  // Cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [globalDiscountValue, setGlobalDiscountValue] = useState(0);
  const [globalDiscountType, setGlobalDiscountType] = useState<DiscountType>('percent');

  // Modals
  const [weightProduct, setWeightProduct] = useState<{
    product: Product;
    lineId?: string;
    initialQty?: number;
  } | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [receiptSale, setReceiptSale] = useState<{ sale: Sale; isNew: boolean } | null>(null);
  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [printSale, setPrintSale] = useState<Sale | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 2800);
  }, []);

  // Sync dark mode and low-resource (lite) mode classes on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.darkMode);
  }, [settings.darkMode]);

  useEffect(() => {
    document.documentElement.classList.toggle('lite-mode', settings.lowResourceMode);
  }, [settings.lowResourceMode]);

  // Hydrate from real local disk file when running as Windows Electron app
  useEffect(() => {
    const desktop = getDesktopBridge();
    if (!desktop) return;
    let active = true;
    desktop
      .loadSnapshot()
      .then((snap) => {
        if (!active || !snap) return;
        if (Array.isArray(snap.products)) setProducts(snap.products);
        if (Array.isArray(snap.sales)) setSales(snap.sales);
        if (Array.isArray(snap.closings)) setClosings(snap.closings);
        if (Array.isArray(snap.users) && snap.users.length > 0) setUsers(snap.users);
        if (snap.settings) {
          setSettings((prev) => ({
            ...prev,
            ...snap.settings,
            ticket: { ...prev.ticket, ...(snap.settings?.ticket ?? {}) },
            scanner: { ...prev.scanner, ...(snap.settings?.scanner ?? {}) },
            printer: { ...prev.printer, ...(snap.settings?.printer ?? {}) },
          }));
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // Persist to LocalStorage
  useEffect(() => {
    saveProducts(products);
  }, [products]);

  useEffect(() => {
    saveSales(sales);
  }, [sales]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveClosings(closings);
  }, [closings]);

  useEffect(() => {
    saveUsers(users);
  }, [users]);

  useEffect(() => {
    saveSessionUserId(currentUserId);
  }, [currentUserId]);

  // Debounced local disk snapshot & daily backup for Windows Electron app
  useEffect(() => {
    const desktop = getDesktopBridge();
    if (!desktop) return;
    const timer = window.setTimeout(() => {
      const payload = {
        products,
        sales,
        settings,
        closings,
        users,
        updatedAt: new Date().toISOString(),
      };
      desktop.saveSnapshot(payload).catch(() => undefined);
      desktop.saveDailyBackup(getDayKey(new Date()), JSON.stringify(payload, null, 2)).catch(() => undefined);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [products, sales, settings, closings, users]);

  // Automatic daily closing for previous days with unclosed transactions
  useEffect(() => {
    if (!settings.autoDailyClosing) return;
    const runCheck = () => {
      setClosings((prevClosings) => {
        const missing = buildMissingDailyClosings(sales, prevClosings, settings);
        if (missing.length === 0) return prevClosings;
        return [...missing, ...prevClosings].sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
        );
      });
    };
    runCheck();
    const interval = window.setInterval(runCheck, 60_000);
    return () => window.clearInterval(interval);
  }, [settings, sales]);

  // Update print area width variable
  useEffect(() => {
    document.documentElement.style.setProperty(
      '--ticket-print-width',
      settings.ticket.paperWidth === '58mm' ? '58mm' : '80mm'
    );
  }, [settings.ticket.paperWidth]);

  const addUnitProductToCart = useCallback(
    (product: Product, qty = 1) => {
      if (product.stock <= 0) {
        notify(`${product.name} está agotado.`, 'error');
        return;
      }
      setCart((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          const nextQty = roundQty(existing.quantity + qty);
          if (nextQty > product.stock) {
            notify(`Stock máximo disponible: ${product.stock} ${product.unit}`, 'error');
            return prev;
          }
          return prev.map((i) => (i.id === existing.id ? { ...i, quantity: nextQty } : i));
        }
        return [
          ...prev,
          {
            id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            productId: product.id,
            name: product.name,
            sku: product.sku,
            barcode: product.barcode,
            unitPrice: product.price,
            cost: product.cost,
            quantity: qty,
            unit: product.unit,
            discountValue: 0,
            discountType: 'percent',
            note: '',
            image: product.image,
            category: product.category,
          },
        ];
      });
    },
    [notify]
  );

  const handleAddProduct = useCallback(
    (product: Product) => {
      if (product.stock <= 0) {
        notify(`${product.name} está agotado.`, 'error');
        return;
      }
      if (product.unit === 'kg' || product.unit === 'g') {
        setWeightProduct({ product });
        return;
      }
      addUnitProductToCart(product, 1);
    },
    [addUnitProductToCart, notify]
  );

  const handleConfirmWeight = (qty: number) => {
    if (!weightProduct) return;
    const { product, lineId } = weightProduct;

    if (qty > product.stock) {
      notify(`Stock disponible: ${product.stock} ${product.unit}`, 'error');
      return;
    }

    if (lineId) {
      setCart((prev) =>
        prev.map((item) => (item.id === lineId ? { ...item, quantity: qty } : item))
      );
    } else {
      setCart((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          const nextQty = roundQty(existing.quantity + qty);
          if (nextQty > product.stock) {
            notify(`Stock máximo disponible: ${product.stock} ${product.unit}`, 'error');
            return prev;
          }
          return prev.map((i) => (i.id === existing.id ? { ...i, quantity: nextQty } : i));
        }
        return [
          ...prev,
          {
            id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            productId: product.id,
            name: product.name,
            sku: product.sku,
            barcode: product.barcode,
            unitPrice: product.price,
            cost: product.cost,
            quantity: qty,
            unit: product.unit,
            discountValue: 0,
            discountType: 'percent',
            note: '',
            image: product.image,
            category: product.category,
          },
        ];
      });
    }
    setWeightProduct(null);
  };

  const handleBarcodeLookup = useCallback(
    (rawCode: string): boolean => {
      const code = rawCode.trim().toLowerCase();
      if (!code) return false;
      const found = products.find(
        (p) => p.barcode.toLowerCase() === code || p.sku.toLowerCase() === code
      );
      if (!found) {
        if (settings.scanner.beepOnScan) playErrorBeep(settings.scanner.beepVolume);
        notify(`Código no encontrado: ${rawCode}`, 'error');
        return false;
      }
      if (settings.scanner.beepOnScan) playScanBeep(settings.scanner.beepVolume);
      if (settings.scanner.autoAddToCart) {
        if (found.unit === 'kg' || found.unit === 'g') {
          setWeightProduct({ product: found });
        } else {
          addUnitProductToCart(found, 1);
          notify(`Agregado: ${found.name}`);
        }
      } else {
        notify(`Encontrado: ${found.name}`);
      }
      if (view !== 'pos') setView('pos');
      return true;
    },
    [products, settings.scanner, addUnitProductToCart, notify, view]
  );

  // Global USB / Bluetooth barcode gun listener
  useHardwareScanner({
    enabled:
      Boolean(currentUser) &&
      !appClosed &&
      settings.scanner.enableHardwareScanner &&
      !scannerOpen &&
      !checkoutOpen &&
      !exitModalOpen &&
      view === 'pos',
    timeoutMs: settings.scanner.hardwareTimeoutMs,
    onScan: handleBarcodeLookup,
  });

  const handleUpdateQty = (lineId: string, deltaOrAbs: number, isAbsolute = false) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== lineId) return item;
          const product = products.find((p) => p.id === item.productId);
          const nextQty = roundQty(isAbsolute ? deltaOrAbs : item.quantity + deltaOrAbs);
          if (nextQty <= 0) return null;
          if (product && nextQty > product.stock) {
            notify(`Stock máximo disponible: ${product.stock} ${product.unit}`, 'error');
            return item;
          }
          return { ...item, quantity: nextQty };
        })
        .filter((x): x is CartItem => x !== null)
    );
  };

  const handleOpenWeightEdit = (item: CartItem) => {
    const product = products.find((p) => p.id === item.productId);
    if (!product) return;
    setWeightProduct({ product, lineId: item.id, initialQty: item.quantity });
  };

  const handleUpdateItemDiscount = (lineId: string, value: number, type: DiscountType) => {
    setCart((prev) =>
      prev.map((item) =>
        item.id === lineId ? { ...item, discountValue: value, discountType: type } : item
      )
    );
  };

  const handleUpdateItemNote = (lineId: string, note: string) => {
    setCart((prev) => prev.map((item) => (item.id === lineId ? { ...item, note } : item)));
  };

  const handleRemoveItem = (lineId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== lineId));
  };

  const handleClearCart = () => {
    setCart([]);
    setGlobalDiscountValue(0);
  };

  const totals = calculateCartTotals(cart, globalDiscountValue, globalDiscountType, settings);

  const handleConfirmSale = (
    payment: PaymentBreakdown,
    customerName: string,
    customerDoc: string
  ) => {
    const ticketNumber = `${settings.ticket.ticketPrefix}${settings.nextTicketSequence}`;
    const newSale: Sale = {
      id: `sale-${Date.now()}`,
      ticketNumber,
      date: new Date().toISOString(),
      items: cart,
      subtotal: totals.subtotal,
      itemDiscounts: totals.itemDiscounts,
      globalDiscountValue,
      globalDiscountType,
      globalDiscountAmount: totals.globalDiscountAmount,
      taxRate: settings.taxRate,
      taxAmount: totals.taxAmount,
      total: totals.total,
      totalSecondary: totals.totalSecondary,
      exchangeRate: settings.exchangeRate,
      estimatedProfit: totals.estimatedProfit,
      payment,
      customerName: customerName || undefined,
      customerDoc: customerDoc || undefined,
      cashierName: currentUser?.name ?? settings.cashierName,
      status: 'completed',
    };

    // Deduct stock
    setProducts((prev) =>
      prev.map((p) => {
        const soldItems = cart.filter((i) => i.productId === p.id);
        if (soldItems.length === 0) return p;
        const soldQty = soldItems.reduce((sum, i) => sum + i.quantity, 0);
        return {
          ...p,
          stock: Math.max(0, roundQty(p.stock - soldQty)),
          updatedAt: new Date().toISOString(),
        };
      })
    );

    setSales((prev) => [newSale, ...prev]);
    setSettings((prev) => ({
      ...prev,
      nextTicketSequence: prev.nextTicketSequence + 1,
    }));
    setCart([]);
    setGlobalDiscountValue(0);
    setCheckoutOpen(false);
    setPrintSale(newSale);
    setReceiptSale({ sale: newSale, isNew: true });
    playSuccessChime();

    if (settings.ticket.autoPrintAfterSale && settings.printer.mode === 'browser') {
      triggerThermalBrowserPrint(settings);
    }
  };

  const handleVoidSale = (saleId: string, reason: string) => {
    const target = sales.find((s) => s.id === saleId);
    if (!target || target.status === 'voided') return;

    // Return stock
    setProducts((prev) =>
      prev.map((p) => {
        const itemsForProd = target.items.filter((i) => i.productId === p.id);
        if (itemsForProd.length === 0) return p;
        const qtyBack = itemsForProd.reduce((sum, i) => sum + i.quantity, 0);
        return {
          ...p,
          stock: roundQty(p.stock + qtyBack),
          updatedAt: new Date().toISOString(),
        };
      })
    );

    setSales((prev) =>
      prev.map((s) =>
        s.id === saleId
          ? { ...s, status: 'voided', voidedAt: new Date().toISOString(), voidReason: reason }
          : s
      )
    );
  };

  const handleSaveProduct = (product: Product) => {
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === product.id);
      if (exists) return prev.map((p) => (p.id === product.id ? product : p));
      return [product, ...prev];
    });
  };

  const handleDeleteProduct = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    setCart((prev) => prev.filter((item) => item.productId !== id));
  };

  const handleImportBackup = (json: string) => {
    try {
      const parsed = JSON.parse(json) as {
        products?: Product[];
        sales?: Sale[];
        settings?: StoreSettings;
        closings?: CashClosing[];
        users?: UserProfile[];
      };
      if (Array.isArray(parsed.products)) setProducts(parsed.products);
      if (Array.isArray(parsed.sales)) setSales(parsed.sales);
      if (parsed.settings) {
        setSettings((prev) => ({
          ...prev,
          ...parsed.settings,
          ticket: { ...prev.ticket, ...(parsed.settings?.ticket ?? {}) },
          scanner: { ...prev.scanner, ...(parsed.settings?.scanner ?? {}) },
          printer: { ...prev.printer, ...(parsed.settings?.printer ?? {}) },
        }));
      }
      if (Array.isArray(parsed.closings)) setClosings(parsed.closings);
      if (Array.isArray(parsed.users) && parsed.users.length > 0) setUsers(parsed.users);
      notify('Respaldo importado correctamente.');
    } catch {
      notify('El archivo JSON no es válido.', 'error');
    }
  };

  const handleUpdateUser = (updated: UserProfile) => {
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
  };

  const handleResetUserSlot = (slotId: string) => {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === slotId && u.role === 'user'
          ? {
              ...u,
              name: `Usuario ${u.slot}`,
              pin: '',
              configured: false,
            }
          : u
      )
    );
  };

  const handleResetDemo = () => {
    const data = resetAllDemoData();
    setProducts(data.products);
    setSales(data.sales);
    setSettings((prev) => ({ ...data.settings, darkMode: prev.darkMode }));
    setClosings(data.closings);
    setCart([]);
    setGlobalDiscountValue(0);
  };

  const handleWipeDatabase = () => {
    const empty = wipeDatabaseToZero();
    setProducts(empty.products);
    setSales(empty.sales);
    setClosings(empty.closings);
    setCart([]);
    setGlobalDiscountValue(0);
    setSettings((prev) => ({ ...prev, nextTicketSequence: 1 }));
  };

  const handleLogin = (user: UserProfile) => {
    setCurrentUserId(user.id);
    setAppClosed(false);
    setView('pos');
    notify(`Bienvenido, ${user.name}`);
  };

  const handleLogout = () => {
    setExitModalOpen(false);
    setCurrentUserId(null);
    setCart([]);
    setGlobalDiscountValue(0);
  };

  const handleExitApp = () => {
    setExitModalOpen(false);
    const desktop = getDesktopBridge();
    if (desktop) {
      desktop
        .saveSnapshot({
          products,
          sales,
          settings,
          closings,
          users,
          updatedAt: new Date().toISOString(),
        })
        .catch(() => undefined)
        .finally(() => {
          desktop.quitApp();
        });
      return;
    }
    setCurrentUserId(null);
    setCart([]);
    setGlobalDiscountValue(0);
    setAppClosed(true);
    try {
      window.close();
    } catch {
      // Browsers may block closing tabs not opened via script
    }
  };

  if (appClosed) {
    return (
      <div className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-orange-50 px-4 text-center text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="w-full max-w-sm rounded-3xl border border-emerald-200/90 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Power className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
            Easy Market POS cerrado
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Tu sesión terminó de forma segura y todos los datos quedaron guardados en este dispositivo. Puedes cerrar esta pestaña o ventana.
          </p>
          <button
            type="button"
            onClick={() => setAppClosed(false)}
            className="mt-6 min-h-[48px] w-full rounded-xl bg-emerald-600 text-sm font-bold text-white transition hover:bg-emerald-700"
          >
            Volver a iniciar sesión
          </button>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginScreen
          users={users}
          settings={settings}
          onLogin={handleLogin}
          onUpdateUser={handleUpdateUser}
          onUpdateRate={(rate) => {
            setSettings((prev) => ({ ...prev, exchangeRate: rate }));
            notify(
              `Tasa actualizada a 1 ${settings.primaryCurrency} = ${rate.toFixed(2)} ${settings.secondaryCurrency}`
            );
          }}
          onToggleDarkMode={() => setSettings((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
        />
        {toast && (
          <div
            role="status"
            className={`fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-lg ${
              toast.tone === 'error' ? 'bg-rose-600' : 'bg-slate-900 dark:bg-emerald-600'
            }`}
          >
            {toast.message}
          </div>
        )}
      </>
    );
  }

  const activeReceiptForPrint = printSale ?? receiptSale?.sale ?? sales[0] ?? null;

  return (
    <>
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-orange-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        {/* Top Bar (3-zone contract) */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-emerald-200/90 bg-white px-3 dark:border-slate-800 dark:bg-slate-900 sm:px-4 lg:h-16 lg:gap-8 lg:px-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setView('pos')}
            className="min-w-0 truncate text-left text-sm font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap sm:text-base lg:shrink-0 lg:text-lg"
          >
            Easy Market POS
          </button>

          {/* Zone 2: Desktop Primary Nav */}
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Navegación principal">
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const active = view === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setView(id)}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'text-slate-600 hover:bg-emerald-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Quick Actions */}
          <div className="flex items-center gap-1.5 shrink-0 lg:gap-2">
            {settings.showSecondaryCurrency && (
              <button
                type="button"
                onClick={() => setRateModalOpen(true)}
                className="inline-flex min-h-[38px] items-center rounded-lg border border-emerald-200/90 bg-orange-50 px-2 font-mono text-[11px] font-semibold tabular-nums text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 lg:hidden whitespace-nowrap"
              >
                {settings.exchangeRate.toFixed(2)} {settings.secondaryCurrency}
              </button>
            )}
            <PWAInstallButton compact className="hidden sm:inline-flex lg:hidden" />
            <div className="hidden lg:block">
              <PWAInstallButton />
            </div>
            <button
              type="button"
              onClick={() => setSettings((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
              aria-label={settings.darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-emerald-50 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {settings.darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={() => setExitModalOpen(true)}
              aria-label="Salir y cerrar"
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200/90 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 whitespace-nowrap shrink-0 sm:px-3"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex min-h-0 flex-1 overflow-hidden">
          {view === 'pos' && (
            <POSTerminalView
              products={products}
              cart={cart}
              settings={settings}
              globalDiscountValue={globalDiscountValue}
              globalDiscountType={globalDiscountType}
              onChangeGlobalDiscount={(val, type) => {
                setGlobalDiscountValue(val);
                setGlobalDiscountType(type);
              }}
              onAddProduct={handleAddProduct}
              onBarcodeSubmit={handleBarcodeLookup}
              onOpenScanner={() => setScannerOpen(true)}
              onUpdateQty={handleUpdateQty}
              onOpenWeightEdit={handleOpenWeightEdit}
              onUpdateItemDiscount={handleUpdateItemDiscount}
              onUpdateItemNote={handleUpdateItemNote}
              onRemoveItem={handleRemoveItem}
              onClearCart={handleClearCart}
              onCheckout={() => setCheckoutOpen(true)}
              onOpenRateModal={() => setRateModalOpen(true)}
            />
          )}

          {view === 'inventory' && (
            <InventoryView
              products={products}
              settings={settings}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              onNotify={notify}
            />
          )}

          {view === 'sales' && (
            <SalesDashboardView
              sales={sales}
              closings={closings}
              settings={settings}
              onViewReceipt={(sale) => {
                setPrintSale(sale);
                setReceiptSale({ sale, isNew: false });
              }}
              onVoidSale={handleVoidSale}
              onCreateClosing={(c) => setClosings((prev) => [c, ...prev])}
              onNotify={notify}
            />
          )}

          {view === 'settings' && (
            <SettingsView
              settings={settings}
              currentUser={currentUser}
              users={users}
              onUpdateSettings={setSettings}
              onUpdateUser={handleUpdateUser}
              onResetUserSlot={handleResetUserSlot}
              onImportBackup={handleImportBackup}
              onResetDemoData={handleResetDemo}
              onWipeDatabase={handleWipeDatabase}
              onNotify={notify}
            />
          )}

          {view === 'about' && <AboutSystemView />}
        </main>

        {/* Mobile Bottom Tab Navigation */}
        <nav
          aria-label="Navegación móvil"
          className="fixed bottom-0 left-0 right-0 z-40 grid h-[64px] grid-cols-5 border-t border-emerald-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 lg:hidden pb-safe"
        >
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
                  active
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Toast Feedback */}
        {toast && (
          <div
            role="status"
            className={`fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition lg:top-20 ${
              toast.tone === 'error' ? 'bg-rose-600' : 'bg-slate-900 dark:bg-emerald-600'
            }`}
          >
            {toast.message}
          </div>
        )}

        <OfflineIndicator />

        {/* Modals */}
        {weightProduct && (
          <WeightNumpadModal
            product={weightProduct.product}
            settings={settings}
            initialQty={weightProduct.initialQty}
            onConfirm={handleConfirmWeight}
            onClose={() => setWeightProduct(null)}
          />
        )}

        {scannerOpen && (
          <BarcodeScannerModal
            config={settings.scanner}
            onDetected={handleBarcodeLookup}
            onClose={() => setScannerOpen(false)}
          />
        )}

        {checkoutOpen && (
          <CheckoutModal
            totalPrimary={totals.total}
            settings={settings}
            onConfirm={handleConfirmSale}
            onClose={() => setCheckoutOpen(false)}
          />
        )}

        {receiptSale && (
          <ReceiptModal
            sale={receiptSale.sale}
            settings={settings}
            isNewSale={receiptSale.isNew}
            onClose={() => setReceiptSale(null)}
            onNotify={notify}
          />
        )}

        {rateModalOpen && (
          <ExchangeRateModal
            settings={settings}
            onSave={(rate) => {
              setSettings((prev) => ({ ...prev, exchangeRate: rate }));
              notify(`Tasa actualizada a 1 ${settings.primaryCurrency} = ${rate.toFixed(2)} ${settings.secondaryCurrency}`);
            }}
            onClose={() => setRateModalOpen(false)}
          />
        )}

        {exitModalOpen && (
          <ExitConfirmModal
            userName={currentUser.name}
            onLogout={handleLogout}
            onExitApp={handleExitApp}
            onClose={() => setExitModalOpen(false)}
          />
        )}
      </div>

      {/* Dedicated Hidden Area Used Only by @media print */}
      <div id="thermal-print-area" aria-hidden="true">
        {activeReceiptForPrint && (
          <ThermalReceipt sale={activeReceiptForPrint} settings={settings} forPrint />
        )}
      </div>
    </>
  );
}
