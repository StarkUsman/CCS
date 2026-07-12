import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { History } from 'lucide-react';
import { api } from '@/lib/api';
import { num } from '@/lib/utils';
import { PageHeader, Button } from '@/components/Layout';
import { PageLoader } from '@/components/ui/Spinner';
import type { InventoryItem } from '@/types';

export function Inventory() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['inventory'],
    queryFn: async () => (await api.get<InventoryItem[]>('/inventory')).data,
  });

  if (isLoading) return <PageLoader />;

  return (
    <div>
      <PageHeader title={t('inventory.title')} />

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-2 text-start">{t('purchases.crop')}</th>
              <th className="px-4 py-2 text-end">{t('inventory.netStock')}</th>
              <th className="px-4 py-2 text-end">{t('inventory.rawStock')}</th>
              <th className="px-4 py-2 text-end">{t('inventory.monds')}</th>
              <th className="px-4 py-2 text-end">{t('inventory.purchases')}</th>
              <th className="px-4 py-2 text-end">{t('inventory.sales')}</th>
              <th className="px-4 py-2 text-end">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data?.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-gray-400">
                  {t('common.noData')}
                </td>
              </tr>
            )}
            {data?.map((it) => (
              <tr key={it.crop.id}>
                <td className="px-4 py-2 font-medium">{it.crop.name}</td>
                <td className="px-4 py-2 text-end font-semibold text-brand-700">
                  {num(it.netKg)} <span className="text-xs font-normal text-gray-400">kg</span>
                </td>
                <td className="px-4 py-2 text-end text-gray-700">
                  {num(it.rawKg)} <span className="text-xs text-gray-400">kg</span>
                </td>
                <td className="px-4 py-2 text-end text-gray-700">{num(it.monds, 4)}</td>
                <td className="px-4 py-2 text-end text-gray-500">{num(it.purchaseCount, 0)}</td>
                <td className="px-4 py-2 text-end text-gray-500">{num(it.saleCount, 0)}</td>
                <td className="px-4 py-2">
                  <div className="flex justify-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate(`/inventory/${it.crop.id}`)}
                      title={t('inventory.history')}
                    >
                      <History size={15} />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
