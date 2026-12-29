import {
  Apple,
  Coffee,
  CupSoda,
  Droplets,
  LayoutGrid,
  Leaf,
  Milk,
  Package,
  ShoppingBasket,
  SprayCan,
  Utensils,
  Wheat,
} from 'lucide-react';
import type { CategoryId } from '../types';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  Icon: typeof LayoutGrid;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'todos', label: 'Todos', Icon: LayoutGrid },
  { id: 'bebidas', label: 'Bebidas', Icon: CupSoda },
  { id: 'comida', label: 'Comida', Icon: Utensils },
  { id: 'lacteos', label: 'Lácteos', Icon: Milk },
  { id: 'limpieza', label: 'Limpieza', Icon: SprayCan },
  { id: 'otros', label: 'Otros', Icon: Package },
];

export const PRODUCT_ICON_MAP = {
  coffee: Coffee,
  'cup-soda': CupSoda,
  wheat: Wheat,
  leaf: Leaf,
  milk: Milk,
  utensils: Utensils,
  droplets: Droplets,
  package: Package,
  'spray-can': SprayCan,
  apple: Apple,
  basket: ShoppingBasket,
} as const;

export type ProductIconKey = keyof typeof PRODUCT_ICON_MAP;

export const COLOR_TONE_CLASSES: Record<string, string> = {
  slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  indigo: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  orange: 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
};

export function getCategoryLabel(id: CategoryId): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? 'Otros';
}
