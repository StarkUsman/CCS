import { useEffect, useMemo, useState } from 'react';
import { NavLink, useParams, Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Printer, Search } from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { PageHeader, Button } from '@/components/Layout';
import { Select } from '@/components/ui/Input';
import type { Account, Buyer, CropType, Customer, Paginated } from '@/types';
import { DateRangeFilter, DEFAULT_RANGE, toApiRange, rangeLabel, type RangeValue } from './DateRangeFilter';
import { ReportPrintHeader } from './ReportPrintHeader';
import { SalesReport } from './SalesReport';
import { PurchasesReport } from './PurchasesReport';
import { CropsReport } from './CropsReport';
import { ProfitReport } from './ProfitReport';
import { BalancesReport } from './BalancesReport';
import { CashflowReport } from './CashflowReport';
import { InventoryReport } from './InventoryReport';

type TabKey = 'sales' | 'purchases' | 'crops' | 'profit' | 'balances' | 'cashflow' | 'inventory';

interface TabConfig {
  labelKey: string;
  titleKey: string;
  hasDate: boolean;
  crop?: boolean;
  buyer?: boolean;
  customer?: boolean;
  account?: boolean;
  searchKey?: string;
}

const TABS: Record<TabKey, TabConfig> = {
  sales: { labelKey: 'reports.tabSales', titleKey: 'reports.tabSales', hasDate: true, crop: true, buyer: true, searchKey: 'reports.searchSales' },
  purchases: { labelKey: 'reports.tabPurchases', titleKey: 'reports.tabPurchases', hasDate: true, crop: true, customer: true, searchKey: 'reports.searchPurchases' },
  crops: { labelKey: 'reports.tabCrops', titleKey: 'reports.tabCrops', hasDate: true },
  profit: { labelKey: 'reports.tabProfit', titleKey: 'reports.tabProfit', hasDate: true, crop: true },
  balances: { labelKey: 'reports.tabBalances', titleKey: 'reports.tabBalances', hasDate: false, searchKey: 'reports.searchBalances' },
  cashflow: { labelKey: 'reports.tabCashflow', titleKey: 'reports.tabCashflow', hasDate: true, account: true, searchKey: 'reports.searchCashflow' },
  inventory: { labelKey: 'reports.tabInventory', titleKey: 'reports.tabInventory', hasDate: true, crop: true },
};

const TAB_ORDER = Object.keys(TABS) as TabKey[];

