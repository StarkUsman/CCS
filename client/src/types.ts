export interface CropType {
  id: number;
  name: string;
  price: number;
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
  rawWeightKg: number;
  weightKg: number; // saafi / net payable weight
  weightMonds: number; // saafi monds
  pricePerMond: number;
  transportCost: number;
  netBill: number; // final amount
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

export interface AccountEntryRow {
  id: number;
  date: string;
  type: AccountEntryType;
  amount: number;
  description: string | null;
  balance: number;
  paymentId: number | null;
  sellerPaymentId: number | null;
  payment: (Payment & { customer: Customer }) | null;
  sellerPayment: (SellerPayment & { seller: Seller }) | null;
}

export interface AccountLedgerResponse {
  account: Account;
  entries: AccountEntryRow[];
}

export interface Seller {
  id: number;
  name: string;
  phone: string | null;
  address: string | null;
  balance: number; // + = seller owes us, - = advance (we owe them)
}

export interface SellerPayment {
  id: number;
  sellerId: number;
  accountId: number | null;
  date: string;
  amount: number;
  receivedFrom: string | null;
  description: string | null;
  photoPath: string | null;
  account?: { id: number; name: string } | null;
}

export interface SellerLedgerRow {
  id: number;
  date: string;
  type: 'DEBIT' | 'CREDIT';
  amount: number;
  description: string | null;
  balance: number;
  payment: SellerPayment | null;
}

export interface SellerLedgerResponse {
  seller: Seller;
  entries: SellerLedgerRow[];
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
}

export interface InventoryHistoryEntry {
  id: number;
  date: string;
  type: 'PURCHASE' | 'SALE';
  purchaseId: number | null;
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

export interface DashboardSummary {
  customerCount: number;
  cropCount: number;
  purchaseCount: number;
  today: { count: number; weightKg: number; netBill: number };
  totalPayable: number;
  totalReceivable: number;
  totalInAccounts: number;
  recentPurchases: Purchase[];
}
