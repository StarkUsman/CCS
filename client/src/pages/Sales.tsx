import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil, Trash2, Search, Printer } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { money, num, formatDate } from '@/lib/utils';
import { PageHeader, Button } from '@/components/Layout';
import { Select } from '@/components/ui/Input';
import { PageLoader } from '@/components/ui/Spinner';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { SaleForm } from '@/components/SaleForm';
import { DirectBadge } from './Purchases';
import { useAuth } from '@/auth';
import type { CropType, Buyer, Paginated, Sale } from '@/types';

export function Sales() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { can } = useAuth();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [cropTypeId, setCropTypeId] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Sale | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['sales', search, cropTypeId, page],
    queryFn: async () =>
      (
        await api.get<Paginated<Sale>>('/sales', {
          params: { search, cropTypeId: cropTypeId || undefined, page },
        })
      ).data,
    placeholderData: keepPreviousData,
  });

  const { data: crops } = useQuery({
    queryKey: ['crops'],
    queryFn: async () => (await api.get<CropType[]>('/crops')).data,
  });

  // Load all buyers for the searchable dropdown in the form.
  const { data: buyersResp } = useQuery({
    queryKey: ['buyers', 'all'],
    queryFn: async () =>
      (await api.get<Paginated<Buyer>>('/buyers', { params: { pageSize: 1000 } })).data,
  });

  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/sales/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sales'] });
      qc.invalidateQueries({ queryKey: ['buyers'] });
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(t('common.delete'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const openNew = () => {
    setEditing(null);
    setOpen(true);
  };
  const openEdit = (s: Sale) => {
    setEditing(s);
    setOpen(true);
  };
  const onDelete = async (s: Sale) => {
    if (await confirm(t('sales.deleteConfirm'))) del.mutate(s.id);
  };

  return (
    <div>
      <PageHeader title={t('sales.title')}>
        {can('sales', 'create') && (
          <Button onClick={openNew}>
            <Plus size={16} /> {t('sales.add')}
          </Button>
        )}
      </PageHeader>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 shadow-sm sm:max-w-sm">
          <Search size={16} className="text-gray-400" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t('sales.searchPlaceholder')}
            className="w-full text-sm focus:outline-none"
          />
        </div>
        <Select
          value={cropTypeId}
          onChange={(e) => {
            setCropTypeId(e.target.value);
            setPage(1);
          }}
          className="sm:w-48"
        >
          <option value="">{t('sales.allCrops')}</option>
          {crops?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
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
                  <th className="px-3 py-2 text-end">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data?.items.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-6 text-center text-gray-400">
                      {t('common.noData')}
                    </td>
                  </tr>
                )}
                {data?.items.map((s) => (
                  <tr key={s.id}>
                    <td className="px-3 py-2 font-medium text-gray-500">#{s.id}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{formatDate(s.date)}</td>
                    <td className="px-3 py-2 font-medium">{s.buyer.name}</td>
                    <td className="px-3 py-2">
                      {s.cropType.name}
                      {s.isDirect && <DirectBadge label={t('directSales.badge')} />}
                    </td>
                    <td className="px-3 py-2 text-end">{num(s.netWeightKg)}</td>
                    <td className="px-3 py-2 text-end">{num(s.netWeightMonds, 4)}</td>
                    <td className="px-3 py-2 text-end">{num(s.pricePerMond)}</td>
                    <td className="px-3 py-2 text-end font-semibold">{money(s.netAmount)}</td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => window.open(`/print/sale-receipt/${s.id}`, '_blank')}
                        >
                          <Printer size={15} />
                        </Button>
                        {/* A direct sale is a purchase+sale pair, so it can only
                            be edited or deleted from the Direct Sales page. */}
                        {s.isDirect ? (
                          can('directSales', 'update') &&
                          s.sourcePurchaseId != null && (
                            <Button
                              variant="ghost"
                              size="sm"
                              title={t('directSales.editThere')}
                              onClick={() => navigate(`/direct-sales?edit=${s.sourcePurchaseId}`)}
                            >
                              <Pencil size={15} />
                            </Button>
                          )
                        ) : (
                          <>
                            {can('sales', 'update') && (
                              <Button variant="ghost" size="sm" onClick={() => openEdit(s)}>
                                <Pencil size={15} />
                              </Button>
                            )}
                            {can('sales', 'delete') && (
                              <Button variant="ghost" size="sm" onClick={() => onDelete(s)}>
                                <Trash2 size={15} className="text-red-600" />
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data?.page ?? 1} totalPages={data?.totalPages ?? 1} onChange={setPage} />
        </>
      )}

      <SaleForm
        open={open}
        onClose={() => setOpen(false)}
        editing={editing}
        buyers={buyersResp?.items ?? []}
        crops={crops ?? []}
      />
    </div>
  );
}
