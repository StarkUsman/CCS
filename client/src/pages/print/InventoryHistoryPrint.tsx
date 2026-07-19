import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { num, formatDate } from '@/lib/utils';
import { PageLoader } from '@/components/ui/Spinner';
import { PrintShell } from './PrintShell';
import type { InventoryHistoryResponse } from '@/types';

export function InventoryHistoryPrint() {
  const { t } = useTranslation();
  const { cropId } = useParams();

  const { data, isLoading } = useQuery({
    queryKey: ['inventory', cropId],
    queryFn: async () => (await api.get<InventoryHistoryResponse>(`/inventory/${cropId}`)).data,
  });

  if (isLoading || !data) return <PageLoader />;
  const { crop, netKg, rawKg, monds, entries } = data;

  return (
    <PrintShell ready={!!data}>
      <h2 className="my-4 text-center text-lg font-semibold">
        {t('inventory.historyFor', { name: crop.name })}
      </h2>

      <div className="mb-4 flex justify-between text-sm">
        <span>
          {t('inventory.netStock')}: <strong>{num(netKg)} kg</strong>
        </span>
        <span>
          {t('inventory.rawStock')}: <strong>{num(rawKg)} kg</strong>
        </span>
        <span>
          {t('inventory.monds')}: <strong>{num(monds, 4)}</strong>
        </span>
      </div>

      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-y border-gray-400 text-xs uppercase text-gray-600">
            <th className="px-2 py-1.5 text-start">{t('ledger.date')}</th>
            <th className="px-2 py-1.5 text-start">{t('inventory.party')}</th>
            <th className="px-2 py-1.5 text-end">{t('inventory.netStock')}</th>
            <th className="px-2 py-1.5 text-end">{t('inventory.rawStock')}</th>
            <th className="px-2 py-1.5 text-end">{t('inventory.monds')}</th>
            <th className="px-2 py-1.5 text-end">{t('inventory.runningNet')}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => {
            const sign = e.type === 'SALE' ? '−' : '+';
            return (
              <tr key={e.id} className="border-b border-gray-200">
                <td className="px-2 py-1.5 whitespace-nowrap">{formatDate(e.date)}</td>
                <td className="px-2 py-1.5">
                  {(e.type === 'SALE' ? t('inventory.sale') : t('inventory.purchase')) + ' · ' + e.party}
                </td>
                <td className="px-2 py-1.5 text-end">{sign}{num(e.netKg)}</td>
                <td className="px-2 py-1.5 text-end">{sign}{num(e.rawKg)}</td>
                <td className="px-2 py-1.5 text-end">{num(e.monds, 4)}</td>
                <td className="px-2 py-1.5 text-end font-medium">{num(e.runningNetKg)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <p className="mt-8 text-center text-xs text-gray-400">
        {formatDate(new Date())} · {t('app.title')}
      </p>
    </PrintShell>
  );
}
