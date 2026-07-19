import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Printer } from 'lucide-react';
import { api } from '@/lib/api';
import { num, formatDateTime } from '@/lib/utils';
import { PageHeader, Button } from '@/components/Layout';
import { PageLoader } from '@/components/ui/Spinner';
import type { InventoryHistoryResponse } from '@/types';

function StockBox({ label, value, unit, strong }: { label: string; value: string; unit?: string; strong?: boolean }) {
  return (
    <div className="inline-flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-5 py-3 shadow-sm">
      <span className="text-sm text-gray-500">{label}</span>
      <span className={`text-xl font-bold ${strong ? 'text-brand-700' : 'text-gray-700'}`}>
        {value}
        {unit && <span className="ml-1 text-xs font-normal text-gray-400">{unit}</span>}
      </span>
    </div>
  );
}

export function InventoryHistory() {
  const { t } = useTranslation();
  const { cropId } = useParams();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['inventory', cropId],
    queryFn: async () =>
      (await api.get<InventoryHistoryResponse>(`/inventory/${cropId}`)).data,
  });

  if (isLoading || !data) return <PageLoader />;

  const { crop, netKg, rawKg, monds, entries } = data;

  return (
    <div>
      <PageHeader title={t('inventory.historyFor', { name: crop.name })}>
        <Button variant="outline" onClick={() => navigate('/inventory')}>
          <ArrowLeft size={16} /> {t('common.back')}
        </Button>
        <Button variant="outline" onClick={() => window.open(`/print/inventory/${cropId}`, '_blank')}>
          <Printer size={16} /> {t('common.print')}
        </Button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <StockBox label={t('inventory.netStock')} value={num(netKg)} unit="kg" strong />
        <StockBox label={t('inventory.rawStock')} value={num(rawKg)} unit="kg" />
        <StockBox label={t('inventory.monds')} value={num(monds, 4)} />
      </div>

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-2 text-start">{t('ledger.date')}</th>
              <th className="px-4 py-2 text-start">{t('inventory.party')}</th>
              <th className="px-4 py-2 text-end">{t('inventory.netStock')}</th>
              <th className="px-4 py-2 text-end">{t('inventory.rawStock')}</th>
              <th className="px-4 py-2 text-end">{t('inventory.monds')}</th>
              <th className="px-4 py-2 text-end">{t('inventory.runningNet')}</th>
              <th className="px-4 py-2 text-end">{t('inventory.runningRaw')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {entries.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-gray-400">
                  {t('inventory.empty')}
                </td>
              </tr>
            )}
            {entries.map((e) => {
              const isSale = e.type === 'SALE';
              const sign = isSale ? '−' : '+';
              return (
                <tr key={e.id}>
                  <td className="px-4 py-2 whitespace-nowrap">{formatDateTime(e.date)}</td>
                  <td className="px-4 py-2">
                    <span
                      className={`me-2 rounded px-1.5 py-0.5 text-xs font-medium ${
                        isSale ? 'bg-red-100 text-red-700' : 'bg-brand-100 text-brand-700'
                      }`}
                    >
                      {isSale ? t('inventory.sale') : t('inventory.purchase')}
                    </span>
                    {e.party}
                  </td>
                  <td className={`px-4 py-2 text-end ${isSale ? 'text-red-600' : 'text-brand-700'}`}>
                    {sign}
                    {num(e.netKg)}
                  </td>
                  <td className="px-4 py-2 text-end text-gray-600">
                    {sign}
                    {num(e.rawKg)}
                  </td>
                  <td className="px-4 py-2 text-end text-gray-600">{num(e.monds, 4)}</td>
                  <td className="px-4 py-2 text-end font-medium">{num(e.runningNetKg)}</td>
                  <td className="px-4 py-2 text-end font-medium">{num(e.runningRawKg)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
