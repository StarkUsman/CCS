import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { money, num } from '@/lib/utils';
import { PageLoader } from '@/components/ui/Spinner';
import type { ProfitReport as ProfitReportData } from '@/types';

export function ProfitReport({ params }: { params: Record<string, unknown> }) {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ['report-profit', params],
    queryFn: async () => (await api.get<ProfitReportData>('/reports/profit', { params })).data,
    placeholderData: keepPreviousData,
  });

  if (isLoading || !data) return <PageLoader />;

  return (
    <div>
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm print:border-0 print:shadow-none">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-3 py-2 text-start">{t('sales.crop')}</th>
              <th className="px-3 py-2 text-end">{t('reports.purchased')} ({t('reports.monds')})</th>
              <th className="px-3 py-2 text-end">{t('reports.cost')}</th>
              <th className="px-3 py-2 text-end">{t('reports.sold')} ({t('reports.monds')})</th>
              <th className="px-3 py-2 text-end">{t('reports.revenue')}</th>
              <th className="px-3 py-2 text-end">{t('reports.avgBuy')}</th>
              <th className="px-3 py-2 text-end">{t('reports.avgSell')}</th>
              <th className="px-3 py-2 text-end">{t('reports.margin')}</th>
              <th className="px-3 py-2 text-end">{t('reports.marginPct')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.items.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-6 text-center text-gray-400">
                  {t('common.noData')}
                </td>
              </tr>
            )}
            {data.items.map((r) => (
              <tr key={r.crop.id}>
                <td className="px-3 py-2 font-medium">{r.crop.name}</td>
                <td className="px-3 py-2 text-end">{num(r.purchasedMonds, 4)}</td>
                <td className="px-3 py-2 text-end">{money(r.cost)}</td>
                <td className="px-3 py-2 text-end">{num(r.soldMonds, 4)}</td>
                <td className="px-3 py-2 text-end">{money(r.revenue)}</td>
                <td className="px-3 py-2 text-end">{r.avgBuy == null ? '—' : num(r.avgBuy)}</td>
                <td className="px-3 py-2 text-end">{r.avgSell == null ? '—' : num(r.avgSell)}</td>
                <td className={`px-3 py-2 text-end font-semibold ${r.margin < 0 ? 'text-red-600' : 'text-brand-700'}`}>
                  {money(r.margin)}
                </td>
                <td className={`px-3 py-2 text-end ${r.margin < 0 ? 'text-red-600' : ''}`}>
                  {r.marginPct == null ? '—' : `${num(r.marginPct)}%`}
                </td>
              </tr>
            ))}
          </tbody>
          {data.items.length > 0 && (
            <tfoot className="border-t-2 border-gray-300 bg-gray-50 font-semibold">
              <tr>
                <td className="px-3 py-2">{t('reports.totals')}</td>
                <td className="px-3 py-2"></td>
                <td className="px-3 py-2 text-end">{money(data.totals.cost)}</td>
                <td className="px-3 py-2"></td>
                <td className="px-3 py-2 text-end">{money(data.totals.revenue)}</td>
                <td className="px-3 py-2"></td>
                <td className="px-3 py-2"></td>
                <td className={`px-3 py-2 text-end ${data.totals.margin < 0 ? 'text-red-600' : 'text-brand-700'}`}>
                  {money(data.totals.margin)}
                </td>
                <td className="px-3 py-2"></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="mt-2 text-xs text-gray-400">{t('reports.profitNote')}</p>
    </div>
  );
}
