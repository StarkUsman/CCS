import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { money, num, formatDate } from '@/lib/utils';
import { PageLoader } from '@/components/ui/Spinner';
import type { SalesReport as SalesReportData } from '@/types';

export function SalesReport({ params }: { params: Record<string, unknown> }) {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ['report-sales', params],
    queryFn: async () => (await api.get<SalesReportData>('/reports/sales', { params })).data,
    placeholderData: keepPreviousData,
  });

  if (isLoading || !data) return <PageLoader />;

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm print:border-0 print:shadow-none">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
          <tr>
            <th className="px-3 py-2 text-start">{t('sales.orderNo')}</th>
            <th className="px-3 py-2 text-start">{t('sales.date')}</th>
            <th className="px-3 py-2 text-start">{t('sales.buyer')}</th>
            <th className="px-3 py-2 text-start">{t('sales.crop')}</th>
            <th className="px-3 py-2 text-end">{t('sales.netWeight')}</th>
            <th className="px-3 py-2 text-end">{t('sales.netWeightMonds')}</th>
            <th className="px-3 py-2 text-end">{t('sales.pricePerMond')}</th>
            <th className="px-3 py-2 text-end">{t('sales.netAmount')}</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {data.items.length === 0 && (
            <tr>
              <td colSpan={8} className="px-4 py-6 text-center text-gray-400">
                {t('common.noData')}
              </td>
            </tr>
          )}
          {data.items.map((s) => (
            <tr key={s.id}>
              <td className="px-3 py-2 font-medium text-gray-500">#{s.id}</td>
              <td className="px-3 py-2 whitespace-nowrap">{formatDate(s.date)}</td>
              <td className="px-3 py-2 font-medium">{s.buyer.name}</td>
              <td className="px-3 py-2">{s.cropType.name}</td>
              <td className="px-3 py-2 text-end">{num(s.netWeightKg)}</td>
              <td className="px-3 py-2 text-end">{num(s.netWeightMonds, 4)}</td>
              <td className="px-3 py-2 text-end">{num(s.pricePerMond)}</td>
              <td className="px-3 py-2 text-end font-semibold">{money(s.netAmount)}</td>
            </tr>
          ))}
        </tbody>
        {data.items.length > 0 && (
          <tfoot className="border-t-2 border-gray-300 bg-gray-50 font-semibold">
            <tr>
              <td className="px-3 py-2" colSpan={4}>
                {t('reports.totals')} ({data.totals.count})
              </td>
              <td className="px-3 py-2 text-end">{num(data.totals.netWeightKg)}</td>
              <td className="px-3 py-2 text-end">{num(data.totals.netWeightMonds, 4)}</td>
              <td className="px-3 py-2"></td>
              <td className="px-3 py-2 text-end">{money(data.totals.netAmount)}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
