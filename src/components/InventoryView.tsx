import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Edit3,
  ImagePlus,
  Plus,
  RefreshCw,
  ScanBarcode,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { CategoryId, Product, StoreSettings, UnitType } from '../types';
import { formatPrimary, formatSecondary, generateBarcode } from '../utils/format';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import {
  CATEGORIES,
  getCategoryLabel,
  PRODUCT_ICON_MAP,
  type ProductIconKey,
} from './CategoryMeta';
import { ProductVisual } from './ProductVisual';

interface InventoryViewProps {
  products: Product[];
  settings: StoreSettings;
  onSaveProduct: (product: Product) => void;
  onDeleteProduct: (id: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const TONES = ['slate', 'emerald', 'indigo', 'sky', 'amber', 'orange', 'rose'];

export function InventoryView({
  products,
  settings,
  onSaveProduct,
  onDeleteProduct,
  onNotify,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryId>('todos');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [editing, setEditing] = useState<Product | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  // Form states
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState<Exclude<CategoryId, 'todos'>>('comida');
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');
  const [stock, setStock] = useState('');
  const [minStock, setMinStock] = useState('5');
  const [unit, setUnit] = useState<UnitType>('un');
  const [image, setImage] = useState('');
  const [iconKey, setIconKey] = useState<ProductIconKey>('package');
  const [colorTone, setColorTone] = useState('slate');
  const fileRef = useRef<HTMLInputElement>(null);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSku(`PRD-${String(products.length + 1).padStart(3, '0')}`);
    setBarcode(generateBarcode());
    setCategory('comida');
    setPrice('');
    setCost('');
    setStock('10');
    setMinStock('5');
    setUnit('un');
    setImage('');
    setIconKey('package');
    setColorTone('emerald');
    setShowForm(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setSku(p.sku);
    setBarcode(p.barcode);
    setCategory(p.category);
    setPrice(String(p.price));
    setCost(String(p.cost));
    setStock(String(p.stock));
    setMinStock(String(p.minStock));
    setUnit(p.unit);
    setImage(p.image ?? '');
    setIconKey((p.iconKey as ProductIconKey) || 'package');
    setColorTone(p.colorTone || 'slate');
    setShowForm(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      onNotify('La imagen debe pesar menos de 1.5 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const parsedPrice = parseFloat(price);
    const parsedCost = parseFloat(cost) || 0;
    const parsedStock = parseFloat(stock) || 0;
    const parsedMin = parseFloat(minStock) || 0;

    if (!cleanName || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      onNotify('Ingresa un nombre y precio de venta válido.', 'error');
      return;
    }

    const now = new Date().toISOString();
    const product: Product = {
      id: editing?.id ?? `prod-${Date.now()}`,
      name: cleanName,
      sku: sku.trim() || `PRD-${Date.now().toString().slice(-4)}`,
      barcode: barcode.trim() || generateBarcode(),
      category,
      price: Math.round(parsedPrice * 100) / 100,
      cost: Math.round(parsedCost * 100) / 100,
      stock: Math.max(0, Math.round(parsedStock * 1000) / 1000),
      minStock: Math.max(0, parsedMin),
      unit,
      image: image.trim() || undefined,
      iconKey,
      colorTone,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };

    onSaveProduct(product);
    setShowForm(false);
    onNotify(editing ? 'Producto actualizado.' : 'Producto agregado al inventario.');
  };

  const stats = useMemo(() => {
    const lowCount = products.filter((p) => p.stock > 0 && p.stock <= p.minStock).length;
    const outCount = products.filter((p) => p.stock <= 0).length;
    const totalCostValue = products.reduce((sum, p) => sum + p.cost * p.stock, 0);
    return { lowCount, outCount, totalCostValue };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'todos' && p.category !== categoryFilter) return false;
      if (stockFilter === 'low' && !(p.stock > 0 && p.stock <= p.minStock)) return false;
      if (stockFilter === 'out' && p.stock > 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, stockFilter]);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-y-auto px-4 py-4 pb-24 lg:px-6 lg:py-6 lg:pb-6">
      <div className="mx-auto w-full max-w-6xl space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Inventario y productos
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              {products.length} productos · Valor al costo:{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                {formatPrimary(stats.totalCostValue, settings)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo producto</span>
          </button>
        </div>

        {/* Summary Alert Buttons */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <button
            type="button"
            onClick={() => setStockFilter('all')}
            className={`rounded-2xl border p-3.5 text-left transition ${
              stockFilter === 'all'
                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                : 'border-emerald-200/90 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total catálogo</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {products.length}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setStockFilter(stockFilter === 'low' ? 'all' : 'low')}
            className={`rounded-2xl border p-3.5 text-left transition ${
              stockFilter === 'low'
                ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40'
                : 'border-emerald-200/90 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <p className="flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
              <AlertTriangle className="h-3.5 w-3.5" /> Stock bajo
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-300">
              {stats.lowCount}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setStockFilter(stockFilter === 'out' ? 'all' : 'out')}
            className={`rounded-2xl border p-3.5 text-left transition ${
              stockFilter === 'out'
                ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40'
                : 'border-emerald-200/90 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <p className="flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-rose-400">
              <Ban className="h-3.5 w-3.5" /> Agotados
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-rose-700 dark:text-rose-300">
              {stats.outCount}
            </p>
          </button>
        </div>

        {/* Search & Category filters */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, SKU o código de barras..."
              className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-white pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as CategoryId)}
            className="min-h-[44px] rounded-xl border border-emerald-200/90 bg-white px-3.5 text-sm font-medium text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          >
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {/* Product Table (Desktop) / Card List (Mobile) */}
        <div className="overflow-hidden rounded-2xl border border-emerald-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
          {filtered.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No hay productos que coincidan con el filtro.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-emerald-200/90 bg-orange-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Producto</th>
                      <th className="px-4 py-3">Categoría</th>
                      <th className="px-4 py-3 text-right">Costo</th>
                      <th className="px-4 py-3 text-right">Precio venta</th>
                      <th className="px-4 py-3 text-right">Margen</th>
                      <th className="px-4 py-3 text-right">Stock</th>
                      <th className="px-4 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-100 dark:divide-slate-800">
                    {filtered.map((p) => {
                      const isOut = p.stock <= 0;
                      const isLow = !isOut && p.stock <= p.minStock;
                      const margin = p.price > 0 ? ((p.price - p.cost) / p.price) * 100 : 0;

                      return (
                        <tr
                          key={p.id}
                          className="transition hover:bg-orange-50/80 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <ProductVisual
                                product={p}
                                className="h-11 w-11 shrink-0 rounded-xl"
                                iconSize={20}
                              />
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-900 dark:text-white">
                                  {p.name}
                                </p>
                                <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                                  {p.sku} · {p.barcode}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            {getCategoryLabel(p.category)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {formatPrimary(p.cost, settings)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <p className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                              {formatPrimary(p.price, settings)}
                              <span className="text-xs font-normal text-slate-500">/{p.unit}</span>
                            </p>
                            {settings.showSecondaryCurrency && (
                              <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                                {formatSecondary(p.price, settings)}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {margin.toFixed(0)}%
                          </td>
                          <td className="px-4 py-3 text-right">
                            {isOut ? (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 font-mono text-xs font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                                <Ban className="h-3.5 w-3.5" /> Agotado
                              </span>
                            ) : isLow ? (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 font-mono text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                <AlertTriangle className="h-3.5 w-3.5" /> {p.stock} {p.unit}
                              </span>
                            ) : (
                              <span className="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                                {p.stock} {p.unit}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEdit(p)}
                                aria-label={`Editar ${p.name}`}
                                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              {confirmDeleteId === p.id ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteProduct(p.id);
                                    setConfirmDeleteId(null);
                                    onNotify('Producto eliminado.');
                                  }}
                                  className="min-h-[36px] rounded-lg bg-rose-600 px-2.5 text-xs font-bold text-white"
                                >
                                  Confirmar
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(p.id)}
                                  aria-label={`Eliminar ${p.name}`}
                                  className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile card list */}
              <ul className="divide-y divide-emerald-100 dark:divide-slate-800 md:hidden">
                {filtered.map((p) => {
                  const isOut = p.stock <= 0;
                  const isLow = !isOut && p.stock <= p.minStock;
                  return (
                    <li key={p.id} className="flex items-center gap-3 p-3.5">
                      <ProductVisual
                        product={p}
                        className="h-14 w-14 shrink-0 rounded-xl"
                        iconSize={24}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {p.name}
                        </p>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {p.sku} · {getCategoryLabel(p.category)}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-xs">
                          <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                            {formatPrimary(p.price, settings)}/{p.unit}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          {isOut ? (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-rose-600 dark:text-rose-400">
                              <Ban className="h-3 w-3" /> Agotado
                            </span>
                          ) : isLow ? (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                              <AlertTriangle className="h-3 w-3" /> {p.stock} {p.unit}
                            </span>
                          ) : (
                            <span className="font-mono text-slate-600 dark:text-slate-300">
                              Stock {p.stock} {p.unit}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        aria-label={`Editar ${p.name}`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50/70 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>

      {/* Create / Edit Product Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-sm sm:items-center sm:p-4">
          <form
            onSubmit={handleSave}
            className="animate-modal-in flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-2xl border border-emerald-200/90 dark:border-slate-800"
          >
            <div className="flex items-center justify-between border-b border-emerald-200/90 px-5 py-4 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {editing ? 'Editar producto' : 'Nuevo producto'}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-emerald-50 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {/* Visual preview + image upload */}
              <div className="flex items-center gap-4">
                <ProductVisual
                  product={{ name: name || 'Producto', image, iconKey, colorTone }}
                  className="h-20 w-20 shrink-0 rounded-2xl border border-emerald-200/90 dark:border-slate-700"
                  iconSize={32}
                />
                <div className="flex-1 space-y-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-200/90 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ImagePlus className="h-4 w-4" /> Subir foto
                    </button>
                    {image && (
                      <button
                        type="button"
                        onClick={() => setImage('')}
                        className="min-h-[40px] rounded-xl px-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        Quitar foto
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {TONES.map((tone) => (
                      <button
                        key={tone}
                        type="button"
                        onClick={() => setColorTone(tone)}
                        aria-label={`Tono ${tone}`}
                        className={`h-6 w-6 rounded-full border-2 ${
                          colorTone === tone ? 'border-slate-900 dark:border-white' : 'border-transparent'
                        } ${
                          tone === 'emerald'
                            ? 'bg-emerald-400'
                            : tone === 'indigo'
                              ? 'bg-indigo-400'
                              : tone === 'sky'
                                ? 'bg-sky-400'
                                : tone === 'amber'
                                  ? 'bg-amber-400'
                                  : tone === 'orange'
                                    ? 'bg-orange-400'
                                    : tone === 'rose'
                                      ? 'bg-rose-400'
                                      : 'bg-slate-400'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Nombre del producto *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Café Molido Arábica 340g"
                  className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Categoría
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Exclude<CategoryId, 'todos'>)}
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {CATEGORIES.filter((c) => c.id !== 'todos').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Unidad de medida
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as UnitType)}
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="un">Unidad (un)</option>
                    <option value="kg">Kilogramo (kg)</option>
                    <option value="g">Gramo (g)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Código SKU
                  </label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Código de barras
                  </label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-emerald-200/90 bg-orange-50 px-3 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setScannerOpen(true)}
                      title="Escanear con cámara"
                      className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      <ScanBarcode className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setBarcode(generateBarcode())}
                      title="Generar código"
                      className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl bg-emerald-50/70 text-slate-700 hover:bg-emerald-100/80 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Precio de venta ({settings.primaryCurrency}) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-base font-bold text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Costo ({settings.primaryCurrency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-base text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Stock actual ({unit})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.001"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-base text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Alerta stock mínimo
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-emerald-200/90 bg-orange-50 px-3.5 font-mono text-base text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              {!image && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Icono del producto
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(PRODUCT_ICON_MAP) as ProductIconKey[]).map((key) => {
                      const Icon = PRODUCT_ICON_MAP[key];
                      const active = iconKey === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setIconKey(key)}
                          className={`flex h-10 w-10 items-center justify-center rounded-xl border transition ${
                            active
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                              : 'border-emerald-200/90 text-slate-500 hover:bg-orange-50 dark:border-slate-700 dark:text-slate-400'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 border-t border-emerald-200/90 bg-orange-50 px-5 py-4 pb-safe dark:border-slate-800 dark:bg-slate-950/60">
              {editing && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteProduct(editing.id);
                    setShowForm(false);
                    onNotify('Producto eliminado.');
                  }}
                  className="flex min-h-[46px] items-center justify-center rounded-xl border border-rose-200 bg-white px-3.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="min-h-[46px] flex-1 rounded-xl border border-emerald-200/90 bg-white text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[46px] flex-1 rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700"
              >
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {scannerOpen && (
        <BarcodeScannerModal
          config={{ ...settings.scanner, continuousScan: false }}
          title="Escanear código para producto"
          onDetected={(code) => setBarcode(code)}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </div>
  );
}
