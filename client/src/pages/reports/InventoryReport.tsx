import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { num } from '@/lib/utils';
import { PageLoader } from '@/components/ui/Spinner';
import type { InventoryReport as InventoryReportData } from '@/types';

export function InventoryReport({ params }: { params: Record<string, unknown> }) {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ['report-inventory', params],
    queryFn: async () => (await api.get<InventoryReportData>('/reports/inventory', { params })).data,
    placeholderData: keepPreviousData,
  });

  if (isLoading || !data) return <PageLoader />;

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm print:border-0 print:shadow-none">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
          <tr>
            <th className="px-3 py-2 text-start">{t('sales.crop')}</th>
            <th className="px-3 py-2 text-end">{t('reports.opening')}</th>
            <th className="px-3 py-2 text-end">{t('reports.in')}</th>
            <th className="px-3 py-2 text-end">{t('reports.out')}</th>
            <th className="px-3 py-2 text-end">{t('reports.closing')}</th>
            <th className="px-3 py-2 text-end">{t('reports.closingMonds')}</th>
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
          {data.items.map((r) => (
            <tr key={r.crop.id}>
              <td className="px-3 py-2 font-medium">{r.crop.name}</td>
              <td className="px-3 py-2 text-end">{num(r.openingKg)}</td>
              <td className="px-3 py-2 text-end text-brand-700">{num(r.inKg)}</td>
              <td className="px-3 py-2 text-end text-red-600">{num(r.outKg)}</td>
              <td className="px-3 py-2 text-end font-semibold">{num(r.closingKg)}</td>
              <td className="px-3 py-2 text-end">{num(r.closingMonds, 4)}</td>
            </tr>
          ))}
        </tbody>
        {data.items.length > 0 && (
          <tfoot className="border-t-2 border-gray-300 bg-gray-50 font-semibold">
            <tr>
              <td className="px-3 py-2">{t('reports.totals')}</td>
              <td className="px-3 py-2 text-end">{num(data.totals.openingKg)}</td>
              <td className="px-3 py-2 text-end">{num(data.totals.inKg)}</td>
              <td className="px-3 py-2 text-end">{num(data.totals.outKg)}</td>
              <td className="px-3 py-2 text-end">{num(data.totals.closingKg)}</td>
              <td className="px-3 py-2"></td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
