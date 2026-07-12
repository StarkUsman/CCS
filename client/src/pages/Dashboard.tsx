import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ShoppingCart, Scale, ArrowUpCircle, ArrowDownCircle, Users, Landmark, TrendingUp, HandCoins } from 'lucide-react';
import { api } from '@/lib/api';
import { money, num, formatDate } from '@/lib/utils';
import { PageHeader } from '@/components/Layout';
import { PageLoader } from '@/components/ui/Spinner';
import type { DashboardSummary } from '@/types';

function Stat({
  label,
  value,
  icon: Icon,
  tone = 'gray',
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  tone?: 'gray' | 'green' | 'red';
}) {
  const tones = {
    gray: 'text-gray-500 bg-gray-100',
    green: 'text-brand-600 bg-brand-100',
    red: 'text-red-600 bg-red-100',
  };
  return (
    <div className="flex items-center gap-4 rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <div className={`rounded-lg p-3 ${tones[tone]}`}>
        <Icon size={22} />
      </div>
      <div>
        <div className="text-sm text-gray-500">{label}</div>
        <div className="text-xl font-bold text-gray-800">{value}</div>
      </div>
    </div>
  );
}

export function Dashboard() {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get<DashboardSummary>('/dashboard/summary')).data,
  });

  if (isLoading || !data) return <PageLoader />;

  return (
    <div>
      <PageHeader title={t('dashboard.title')} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label={t('dashboard.todayPurchases')} value={num(data.today.count, 0)} icon={ShoppingCart} tone="green" />
        <Stat label={t('dashboard.todayWeight')} value={num(data.today.weightKg)} icon={Scale} />
        <Stat label={t('dashboard.todayValue')} value={money(data.today.netBill)} icon={ShoppingCart} />
        <Stat label={t('dashboard.todaySales')} value={num(data.todaySales.count, 0)} icon={TrendingUp} tone="green" />
        <Stat label={t('dashboard.todaySalesValue')} value={money(data.todaySales.netAmount)} icon={TrendingUp} />
        <Stat label={t('dashboard.totalPayable')} value={money(data.totalPayable)} icon={ArrowUpCircle} tone="green" />
        <Stat label={t('dashboard.totalReceivable')} value={money(data.totalReceivable)} icon={ArrowDownCircle} tone="red" />
        <Stat label={t('dashboard.buyersOwe')} value={money(data.buyersOwe)} icon={HandCoins} tone="red" />
        <Stat label={t('dashboard.totalInAccounts')} value={money(data.totalInAccounts)} icon={Landmark} tone="green" />
        <Stat label={t('dashboard.customers')} value={num(data.customerCount, 0)} icon={Users} />
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold text-gray-700">
        {t('dashboard.recent')}
      </h2>
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-start text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-2 text-start">{t('purchases.date')}</th>
              <th className="px-4 py-2 text-start">{t('purchases.customer')}</th>
              <th className="px-4 py-2 text-start">{t('purchases.crop')}</th>
              <th className="px-4 py-2 text-end">{t('purchases.monds')}</th>
              <th className="px-4 py-2 text-end">{t('purchases.netBill')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.recentPurchases.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-400">
                  {t('common.noData')}
                </td>
              </tr>
            )}
            {data.recentPurchases.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-2">{formatDate(p.date)}</td>
                <td className="px-4 py-2">{p.customer.name}</td>
                <td className="px-4 py-2">{p.cropType.name}</td>
                <td className="px-4 py-2 text-end">{num(p.weightMonds, 4)}</td>
                <td className="px-4 py-2 text-end font-medium">{money(p.netBill)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
