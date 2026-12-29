export type CategoryId = 'todos' | 'bebidas' | 'comida' | 'lacteos' | 'limpieza' | 'otros';

export type UnitType = 'un' | 'kg' | 'g';

export type PaymentMethod = 'efectivo' | 'tarjeta' | 'transferencia' | 'mixto';

export type DiscountType = 'percent' | 'fixed';

export type AppView = 'pos' | 'inventory' | 'sales' | 'settings' | 'about';

export type UserRole = 'admin' | 'user';

export interface UserProfile {
  id: string;
  slot?: number; // 1..12 for standard user profiles
  name: string;
  pin: string;
  role: UserRole;
  configured: boolean;
  createdAt: string;
}

export type PaperWidth = '58mm' | '80mm';

export type TicketFontSize = 'compact' | 'normal' | 'large';

export type TicketDivider = 'dashed' | 'double' | 'dotted';

export type PrinterConnectionMode = 'browser' | 'serial' | 'bluetooth';

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  category: Exclude<CategoryId, 'todos'>;
  price: number; // Primary currency ($)
  cost: number; // Primary currency ($)
  stock: number;
  minStock: number;
  unit: UnitType;
  image?: string;
  iconKey?: string;
  colorTone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  id: string; // unique line item id
  productId: string;
  name: string;
  sku: string;
  barcode: string;
  unitPrice: number;
  cost: number;
  quantity: number; // supports decimals for kg/g
  unit: UnitType;
  discountValue: number;
  discountType: DiscountType;
  note: string;
  image?: string;
  category: Exclude<CategoryId, 'todos'>;
}

export interface PaymentBreakdown {
  method: PaymentMethod;
  amountPrimary: number; // Total due in primary currency
  receivedPrimary: number; // Cash received converted to primary
  receivedCurrency: 'primary' | 'secondary';
  receivedInput: number; // Raw value typed in selected currency
  changePrimary: number;
  changeSecondary: number;
  reference?: string;
  // For split / mixed payments
  splitMethod1?: Exclude<PaymentMethod, 'mixto'>;
  splitAmount1?: number;
  splitMethod2?: Exclude<PaymentMethod, 'mixto'>;
  splitAmount2?: number;
  splitCurrency1?: 'primary' | 'secondary';
  splitCurrency2?: 'primary' | 'secondary';
}

export interface Sale {
  id: string;
  ticketNumber: string;
  date: string; // ISO string
  items: CartItem[];
  subtotal: number;
  itemDiscounts: number;
  globalDiscountValue: number;
  globalDiscountType: DiscountType;
  globalDiscountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number; // Primary ($)
  totalSecondary: number; // Secondary (Bs.)
  exchangeRate: number; // Rate at time of sale
  estimatedProfit: number;
  payment: PaymentBreakdown;
  customerName?: string;
  customerDoc?: string;
  cashierName: string;
  status: 'completed' | 'voided';
  voidedAt?: string;
  voidReason?: string;
}

export interface CashClosing {
  id: string;
  date: string;
  closedBy: string;
  ticketsCount: number;
  voidedCount: number;
  totalSales: number;
  totalSecondary: number;
  totalProfit: number;
  exchangeRate: number;
  byMethod: {
    efectivo: number;
    tarjeta: number;
    transferencia: number;
  };
  notes?: string;
  dayKey?: string; // YYYY-MM-DD
  automatic?: boolean;
}

export interface TicketConfig {
  paperWidth: PaperWidth;
  fontSize: TicketFontSize;
  dividerStyle: TicketDivider;
  ticketTitle: string;
  ticketPrefix: string;
  headerMessage: string;
  footerMessage: string;
  logoDataUrl: string;
  showLogo: boolean;
  showStoreName: boolean;
  showTaxId: boolean;
  showAddress: boolean;
  showPhone: boolean;
  showEmail: boolean;
  showDateTime: boolean;
  showTicketNumber: boolean;
  showCashier: boolean;
  showCustomer: boolean;
  showSku: boolean;
  showUnitPrice: boolean;
  showItemNotes: boolean;
  showDiscounts: boolean;
  showTax: boolean;
  showExchangeRate: boolean;
  showSecondaryCurrency: boolean;
  showPaymentDetails: boolean;
  showBarcode: boolean;
  showQrPlaceholder: boolean;
  autoPrintAfterSale: boolean;
  copies: number;
}

export interface ScannerConfig {
  enableHardwareScanner: boolean;
  hardwareTimeoutMs: number;
  enableCameraButton: boolean;
  preferredCamera: 'environment' | 'user';
  autoAddToCart: boolean;
  beepOnScan: boolean;
  beepVolume: number; // 0 to 1
  continuousScan: boolean;
}

export interface PrinterConfig {
  mode: PrinterConnectionMode;
  cutPaper: boolean;
  openDrawer: boolean;
  feedLines: number;
  deviceName?: string;
  baudRate: number;
}

export interface StoreSettings {
  storeName: string;
  taxId: string; // RIF / ID Fiscal
  address: string;
  phone: string;
  email: string;
  cashierName: string;
  primaryCurrency: string; // e.g. "$"
  secondaryCurrency: string; // e.g. "Bs."
  exchangeRate: number; // e.g. 54.5
  showSecondaryCurrency: boolean;
  taxRate: number; // % e.g. 0 or 16
  taxIncludedInPrice: boolean;
  nextTicketSequence: number;
  darkMode: boolean;
  autoDailyClosing: boolean;
  lowResourceMode: boolean;
  ticket: TicketConfig;
  scanner: ScannerConfig;
  printer: PrinterConfig;
}
