import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil, Trash2, Printer, Search } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { money, num, formatDate } from '@/lib/utils';
import { PageHeader, Button } from '@/components/Layout';
import { Select } from '@/components/ui/Input';
import { PageLoader } from '@/components/ui/Spinner';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { DirectSaleForm } from '@/components/DirectSaleForm';
import { useAuth } from '@/auth';
import type { Buyer, CropType, Customer, DirectSale, Paginated } from '@/types';

export function DirectSales() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { can } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [cropTypeId, setCropTypeId] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<DirectSale | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['direct-sales', search, cropTypeId, page],
    queryFn: async () =>
      (
        await api.get<Paginated<DirectSale>>('/direct-sales', {
          params: { search, cropTypeId: cropTypeId || undefined, page },
        })
      ).data,
    placeholderData: keepPreviousData,
  });

  const { data: crops } = useQuery({
    queryKey: ['crops'],
    queryFn: async () => (await api.get<CropType[]>('/crops')).data,
  });

  // Both party lists are loaded in full for the searchable dropdowns in the form.
  const { data: customersResp } = useQuery({
    queryKey: ['customers', 'all'],
    queryFn: async () =>
      (await api.get<Paginated<Customer>>('/customers', { params: { pageSize: 1000 } })).data,
  });
  const { data: buyersResp } = useQuery({
    queryKey: ['buyers', 'all'],
    queryFn: async () =>
      (await api.get<Paginated<Buyer>>('/buyers', { params: { pageSize: 1000 } })).data,
  });

  // The Purchases/Sales lists link here with ?edit=<purchaseId> for direct rows,
  // since those pages refuse to edit half a pair.
  const editId = searchParams.get('edit');
  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    api
      .get<DirectSale>(`/direct-sales/${editId}`)
      .then(({ data: row }) => {
        if (cancelled) return;
        setEditing(row);
        setOpen(true);
      })
      .catch((e) => toast.error(errorMessage(e)))
      .finally(() => {
        if (!cancelled) setSearchParams({}, { replace: true });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);

  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/direct-sales/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['direct-sales'] });
      qc.invalidateQueries({ queryKey: ['purchases'] });
      qc.invalidateQueries({ queryKey: ['sales'] });
      qc.invalidateQueries({ queryKey: ['customers'] });
      qc.invalidateQueries({ queryKey: ['buyers'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(t('common.delete'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const openNew = () => {
    setEditing(null);
    setOpen(true);
  };
  const openEdit = (d: DirectSale) => {
    setEditing(d);
    setOpen(true);
  };
  const onDelete = async (d: DirectSale) => {
    if (await confirm(t('directSales.deleteConfirm'))) del.mutate(d.id);
  };

  return (
    <div>
      <PageHeader title={t('directSales.title')}>
        {can('directSales', 'create') && (
          <Button onClick={openNew}>
            <Plus size={16} /> {t('directSales.add')}
          </Button>
        )}
      </PageHeader>

      <p className="mb-3 text-sm text-gray-500">{t('directSales.hint')}</p>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 shadow-sm sm:max-w-sm">
          <Search size={16} className="text-gray-400" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t('directSales.searchPlaceholder')}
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
          <option value="">{t('purchases.allCrops')}</option>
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
                  <th className="px-3 py-2 text-start">{t('purchases.date')}</th>
                  <th className="px-3 py-2 text-start">{t('directSales.customer')}</th>
                  <th className="px-3 py-2 text-start">{t('directSales.buyer')}</th>
                  <th className="px-3 py-2 text-start">{t('purchases.crop')}</th>
                  <th className="px-3 py-2 text-end">{t('purchases.netWeight')}</th>
                  <th className="px-3 py-2 text-end">{t('directSales.payCustomer')}</th>
                  <th className="px-3 py-2 text-end">{t('directSales.buyerOwes')}</th>
                  <th className="px-3 py-2 text-end">{t('directSales.margin')}</th>
                  <th className="px-3 py-2 text-end">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data?.items.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-6 text-center text-gray-400">
                      {t('directSales.empty')}
                    </td>
                  </tr>
                )}
                {data?.items.map((d) => {
                  const margin = Math.round((d.directSale.netAmount - d.netBill) * 100) / 100;
                  return (
                    <tr key={d.id}>
                      <td className="px-3 py-2 whitespace-nowrap">{formatDate(d.date)}</td>
                      <td className="px-3 py-2 font-medium">{d.customer.name}</td>
                      <td className="px-3 py-2 font-medium">{d.directSale.buyer.name}</td>
                      <td className="px-3 py-2">{d.cropType.name}</td>
                      <td className="px-3 py-2 text-end">{num(d.weightKg)}</td>
                      <td className="px-3 py-2 text-end">{money(d.netBill)}</td>
                      <td className="px-3 py-2 text-end">{money(d.directSale.netAmount)}</td>
                      <td
                        className={`px-3 py-2 text-end font-semibold ${margin < 0 ? 'text-red-600' : 'text-brand-700'}`}
                      >
                        {money(margin)}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex justify-end gap-1">
                          {/* Each party gets their own document. */}
                          <Button
                            variant="ghost"
                            size="sm"
                            title={t('directSales.printPurchase')}
                            onClick={() => window.open(`/print/receipt/${d.id}`, '_blank')}
                          >
                            <Printer size={15} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            title={t('directSales.printSale')}
                            onClick={() =>
                              window.open(`/print/sale-receipt/${d.directSale.id}`, '_blank')
                            }
                          >
                            <Printer size={15} className="text-brand-700" />
                          </Button>
                          {can('directSales', 'update') && (
                            <Button variant="ghost" size="sm" onClick={() => openEdit(d)}>
                              <Pencil size={15} />
                            </Button>
                          )}
                          {can('directSales', 'delete') && (
                            <Button variant="ghost" size="sm" onClick={() => onDelete(d)}>
                              <Trash2 size={15} className="text-red-600" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={data?.page ?? 1} totalPages={data?.totalPages ?? 1} onChange={setPage} />
        </>
      )}

      <DirectSaleForm
        open={open}
        onClose={() => setOpen(false)}
        editing={editing}
        customers={customersResp?.items ?? []}
        buyers={buyersResp?.items ?? []}
        crops={crops ?? []}
      />
    </div>
  );
}
