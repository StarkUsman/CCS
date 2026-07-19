import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { money } from '@/lib/utils';
import { PageLoader } from '@/components/ui/Spinner';
import type { BalancesReport as BalancesReportData, BalanceParty } from '@/types';

function SummaryCard({ label, value, tone }: { label: string; value: number; tone: 'brand' | 'red' }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-sm">
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`text-lg font-bold ${tone === 'red' ? 'text-red-600' : 'text-brand-700'}`}>
        {money(value)}
      </div>
    </div>
  );
}

function BalanceTable({
  title,
  rows,
  status,
}: {
  title: string;
  rows: BalanceParty[];
  status: (balance: number) => { label: string; tone: string };
}) {
  const { t } = useTranslation();
  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm print:border-0 print:shadow-none">
      <div className="border-b border-gray-100 bg-gray-50 px-4 py-2 text-sm font-semibold text-gray-700">
        {title}
      </div>
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
          <tr>
            <th className="px-4 py-2 text-start">{t('customers.name')}</th>
            <th className="px-4 py-2 text-start">{t('customers.phone')}</th>
            <th className="px-4 py-2 text-end">{t('customers.balance')}</th>
            <th className="px-4 py-2 text-end">{t('reports.status')}</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-6 text-center text-gray-400">
                {t('common.noData')}
              </td>
            </tr>
          )}
          {rows.map((r) => {
            const s = status(r.balance);
            return (
              <tr key={r.id}>
                <td className="px-4 py-2 font-medium">{r.name}</td>
                <td className="px-4 py-2 text-gray-600">{r.phone || '—'}</td>
                <td className="px-4 py-2 text-end font-medium">{money(Math.abs(r.balance))}</td>
                <td className={`px-4 py-2 text-end text-xs ${s.tone}`}>{s.label}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function BalancesReport({ params }: { params: Record<string, unknown> }) {
  const { t } = useTranslation();
  const [showZero, setShowZero] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['report-balances', params],
    queryFn: async () => (await api.get<BalancesReportData>('/reports/balances', { params })).data,
    placeholderData: keepPreviousData,
  });

  if (isLoading || !data) return <PageLoader />;

  const nonZero = (r: BalanceParty) => showZero || Math.abs(r.balance) >= 0.005;
  const customers = data.customers.filter(nonZero);
  const buyers = data.buyers.filter(nonZero);

  const customerStatus = (b: number) =>
    Math.abs(b) < 0.005
      ? { label: t('customers.settled'), tone: 'text-gray-500' }
      : b > 0
        ? { label: t('customers.payable'), tone: 'text-brand-700' }
        : { label: t('customers.receivable'), tone: 'text-red-600' };

  const buyerStatus = (b: number) =>
    Math.abs(b) < 0.005
      ? { label: t('buyers.settled'), tone: 'text-gray-500' }
      : b > 0
        ? { label: t('buyers.owes'), tone: 'text-red-600' }
        : { label: t('buyers.advance'), tone: 'text-brand-700' };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryCard label={t('reports.payableToCustomers')} value={data.totals.payableToCustomers} tone="red" />
        <SummaryCard label={t('reports.receivableFromCustomers')} value={data.totals.receivableFromCustomers} tone="brand" />
        <SummaryCard label={t('reports.buyersOwe')} value={data.totals.buyersOwe} tone="brand" />
        <SummaryCard label={t('reports.buyerAdvances')} value={data.totals.buyerAdvances} tone="red" />
      </div>

      <label className="no-print flex items-center gap-2 text-sm text-gray-600">
        <input type="checkbox" className="h-4 w-4" checked={showZero} onChange={(e) => setShowZero(e.target.checked)} />
        {t('reports.showZeroBalances')}
      </label>

      <BalanceTable title={t('reports.customers')} rows={customers} status={customerStatus} />
      <BalanceTable title={t('reports.buyers')} rows={buyers} status={buyerStatus} />
    </div>
  );
}
