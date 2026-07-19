import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { money, num, formatDate } from '@/lib/utils';
import { PageLoader } from '@/components/ui/Spinner';
import type { PurchasesReport as PurchasesReportData } from '@/types';

export function PurchasesReport({ params }: { params: Record<string, unknown> }) {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ['report-purchases', params],
    queryFn: async () => (await api.get<PurchasesReportData>('/reports/purchases', { params })).data,
    placeholderData: keepPreviousData,
  });

  if (isLoading || !data) return <PageLoader />;

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm print:border-0 print:shadow-none">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
          <tr>
            <th className="px-3 py-2 text-start">{t('purchases.date')}</th>
            <th className="px-3 py-2 text-start">{t('purchases.customer')}</th>
            <th className="px-3 py-2 text-start">{t('purchases.crop')}</th>
            <th className="px-3 py-2 text-end">{t('purchases.netWeight')}</th>
            <th className="px-3 py-2 text-end">{t('purchases.monds')}</th>
            <th className="px-3 py-2 text-end">{t('purchases.pricePerMond')}</th>
            <th className="px-3 py-2 text-end">{t('purchases.transport')}</th>
            <th className="px-3 py-2 text-end">{t('purchases.netBill')}</th>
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
          {data.items.map((p) => (
            <tr key={p.id}>
              <td className="px-3 py-2 whitespace-nowrap">{formatDate(p.date)}</td>
              <td className="px-3 py-2 font-medium">{p.customer.name}</td>
              <td className="px-3 py-2">{p.cropType.name}</td>
              <td className="px-3 py-2 text-end">{num(p.weightKg)}</td>
              <td className="px-3 py-2 text-end">{num(p.weightMonds, 4)}</td>
              <td className="px-3 py-2 text-end">{num(p.pricePerMond)}</td>
              <td className="px-3 py-2 text-end">{money(p.transportCost)}</td>
              <td className="px-3 py-2 text-end font-semibold">{money(p.netBill)}</td>
            </tr>
          ))}
        </tbody>
        {data.items.length > 0 && (
          <tfoot className="border-t-2 border-gray-300 bg-gray-50 font-semibold">
            <tr>
              <td className="px-3 py-2" colSpan={3}>
                {t('reports.totals')} ({data.totals.count})
              </td>
              <td className="px-3 py-2 text-end">{num(data.totals.weightKg)}</td>
              <td className="px-3 py-2 text-end">{num(data.totals.weightMonds, 4)}</td>
              <td className="px-3 py-2"></td>
              <td className="px-3 py-2 text-end">{money(data.totals.transportCost)}</td>
              <td className="px-3 py-2 text-end">{money(data.totals.netBill)}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
