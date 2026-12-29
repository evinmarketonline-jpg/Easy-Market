import { DEFAULT_SETTINGS, SEED_PRODUCTS, SEED_SALES } from '../data/seedData';
import type { CashClosing, Product, Sale, StoreSettings, UserProfile } from '../types';

const KEYS = {
  products: 'easy_market_pos_products_v1',
  sales: 'easy_market_pos_sales_v1',
  settings: 'easy_market_pos_settings_v1',
  closings: 'easy_market_pos_closings_v1',
  users: 'easy_market_pos_users_v1',
  sessionUser: 'easy_market_pos_session_user_v1',
};

export function createDefaultUsers(): UserProfile[] {
  const now = new Date().toISOString();
  const admin: UserProfile = {
    id: 'user-admin',
    name: 'Admin',
    pin: '1974',
    role: 'admin',
    configured: true,
    createdAt: now,
  };
  const standardUsers: UserProfile[] = Array.from({ length: 12 }, (_, idx) => ({
    id: `user-slot-${idx + 1}`,
    slot: idx + 1,
    name: `Usuario ${idx + 1}`,
    pin: '',
    role: 'user',
    configured: false,
    createdAt: now,
  }));
  return [admin, ...standardUsers];
}

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Handle quota exceeded silently
  }
}

export function loadUsers(): UserProfile[] {
  const saved = safeRead<UserProfile[] | null>(KEYS.users, null);
  const defaults = createDefaultUsers();
  if (!saved || !Array.isArray(saved) || saved.length === 0) {
    safeWrite(KEYS.users, defaults);
    return defaults;
  }
  // Always ensure Admin and all 12 slots exist
  const hasAdmin = saved.some((u) => u.role === 'admin' || u.id === 'user-admin');
  const merged = hasAdmin ? [...saved] : [defaults[0], ...saved];
  for (let slot = 1; slot <= 12; slot++) {
    const id = `user-slot-${slot}`;
    if (!merged.some((u) => u.id === id)) {
      merged.push(defaults[slot]);
    }
  }
  return merged;
}

export function saveUsers(users: UserProfile[]): void {
  safeWrite(KEYS.users, users);
}

export function loadSessionUserId(): string | null {
  try {
    return sessionStorage.getItem(KEYS.sessionUser);
  } catch {
    return null;
  }
}

export function saveSessionUserId(userId: string | null): void {
  try {
    if (userId) {
      sessionStorage.setItem(KEYS.sessionUser, userId);
    } else {
      sessionStorage.removeItem(KEYS.sessionUser);
    }
  } catch {
    // ignore
  }
}

export function loadProducts(): Product[] {
  const saved = safeRead<Product[] | null>(KEYS.products, null);
  if (!saved || !Array.isArray(saved)) {
    safeWrite(KEYS.products, SEED_PRODUCTS);
    return SEED_PRODUCTS;
  }
  return saved;
}

export function saveProducts(products: Product[]): void {
  safeWrite(KEYS.products, products);
}

export function loadSales(): Sale[] {
  const saved = safeRead<Sale[] | null>(KEYS.sales, null);
  if (!saved || !Array.isArray(saved)) {
    safeWrite(KEYS.sales, SEED_SALES);
    return SEED_SALES;
  }
  return saved;
}

export function saveSales(sales: Sale[]): void {
  safeWrite(KEYS.sales, sales);
}

export function loadSettings(): StoreSettings {
  const saved = safeRead<Partial<StoreSettings> | null>(KEYS.settings, null);
  if (!saved) {
    safeWrite(KEYS.settings, DEFAULT_SETTINGS);
    return DEFAULT_SETTINGS;
  }
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    ticket: {
      ...DEFAULT_SETTINGS.ticket,
      ...(saved.ticket ?? {}),
    },
    scanner: {
      ...DEFAULT_SETTINGS.scanner,
      ...(saved.scanner ?? {}),
    },
    printer: {
      ...DEFAULT_SETTINGS.printer,
      ...(saved.printer ?? {}),
    },
  };
}

export function saveSettings(settings: StoreSettings): void {
  safeWrite(KEYS.settings, settings);
}

export function loadClosings(): CashClosing[] {
  return safeRead<CashClosing[]>(KEYS.closings, []);
}

export function saveClosings(closings: CashClosing[]): void {
  safeWrite(KEYS.closings, closings);
}

export function exportFullBackup(): string {
  return JSON.stringify(
    {
      app: 'Easy Market POS',
      exportedAt: new Date().toISOString(),
      products: loadProducts(),
      sales: loadSales(),
      settings: loadSettings(),
      closings: loadClosings(),
      users: loadUsers(),
    },
    null,
    2
  );
}

export function resetAllDemoData(): {
  products: Product[];
  sales: Sale[];
  settings: StoreSettings;
  closings: CashClosing[];
} {
  saveProducts(SEED_PRODUCTS);
  saveSales(SEED_SALES);
  saveSettings(DEFAULT_SETTINGS);
  saveClosings([]);
  return {
    products: SEED_PRODUCTS,
    sales: SEED_SALES,
    settings: DEFAULT_SETTINGS,
    closings: [],
  };
}

export function wipeDatabaseToZero(): {
  products: Product[];
  sales: Sale[];
  closings: CashClosing[];
} {
  saveProducts([]);
  saveSales([]);
  saveClosings([]);
  return {
    products: [],
    sales: [],
    closings: [],
  };
}
