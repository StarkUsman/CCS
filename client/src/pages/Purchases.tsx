import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
import { PurchaseForm } from '@/components/PurchaseForm';
import { useAuth } from '@/auth';
import type { CropType, Customer, Paginated, Purchase } from '@/types';

export function Purchases() {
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
  const [editing, setEditing] = useState<Purchase | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['purchases', search, cropTypeId, page],
    queryFn: async () =>
      (
        await api.get<Paginated<Purchase>>('/purchases', {
          params: { search, cropTypeId: cropTypeId || undefined, page },
        })
      ).data,
    placeholderData: keepPreviousData,
  });

  const { data: crops } = useQuery({
    queryKey: ['crops'],
    queryFn: async () => (await api.get<CropType[]>('/crops')).data,
  });

  // Load all customers for the searchable dropdown in the form.
  const { data: customersResp } = useQuery({
    queryKey: ['customers', 'all'],
    queryFn: async () =>
      (await api.get<Paginated<Customer>>('/customers', { params: { pageSize: 1000 } })).data,
  });

  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/purchases/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['purchases'] });
      qc.invalidateQueries({ queryKey: ['customers'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(t('common.delete'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const openNew = () => {
    setEditing(null);
    setOpen(true);
  };
  const openEdit = (p: Purchase) => {
    setEditing(p);
    setOpen(true);
  };
  const onDelete = async (p: Purchase) => {
    if (await confirm(t('purchases.deleteConfirm'))) del.mutate(p.id);
  };
  const printReceipt = (p: Purchase) => {
    window.open(`/print/receipt/${p.id}`, '_blank');
  };

  return (
    <div>
      <PageHeader title={t('purchases.title')}>
        {can('purchases', 'create') && (
          <Button onClick={openNew}>
            <Plus size={16} /> {t('purchases.add')}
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
            placeholder={t('purchases.searchPlaceholder')}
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
                  <th className="px-3 py-2 text-start">{t('purchases.customer')}</th>
                  <th className="px-3 py-2 text-start">{t('purchases.crop')}</th>
                  <th className="px-3 py-2 text-end">{t('purchases.netWeight')}</th>
                  <th className="px-3 py-2 text-end">{t('purchases.monds')}</th>
                  <th className="px-3 py-2 text-end">{t('purchases.pricePerMond')}</th>
                  <th className="px-3 py-2 text-end">{t('purchases.netBill')}</th>
                  <th className="px-3 py-2 text-end">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data?.items.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-6 text-center text-gray-400">
                      {t('common.noData')}
                    </td>
                  </tr>
                )}
                {data?.items.map((p) => (
                  <tr key={p.id}>
                    <td className="px-3 py-2 whitespace-nowrap">{formatDate(p.date)}</td>
                    <td className="px-3 py-2 font-medium">{p.customer.name}</td>
                    <td className="px-3 py-2">
                      {p.cropType.name}
                      {p.isDirect && <DirectBadge label={t('directSales.badge')} />}
                    </td>
                    <td className="px-3 py-2 text-end">{num(p.weightKg)}</td>
                    <td className="px-3 py-2 text-end">{num(p.weightMonds, 4)}</td>
                    <td className="px-3 py-2 text-end">{num(p.pricePerMond)}</td>
                    <td className="px-3 py-2 text-end font-semibold">{money(p.netBill)}</td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => printReceipt(p)}>
                          <Printer size={15} />
                        </Button>
                        {/* A direct sale is a purchase+sale pair, so it can only
                            be edited or deleted from the Direct Sales page. */}
                        {p.isDirect ? (
                          can('directSales', 'update') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              title={t('directSales.editThere')}
                              onClick={() => navigate(`/direct-sales?edit=${p.id}`)}
                            >
                              <Pencil size={15} />
                            </Button>
                          )
                        ) : (
                          <>
                            {can('purchases', 'update') && (
                              <Button variant="ghost" size="sm" onClick={() => openEdit(p)}>
                                <Pencil size={15} />
                              </Button>
                            )}
                            {can('purchases', 'delete') && (
                              <Button variant="ghost" size="sm" onClick={() => onDelete(p)}>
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

      <PurchaseForm
        open={open}
        onClose={() => setOpen(false)}
        editing={editing}
        customers={customersResp?.items ?? []}
        crops={crops ?? []}
      />
    </div>
  );
}

// Marks a row that is one half of a direct sale (never entered inventory).
export function DirectBadge({ label }: { label: string }) {
  return (
    <span className="ms-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
      {label}
    </span>
  );
}
