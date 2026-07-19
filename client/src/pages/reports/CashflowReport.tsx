import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { money, formatDate } from '@/lib/utils';
import { PageLoader } from '@/components/ui/Spinner';
import type { CashflowReport as CashflowReportData } from '@/types';

export function CashflowReport({ params }: { params: Record<string, unknown> }) {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ['report-cashflow', params],
    queryFn: async () => (await api.get<CashflowReportData>('/reports/cashflow', { params })).data,
    placeholderData: keepPreviousData,
  });

  if (isLoading || !data) return <PageLoader />;

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm print:border-0 print:shadow-none">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
          <tr>
            <th className="px-3 py-2 text-start">{t('sales.date')}</th>
            <th className="px-3 py-2 text-start">{t('reports.party')}</th>
            <th className="px-3 py-2 text-start">{t('buyerPayment.account')}</th>
            <th className="px-3 py-2 text-start">{t('ledger.description')}</th>
            <th className="px-3 py-2 text-end">{t('reports.moneyIn')}</th>
            <th className="px-3 py-2 text-end">{t('reports.moneyOut')}</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {data.items.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-6 text-center text-gray-400">
                {t('common.noData')}
              </td>
            </tr>
          )}
          {data.items.map((it) => (
            <tr key={it.id}>
              <td className="px-3 py-2 whitespace-nowrap">{formatDate(it.date)}</td>
              <td className="px-3 py-2 font-medium">{it.party}</td>
              <td className="px-3 py-2 text-gray-600">{it.accountName || '—'}</td>
              <td className="px-3 py-2 text-gray-600">{it.description || '—'}</td>
              <td className="px-3 py-2 text-end text-brand-700">
                {it.direction === 'IN' ? money(it.amount) : ''}
              </td>
              <td className="px-3 py-2 text-end text-red-600">
                {it.direction === 'OUT' ? money(it.amount) : ''}
              </td>
            </tr>
          ))}
        </tbody>
        {data.items.length > 0 && (
          <tfoot className="border-t-2 border-gray-300 bg-gray-50 font-semibold">
            <tr>
              <td className="px-3 py-2" colSpan={4}>
                {t('reports.net')}: {money(data.totals.net)}
              </td>
              <td className="px-3 py-2 text-end text-brand-700">{money(data.totals.totalIn)}</td>
              <td className="px-3 py-2 text-end text-red-600">{money(data.totals.totalOut)}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
