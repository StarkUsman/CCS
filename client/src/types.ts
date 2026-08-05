export interface CropType {
  id: number;
  name: string;
  price: number;
}

export type Role = 'ADMIN' | 'OPERATOR' | 'VIEWER';
export type PermissionModule =
  | 'customers'
  | 'purchases'
  | 'buyers'
  | 'sales'
  | 'directSales'
  | 'accounts'
  | 'crops'
  | 'inventory'
  | 'reports';
export type PermissionAction = 'view' | 'create' | 'update' | 'delete';

export interface ModulePermissions {
  canView: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

export type PermissionMatrix = Record<string, ModulePermissions>;

export interface CurrentUser {
  id: number;
  username: string;
  name: string | null;
  role: Role;
  permissions: PermissionMatrix;
}

export interface User {
  id: number;
  username: string;
  name: string | null;
  role: Role;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

// One editable row of the permission matrix (Operator / Viewer).
export interface RolePermissionRow {
  id?: number;
  role: 'OPERATOR' | 'VIEWER';
  module: PermissionModule;
  canView: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

export interface Customer {
  id: number;
  name: string;
  phone: string | null;
  address: string | null;
  balance: number;
}

export type ScaleType = 'PLATFORM' | 'FLOOR';

export interface Purchase {
  id: number;
  customerId: number;
  cropTypeId: number;
  date: string;
  vehicleNumber: string | null;
  scaleType: ScaleType;
  weightPerBag: number | null;
  numberOfBags: number | null;
  extraBagWeight: number | null;
  kaatKg: number;
  vibrationCutKg: number;
  vibrationOverride: boolean;
  rawWeightKg: number;
  weightKg: number; // saafi / net payable weight, after kaat and vibration
  weightMonds: number; // saafi monds
  pricePerMond: number;
  transportCost: number;
  netBill: number; // final amount
  isDirect: boolean; // half of a direct sale — never enters inventory
  customer: Customer;
  cropType: CropType;
}

export interface Payment {
  id: number;
  customerId: number;
  accountId: number | null;
  date: string;
  amount: number;
  recipientName: string | null;
  description: string | null;
  photoPath: string | null;
  account?: { id: number; name: string } | null;
}

export interface Account {
  id: number;
  name: string;
  bankName: string | null;
  accountNumber: string | null;
  openingBalance: number;
  balance: number;
}

export type AccountEntryType = 'DEPOSIT' | 'WITHDRAWAL';

// Money moved between two of the shop's own accounts. Both ledger legs carry
// this so each side can label itself "Transfer to X" / "Transfer from Y".
export interface AccountTransferRef {
  id: number;
  fromAccount: { id: number; name: string };
  toAccount: { id: number; name: string };
}

export interface AccountEntryRow {
  id: number;
  date: string;
  type: AccountEntryType;
  amount: number;
  description: string | null;
  balance: number;
  paymentId: number | null;
  buyerPaymentId: number | null;
  transferId: number | null;
  payment: (Payment & { customer: Customer }) | null;
  buyerPayment: (BuyerPayment & { buyer: Buyer }) | null;
  transfer: AccountTransferRef | null;
}

export interface AccountLedgerResponse {
  account: Account;
  entries: AccountEntryRow[];
}

export interface Buyer {
  id: number;
  name: string;
  phone: string | null;
  address: string | null;
  balance: number; // + = buyer owes us, - = advance (we owe them)
}

export interface BuyerPayment {
  id: number;
  buyerId: number;
  accountId: number | null;
  date: string;
  amount: number;
  receivedFrom: string | null;
  description: string | null;
  photoPath: string | null;
  account?: { id: number; name: string } | null;
}

export interface BuyerLedgerRow {
  id: number;
  date: string;
  type: 'DEBIT' | 'CREDIT';
  amount: number;
  description: string | null;
  balance: number;
  payment: BuyerPayment | null;
}

export interface BuyerLedgerResponse {
  buyer: Buyer;
  entries: BuyerLedgerRow[];
}

export interface Sale {
  id: number; // also the order number
  buyerId: number;
  cropTypeId: number;
  date: string;
  vehicleNumber: string | null;
  driverName: string | null;
  weightKg: number; // gross
  weightMonds: number; // gross monds
  kaatKg: number;
  moistureLossKg: number;
  netWeightKg: number;
  netWeightMonds: number;
  pricePerMond: number;
  netAmount: number;
  isDirect: boolean; // half of a direct sale — never enters inventory
  sourcePurchaseId: number | null; // the paired Purchase of a direct sale
  buyer: Buyer;
  cropType: CropType;
}

// A direct sale: buying from a customer and shipping straight to a buyer, so the
// crop never enters inventory. Stored as a linked Purchase + Sale pair and keyed
// by the purchase id.
export interface DirectSale extends Purchase {
  directSale: Sale;
}

export interface LedgerRow {
  id: number;
  date: string;
  type: 'CREDIT' | 'DEBIT';
  amount: number;
  description: string | null;
  balance: number;
  purchase: (Purchase & { cropType: CropType }) | null;
  payment: Payment | null;
}

export interface LedgerResponse {
  customer: Customer;
  entries: LedgerRow[];
}

export interface Settings {
  id: number;
  maundKg: number;
  kaatKgPerBag: number;
  vibrationKgPer100Monds: number;
  currency: string;
  shopName: string;
  shopAddress: string | null;
  shopPhone: string | null;
  defaultLanguage: 'en' | 'ur';
}

export interface InventoryItem {
  crop: CropType;
  netKg: number;
  rawKg: number;
  monds: number;
  purchaseCount: number;
  saleCount: number;
}

export interface InventoryHistoryEntry {
  id: string;
  date: string;
  type: 'PURCHASE' | 'SALE';
  purchaseId: number | null;
  saleId: number | null;
  party: string;
  netKg: number;
  rawKg: number;
  monds: number;
  runningNetKg: number;
  runningRawKg: number;
}

export interface InventoryHistoryResponse {
  crop: CropType;
  netKg: number;
  rawKg: number;
  monds: number;
  entries: InventoryHistoryEntry[];
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE';

export interface AuditLogEntry {
  id: number;
  action: AuditAction;
  module: string;
  entityId: number | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  summary: string | null;
  userId: number | null;
  username: string;
  createdAt: string;
}

export interface DashboardSummary {
  customerCount: number;
  cropCount: number;
  purchaseCount: number;
  today: { count: number; weightKg: number; netBill: number };
  todaySales: { count: number; netAmount: number };
  totalPayable: number;
  totalReceivable: number;
  buyersOwe: number;
  totalInAccounts: number;
  recentPurchases: Purchase[];
}

// ---- Reports ----------------------------------------------------------

export interface SalesReport {
  items: Sale[];
  totals: { count: number; netWeightKg: number; netWeightMonds: number; netAmount: number };
}

export interface PurchasesReport {
  items: Purchase[];
  totals: { count: number; weightKg: number; weightMonds: number; transportCost: number; netBill: number };
}

export interface CropReportRow {
  crop: CropType;
  purchased: { count: number; kg: number; monds: number; amount: number };
  sold: { count: number; kg: number; monds: number; amount: number };
}

export interface CropsReport {
  items: CropReportRow[];
  totals: { purchasedKg: number; purchasedAmount: number; soldKg: number; soldAmount: number };
}

export interface ProfitReportRow {
  crop: CropType;
  purchasedMonds: number;
  cost: number;
  soldMonds: number;
  revenue: number;
  avgBuy: number | null;
  avgSell: number | null;
  margin: number;
  marginPct: number | null;
}

export interface ProfitReport {
  items: ProfitReportRow[];
  totals: { cost: number; revenue: number; margin: number };
}

export interface BalanceParty {
  id: number;
  name: string;
  phone: string | null;
  balance: number;
}

export interface BalancesReport {
  customers: BalanceParty[];
  buyers: BalanceParty[];
  totals: {
    payableToCustomers: number;
    receivableFromCustomers: number;
    buyersOwe: number;
    buyerAdvances: number;
  };
}

export interface CashflowItem {
  id: string;
  date: string;
  direction: 'IN' | 'OUT';
  party: string;
  accountName: string | null;
  description: string | null;
  amount: number;
}

export interface CashflowReport {
  items: CashflowItem[];
  totals: { totalIn: number; totalOut: number; net: number };
}

export interface InventoryReportRow {
  crop: CropType;
  openingKg: number;
  openingMonds: number;
  inKg: number;
  inMonds: number;
  outKg: number;
  outMonds: number;
  closingKg: number;
  closingMonds: number;
}

export interface InventoryReport {
  items: InventoryReportRow[];
  totals: { openingKg: number; inKg: number; outKg: number; closingKg: number };
}

export type LicenseStatusCode =
  | 'NOT_ACTIVATED'
  | 'ACTIVE'
  | 'EXPIRING_SOON'
  | 'GRACE'
  | 'EXPIRED'
  | 'INVALID'
  | 'TAMPERED';

export interface LicenseStatus {
  status: LicenseStatusCode;
  /** When true the server refuses every create/update/delete. */
  readOnly: boolean;
  reason: string | null;
  customer: string | null;
  licenseId: string | null;
  expiresAt: string | null;
  graceEndsAt: string | null;
  daysRemaining: number | null;
  installId: string | null;
  checkedAt: string | null;
}
