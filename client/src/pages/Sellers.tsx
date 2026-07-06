import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil, Trash2, BookOpen, Wallet, Search } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { money } from '@/lib/utils';
import { PageHeader, Button } from '@/components/Layout';
import { Modal } from '@/components/ui/Modal';
import { Field, Input } from '@/components/ui/Input';
import { PageLoader, Spinner } from '@/components/ui/Spinner';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { SellerPaymentDialog } from '@/components/SellerPaymentDialog';
import type { Seller, Paginated } from '@/types';

function BalanceCell({ balance }: { balance: number }) {
  const { t } = useTranslation();
  if (Math.abs(balance) < 0.005)
    return <span className="text-gray-500">{money(0)} · {t('sellers.settled')}</span>;
  const owesUs = balance > 0;
  return (
    <span className={owesUs ? 'text-red-600' : 'text-brand-700'}>
      {money(Math.abs(balance))}{' '}
      <span className="text-xs">· {owesUs ? t('sellers.owes') : t('sellers.advance')}</span>
    </span>
  );
}

export function Sellers() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Seller | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', address: '' });
  const [payFor, setPayFor] = useState<Seller | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['sellers', search, page],
    queryFn: async () =>
      (await api.get<Paginated<Seller>>('/sellers', { params: { search, page } })).data,
    placeholderData: keepPreviousData,
  });

  const save = useMutation({
    mutationFn: async () => {
      if (editing) return api.put(`/sellers/${editing.id}`, form);
      return api.post('/sellers', form);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sellers'] });
      toast.success(t('common.save'));
      setOpen(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/sellers/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sellers'] });
      toast.success(t('common.delete'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const openNew = () => {
    setEditing(null);
    setForm({ name: '', phone: '', address: '' });
    setOpen(true);
  };
  const openEdit = (s: Seller) => {
    setEditing(s);
    setForm({ name: s.name, phone: s.phone ?? '', address: s.address ?? '' });
    setOpen(true);
  };
  const onDelete = async (s: Seller) => {
    if (await confirm(t('sellers.deleteConfirm'))) del.mutate(s.id);
  };

  return (
    <div>
      <PageHeader title={t('sellers.title')}>
        <Button onClick={openNew}>
          <Plus size={16} /> {t('sellers.add')}
        </Button>
      </PageHeader>

      <div className="mb-3 flex items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 shadow-sm sm:max-w-sm">
        <Search size={16} className="text-gray-400" />
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={t('sellers.searchPlaceholder')}
          className="w-full text-sm focus:outline-none"
        />
      </div>

      {isLoading ? (
        <PageLoader />
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-2 text-start">{t('sellers.name')}</th>
                  <th className="px-4 py-2 text-start">{t('sellers.phone')}</th>
                  <th className="px-4 py-2 text-start">{t('sellers.address')}</th>
                  <th className="px-4 py-2 text-start">{t('sellers.balance')}</th>
                  <th className="px-4 py-2 text-end">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data?.items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-gray-400">
                      {t('common.noData')}
                    </td>
                  </tr>
                )}
                {data?.items.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2 font-medium">{s.name}</td>
                    <td className="px-4 py-2">{s.phone || '—'}</td>
                    <td className="px-4 py-2">{s.address || '—'}</td>
                    <td className="px-4 py-2">
                      <BalanceCell balance={s.balance} />
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/sellers/${s.id}/ledger`)}
                        >
                          <BookOpen size={14} /> {t('sellers.ledger')}
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setPayFor(s)}>
                          <Wallet size={14} /> {t('sellers.addPayment')}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => openEdit(s)}>
                          <Pencil size={15} />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => onDelete(s)}>
                          <Trash2 size={15} className="text-red-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={data?.page ?? 1}
            totalPages={data?.totalPages ?? 1}
            onChange={setPage}
          />
        </>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? t('sellers.edit') : t('sellers.add')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-4"
        >
          <Field label={t('sellers.name')}>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              autoFocus
              required
            />
          </Field>
          <Field label={t('sellers.phone')}>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label={t('sellers.address')}>
            <Input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={save.isPending || !form.name}>
              {save.isPending ? <Spinner /> : t('common.save')}
            </Button>
          </div>
        </form>
      </Modal>

      <SellerPaymentDialog seller={payFor} onClose={() => setPayFor(null)} />
    </div>
  );
}