export function Reports() {
  const { t } = useTranslation();
  const { tab } = useParams();
  const active = (tab ?? 'sales') as TabKey;

  const [range, setRange] = useState<RangeValue>(DEFAULT_RANGE);
  const [search, setSearch] = useState('');
  const [cropTypeId, setCropTypeId] = useState('');
  const [buyerId, setBuyerId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [accountId, setAccountId] = useState('');

  // Reset entity + text filters when switching tabs.
  useEffect(() => {
    setSearch('');
    setCropTypeId('');
    setBuyerId('');
    setCustomerId('');
    setAccountId('');
  }, [active]);

  const cfg = TABS[active] as TabConfig | undefined;

  const { data: crops } = useQuery({
    queryKey: ['crops'],
    queryFn: async () => (await api.get<CropType[]>('/crops')).data,
    enabled: !!cfg?.crop,
  });
  const { data: buyersResp } = useQuery({
    queryKey: ['buyers', 'all'],
    queryFn: async () => (await api.get<Paginated<Buyer>>('/buyers', { params: { pageSize: 1000 } })).data,
    enabled: !!cfg?.buyer,
  });
  const { data: customersResp } = useQuery({
    queryKey: ['customers', 'all'],
    queryFn: async () => (await api.get<Paginated<Customer>>('/customers', { params: { pageSize: 1000 } })).data,
    enabled: !!cfg?.customer,
  });
  const { data: accounts } = useQuery({
    queryKey: ['accounts'],
    queryFn: async () => (await api.get<Account[]>('/accounts')).data,
    enabled: !!cfg?.account,
  });

  const params = useMemo(() => {
    if (!cfg) return {};
    return {
      ...(cfg.hasDate ? toApiRange(range) : {}),
      ...(cfg.searchKey && search.trim() ? { search: search.trim() } : {}),
      ...(cfg.crop && cropTypeId ? { cropTypeId } : {}),
      ...(cfg.buyer && buyerId ? { buyerId } : {}),
      ...(cfg.customer && customerId ? { customerId } : {}),
      ...(cfg.account && accountId ? { accountId } : {}),
    };
  }, [cfg, range, search, cropTypeId, buyerId, customerId, accountId]);

  if (!cfg) return <Navigate to="/reports/sales" replace />;

  // Print header label describing active filters.
  const filterLabels: string[] = [];
  if (cfg.crop && cropTypeId) filterLabels.push(crops?.find((c) => String(c.id) === cropTypeId)?.name ?? '');
  if (cfg.buyer && buyerId) filterLabels.push(buyersResp?.items.find((b) => String(b.id) === buyerId)?.name ?? '');
  if (cfg.customer && customerId) filterLabels.push(customersResp?.items.find((c) => String(c.id) === customerId)?.name ?? '');
  if (cfg.account && accountId) filterLabels.push(accounts?.find((a) => String(a.id) === accountId)?.name ?? '');
  if (cfg.searchKey && search.trim()) filterLabels.push(`"${search.trim()}"`);

  return (
    <div>
      <PageHeader title={t('reports.title')}>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer size={16} /> {t('common.print')}
        </Button>
      </PageHeader>

      {/* Tab bar */}
      <div className="no-print mb-4 flex flex-wrap gap-1 border-b border-gray-200">
        {TAB_ORDER.map((key) => (
          <NavLink
            key={key}
            to={`/reports/${key}`}
            className={({ isActive }) =>
              cn(
                '-mb-px border-b-2 px-3 py-2 text-sm font-medium',
                isActive
                  ? 'border-brand-600 text-brand-700'
                  : 'border-transparent text-gray-500 hover:text-gray-700',
              )
            }
          >
            {t(TABS[key].labelKey)}
          </NavLink>
        ))}
      </div>

      {/* Filter row */}
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        {cfg.searchKey && (
          <div className="flex flex-1 items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 shadow-sm sm:max-w-xs">
            <Search size={16} className="text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(cfg.searchKey)}
              className="w-full text-sm focus:outline-none"
            />
          </div>
        )}
        {cfg.crop && (
          <Select value={cropTypeId} onChange={(e) => setCropTypeId(e.target.value)} className="sm:w-44">
            <option value="">{t('reports.allCrops')}</option>
            {crops?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        )}
        {cfg.buyer && (
          <Select value={buyerId} onChange={(e) => setBuyerId(e.target.value)} className="sm:w-44">
            <option value="">{t('reports.allBuyers')}</option>
            {buyersResp?.items.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        )}
        {cfg.customer && (
          <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="sm:w-44">
            <option value="">{t('reports.allCustomers')}</option>
            {customersResp?.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        )}
        {cfg.account && (
          <Select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="sm:w-44">
            <option value="">{t('reports.allAccounts')}</option>
            {accounts?.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        )}
        {cfg.hasDate && <DateRangeFilter value={range} onChange={setRange} />}
      </div>

      <ReportPrintHeader
        title={t(cfg.titleKey)}
        range={cfg.hasDate ? rangeLabel(range) || t('reports.allTime') : undefined}
        filters={filterLabels.filter(Boolean).join(' · ') || undefined}
      />

      {active === 'sales' && <SalesReport params={params} />}
      {active === 'purchases' && <PurchasesReport params={params} />}
      {active === 'crops' && <CropsReport params={params} />}
      {active === 'profit' && <ProfitReport params={params} />}
      {active === 'balances' && <BalancesReport params={params} />}
      {active === 'cashflow' && <CashflowReport params={params} />}
      {active === 'inventory' && <InventoryReport params={params} />}
    </div>
  );
}
