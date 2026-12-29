import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Plus,
  Scale,
  ScanBarcode,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { CartItem, CategoryId, DiscountType, Product, StoreSettings } from '../types';
import { calculateCartTotals, formatPrimary, formatSecondary } from '../utils/format';
import { CartPanel } from './CartPanel';
import { CATEGORIES } from './CategoryMeta';
import { ProductVisual } from './ProductVisual';

interface POSTerminalViewProps {
  products: Product[];
  cart: CartItem[];
  settings: StoreSettings;
  globalDiscountValue: number;
  globalDiscountType: DiscountType;
  onChangeGlobalDiscount: (val: number, type: DiscountType) => void;
  onAddProduct: (product: Product) => void;
  onBarcodeSubmit: (code: string) => boolean;
  onOpenScanner: () => void;
  onUpdateQty: (lineId: string, deltaOrAbs: number, isAbsolute?: boolean) => void;
  onOpenWeightEdit: (item: CartItem) => void;
  onUpdateItemDiscount: (lineId: string, value: number, type: DiscountType) => void;
  onUpdateItemNote: (lineId: string, note: string) => void;
  onRemoveItem: (lineId: string) => void;
  onClearCart: () => void;
  onCheckout: () => void;
  onOpenRateModal: () => void;
}

export function POSTerminalView({
  products,
  cart,
  settings,
  globalDiscountValue,
  globalDiscountType,
  onChangeGlobalDiscount,
  onAddProduct,
  onBarcodeSubmit,
  onOpenScanner,
  onUpdateQty,
  onOpenWeightEdit,
  onUpdateItemDiscount,
  onUpdateItemNote,
  onRemoveItem,
  onClearCart,
  onCheckout,
  onOpenRateModal,
}: POSTerminalViewProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('todos');
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'todos' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [products, search, selectedCategory]);

  const cartQtyByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.productId, (map.get(item.productId) ?? 0) + item.quantity);
    }
    return map;
  }, [cart]);

  const totals = useMemo(
    () => calculateCartTotals(cart, globalDiscountValue, globalDiscountType, settings),
    [cart, globalDiscountValue, globalDiscountType, settings]
  );

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim()) {
      e.preventDefault();
      const matched = onBarcodeSubmit(search.trim());
      if (matched) {
        setSearch('');
      } else if (filteredProducts.length === 1) {
        onAddProduct(filteredProducts[0]);
        setSearch('');
      }
    }
  };

  const cartContent = (
    <CartPanel
      items={cart}
      settings={settings}
      globalDiscountValue={globalDiscountValue}
      globalDiscountType={globalDiscountType}
      onChangeGlobalDiscount={onChangeGlobalDiscount}
      onUpdateQty={onUpdateQty}
      onOpenWeightEdit={onOpenWeightEdit}
      onUpdateItemDiscount={onUpdateItemDiscount}
      onUpdateItemNote={onUpdateItemNote}
      onRemoveItem={onRemoveItem}
      onClearCart={onClearCart}
      onCheckout={() => {
        setMobileCartOpen(false);
        onCheckout();
      }}
      onCloseMobile={mobileCartOpen ? () => setMobileCartOpen(false) : undefined}
    />
  );

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col lg:flex-row">
      {/* Left Column: Products (65% on desktop) */}
      <div className="flex min-h-0 flex-1 flex-col lg:w-[65%] lg:flex-none">
        {/* Search & Filter Toolbar */}
        <div className="border-b border-emerald-200/90 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Buscar producto, SKU o escanear código..."
                autoComplete="off"
                className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 pl-10 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-950"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-emerald-100/80 hover:text-slate-700 dark:hover:bg-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {settings.scanner.enableCameraButton && (
              <button
                type="button"
                onClick={onOpenScanner}
                aria-label="Escanear con cámara"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3.5 text-sm font-semibold text-white transition hover:bg-indigo-700 active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <ScanBarcode className="h-5 w-5" />
                <span className="hidden sm:inline">Escanear</span>
              </button>
            )}

            {settings.showSecondaryCurrency && (
              <button
                type="button"
                onClick={onOpenRateModal}
                title="Cambiar tasa del día"
                className="hidden sm:inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-200/90 bg-orange-50 px-3 font-mono text-xs font-semibold tabular-nums text-slate-700 transition hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0"
              >
                <span>
                  1 {settings.primaryCurrency} = {settings.exchangeRate.toFixed(2)} {settings.secondaryCurrency}
                </span>
              </button>
            )}
          </div>

          {/* Categories Filter Bar */}
          <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
            {CATEGORIES.map(({ id, label, Icon }) => {
              const active = selectedCategory === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedCategory(id)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm dark:bg-emerald-600 dark:text-white'
                      : 'bg-emerald-50/70 text-slate-600 hover:bg-emerald-100/80 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 pb-36 lg:pb-4">
          {filteredProducts.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-300/80 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
              <Search className="h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
                No se encontraron productos
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Prueba otro nombre, categoría o código de barras.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedCategory('todos');
                }}
                className="mt-4 min-h-[40px] rounded-xl bg-emerald-50/70 px-4 text-xs font-semibold text-slate-800 hover:bg-emerald-100/80 dark:bg-slate-800 dark:text-slate-200"
              >
                Mostrar todos
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {filteredProducts.map((product) => {
                const isOutOfStock = product.stock <= 0;
                const isLowStock = !isOutOfStock && product.stock <= product.minStock;
                const inCartQty = cartQtyByProduct.get(product.id) ?? 0;
                const isWeighted = product.unit === 'kg' || product.unit === 'g';

                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={isOutOfStock}
                    onClick={() => onAddProduct(product)}
                    className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-white text-left transition duration-150 active:scale-[0.98] dark:bg-slate-900 ${
                      isOutOfStock
                        ? 'cursor-not-allowed border-emerald-200/90 opacity-60 dark:border-slate-800'
                        : inCartQty > 0
                          ? 'border-emerald-500 shadow-sm ring-1 ring-emerald-500/20 dark:border-emerald-500'
                          : 'border-emerald-200/90 shadow-xs hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden">
                      <ProductVisual product={product} className="h-full w-full" iconSize={34} />

                      {inCartQty > 0 && (
                        <div className="absolute right-2 top-2 flex h-7 min-w-[28px] items-center justify-center rounded-lg bg-emerald-600 px-2 font-mono text-xs font-bold tabular-nums text-white shadow">
                          {isWeighted ? `${inCartQty}` : inCartQty}
                        </div>
                      )}

                      {isWeighted && (
                        <div className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-slate-900/75 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                          <Scale className="h-3 w-3" />
                          <span>Por peso</span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-3">
                      <div>
                        <p className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900 dark:text-white">
                          {product.name}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          <span className="font-mono">{product.sku}</span>
                          <span aria-hidden="true">·</span>
                          {isOutOfStock ? (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-rose-600 dark:text-rose-400">
                              <Ban className="h-3 w-3" /> Agotado
                            </span>
                          ) : isLowStock ? (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                              <AlertTriangle className="h-3 w-3" /> Quedan {product.stock} {product.unit}
                            </span>
                          ) : (
                            <span className="font-mono tabular-nums">
                              {product.stock} {product.unit}
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="mt-2.5 flex items-end justify-between gap-2">
                        <div>
                          <p className="font-mono text-base font-extrabold tabular-nums text-slate-900 dark:text-white leading-none">
                            {formatPrimary(product.price, settings)}
                            {isWeighted && (
                              <span className="text-[11px] font-medium text-slate-500">/kg</span>
                            )}
                          </p>
                          {settings.showSecondaryCurrency && (
                            <p className="mt-0.5 font-mono text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                              {formatSecondary(product.price, settings)}
                            </p>
                          )}
                        </div>
                        {!isOutOfStock && (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50/70 text-slate-700 transition group-hover:bg-emerald-600 group-hover:text-white dark:bg-slate-800 dark:text-slate-200">
                            <Plus className="h-4 w-4" />
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Fixed Cart Panel (35% on desktop) */}
      <aside className="hidden lg:flex lg:w-[35%] lg:flex-col lg:border-l lg:border-slate-200 dark:lg:border-slate-800">
        {cartContent}
      </aside>

      {/* Mobile Floating Cart Summary Bar (compact, sits just above bottom nav) */}
      <div className="fixed bottom-[64px] left-0 right-0 z-30 px-3 pb-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileCartOpen(true)}
          className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 text-white shadow-xl shadow-slate-950/20 transition active:scale-[0.99] dark:bg-emerald-600"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <ShoppingBag className="h-4 w-4" />
              {cart.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-emerald-400 px-1 font-mono text-[10px] font-bold text-slate-950">
                  {cart.length}
                </span>
              )}
            </div>
            <div className="text-left min-w-0">
              <p className="truncate text-xs font-medium text-white/80">
                {cart.length === 0 ? 'Ticket vacío' : `Ver ticket (${cart.length})`}
              </p>
              <p className="font-mono text-sm font-bold tabular-nums leading-tight">
                {formatPrimary(totals.total, settings)}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            {settings.showSecondaryCurrency && (
              <p className="font-mono text-[11px] font-medium tabular-nums text-white/80">
                {formatSecondary(totals.total, settings)}
              </p>
            )}
            <span className="text-xs font-bold text-emerald-300 dark:text-white">
              {cart.length > 0 ? 'Cobrar →' : 'Abrir'}
            </span>
          </div>
        </button>
      </div>

      {/* Mobile Full Ticket Modal / Sheet */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/50 backdrop-blur-sm lg:hidden">
          <div className="animate-sheet-up flex h-[92dvh] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex justify-center pt-2.5 pb-1">
              <div className="h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>
            <div className="min-h-0 flex-1">{cartContent}</div>
          </div>
        </div>
      )}
    </div>
  );
}
