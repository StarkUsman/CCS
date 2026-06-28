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
  date: string;
  amount: number;
  recipientName: string | null;
  description: string | null;
  photoPath: string | null;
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
  recentPurchases: Purchase[];
}
