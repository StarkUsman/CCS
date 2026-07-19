import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { money, num } from '@/lib/utils';
import { PageLoader } from '@/components/ui/Spinner';
import type { CropsReport as CropsReportData } from '@/types';

export function CropsReport({ params }: { params: Record<string, unknown> }) {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ['report-crops', params],
    queryFn: async () => (await api.get<CropsReportData>('/reports/crops', { params })).data,
    placeholderData: keepPreviousData,
  });

  if (isLoading || !data) return <PageLoader />;

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm print:border-0 print:shadow-none">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
          <tr>
            <th className="px-3 py-2 text-start" rowSpan={2}>
              {t('sales.crop')}
            </th>
            <th className="border-s px-3 py-1 text-center" colSpan={3}>
              {t('reports.purchased')}
            </th>
            <th className="border-s px-3 py-1 text-center" colSpan={3}>
              {t('reports.sold')}
            </th>
          </tr>
          <tr>
            <th className="border-s px-3 py-1 text-end">{t('reports.count')}</th>
            <th className="px-3 py-1 text-end">{t('reports.weight')}</th>
            <th className="px-3 py-1 text-end">{t('reports.amount')}</th>
            <th className="border-s px-3 py-1 text-end">{t('reports.count')}</th>
            <th className="px-3 py-1 text-end">{t('reports.weight')}</th>
            <th className="px-3 py-1 text-end">{t('reports.amount')}</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {data.items.length === 0 && (
            <tr>
              <td colSpan={7} className="px-4 py-6 text-center text-gray-400">
                {t('common.noData')}
              </td>
            </tr>
          )}
          {data.items.map((r) => (
            <tr key={r.crop.id}>
              <td className="px-3 py-2 font-medium">{r.crop.name}</td>
              <td className="border-s px-3 py-2 text-end">{r.purchased.count}</td>
              <td className="px-3 py-2 text-end">{num(r.purchased.kg)}</td>
              <td className="px-3 py-2 text-end">{money(r.purchased.amount)}</td>
              <td className="border-s px-3 py-2 text-end">{r.sold.count}</td>
              <td className="px-3 py-2 text-end">{num(r.sold.kg)}</td>
              <td className="px-3 py-2 text-end">{money(r.sold.amount)}</td>
            </tr>
          ))}
        </tbody>
        {data.items.length > 0 && (
          <tfoot className="border-t-2 border-gray-300 bg-gray-50 font-semibold">
            <tr>
              <td className="px-3 py-2">{t('reports.totals')}</td>
              <td className="border-s px-3 py-2"></td>
              <td className="px-3 py-2 text-end">{num(data.totals.purchasedKg)}</td>
              <td className="px-3 py-2 text-end">{money(data.totals.purchasedAmount)}</td>
              <td className="border-s px-3 py-2"></td>
              <td className="px-3 py-2 text-end">{num(data.totals.soldKg)}</td>
              <td className="px-3 py-2 text-end">{money(data.totals.soldAmount)}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
