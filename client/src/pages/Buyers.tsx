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
import { BuyerPaymentDialog } from '@/components/BuyerPaymentDialog';
import { useAuth } from '@/auth';
import type { Buyer, Paginated } from '@/types';

function BalanceCell({ balance }: { balance: number }) {
  const { t } = useTranslation();
  if (Math.abs(balance) < 0.005)
    return <span className="text-gray-500">{money(0)} · {t('buyers.settled')}</span>;
  const owesUs = balance > 0;
  return (
    <span className={owesUs ? 'text-red-600' : 'text-brand-700'}>
      {money(Math.abs(balance))}{' '}
      <span className="text-xs">· {owesUs ? t('buyers.owes') : t('buyers.advance')}</span>
    </span>
  );
}

export function Buyers() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const { can } = useAuth();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Buyer | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', address: '' });
  const [payFor, setPayFor] = useState<Buyer | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['buyers', search, page],
    queryFn: async () =>
      (await api.get<Paginated<Buyer>>('/buyers', { params: { search, page } })).data,
    placeholderData: keepPreviousData,
  });

  const save = useMutation({
    mutationFn: async () => {
      if (editing) return api.put(`/buyers/${editing.id}`, form);
      return api.post('/buyers', form);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['buyers'] });
      toast.success(t('common.save'));
      setOpen(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/buyers/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['buyers'] });
      toast.success(t('common.delete'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const openNew = () => {
    setEditing(null);
    setForm({ name: '', phone: '', address: '' });
    setOpen(true);
  };
  const openEdit = (b: Buyer) => {
    setEditing(b);
    setForm({ name: b.name, phone: b.phone ?? '', address: b.address ?? '' });
    setOpen(true);
  };
  const onDelete = async (b: Buyer) => {
    if (await confirm(t('buyers.deleteConfirm'))) del.mutate(b.id);
  };

  return (
    <div>
      <PageHeader title={t('buyers.title')}>
        {can('buyers', 'create') && (
          <Button onClick={openNew}>
            <Plus size={16} /> {t('buyers.add')}
          </Button>
        )}
      </PageHeader>

      <div className="mb-3 flex items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 shadow-sm sm:max-w-sm">
        <Search size={16} className="text-gray-400" />
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={t('buyers.searchPlaceholder')}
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
                  <th className="px-4 py-2 text-start">{t('buyers.name')}</th>
                  <th className="px-4 py-2 text-start">{t('buyers.phone')}</th>
                  <th className="px-4 py-2 text-start">{t('buyers.address')}</th>
                  <th className="px-4 py-2 text-start">{t('buyers.balance')}</th>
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
                {data?.items.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-2 font-medium">{b.name}</td>
                    <td className="px-4 py-2">{b.phone || '—'}</td>
                    <td className="px-4 py-2">{b.address || '—'}</td>
                    <td className="px-4 py-2">
                      <BalanceCell balance={b.balance} />
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/buyers/${b.id}/ledger`)}
                        >
                          <BookOpen size={14} /> {t('buyers.ledger')}
                        </Button>
                        {can('buyers', 'create') && (
                          <Button variant="outline" size="sm" onClick={() => setPayFor(b)}>
                            <Wallet size={14} /> {t('buyers.addPayment')}
                          </Button>
                        )}
                        {can('buyers', 'update') && (
                          <Button variant="ghost" size="sm" onClick={() => openEdit(b)}>
                            <Pencil size={15} />
                          </Button>
                        )}
                        {can('buyers', 'delete') && (
                          <Button variant="ghost" size="sm" onClick={() => onDelete(b)}>
                            <Trash2 size={15} className="text-red-600" />
                          </Button>
                        )}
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
        title={editing ? t('buyers.edit') : t('buyers.add')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-4"
        >
          <Field label={t('buyers.name')}>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              autoFocus
              required
            />
          </Field>
          <Field label={t('buyers.phone')}>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label={t('buyers.address')}>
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

      <BuyerPaymentDialog buyer={payFor} onClose={() => setPayFor(null)} />
    </div>
  );
}
