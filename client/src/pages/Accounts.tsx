import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Plus,
  Pencil,
  Trash2,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  BookText,
} from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { money } from '@/lib/utils';
import { PageHeader, Button } from '@/components/Layout';
import { Modal } from '@/components/ui/Modal';
import { Field, Input } from '@/components/ui/Input';
import { PageLoader, Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { AccountTxnDialog } from '@/components/AccountTxnDialog';
import { AccountTransferDialog } from '@/components/AccountTransferDialog';
import { useAuth } from '@/auth';
import type { Account, AccountEntryType } from '@/types';

export function Accounts() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const { can } = useAuth();

  const [editing, setEditing] = useState<Account | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [openingBalance, setOpeningBalance] = useState('');

  const [txnAccount, setTxnAccount] = useState<Account | null>(null);
  const [txnType, setTxnType] = useState<AccountEntryType>('DEPOSIT');
  const [transferOpen, setTransferOpen] = useState(false);

  const { data: accounts, isLoading } = useQuery({
    queryKey: ['accounts'],
    queryFn: async () => (await api.get<Account[]>('/accounts')).data,
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        name,
        bankName,
        accountNumber,
        openingBalance: Number(openingBalance) || 0,
      };
      if (editing) return api.put(`/accounts/${editing.id}`, payload);
      return api.post('/accounts', payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(t('common.save'));
      setOpen(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/accounts/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(t('common.delete'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const openNew = () => {
    setEditing(null);
    setName('');
    setBankName('');
    setAccountNumber('');
    setOpeningBalance('');
    setOpen(true);
  };
  const openEdit = (a: Account) => {
    setEditing(a);
    setName(a.name);
    setBankName(a.bankName ?? '');
    setAccountNumber(a.accountNumber ?? '');
    setOpeningBalance(String(a.openingBalance));
    setOpen(true);
  };
  const onDelete = async (a: Account) => {
    if (await confirm(t('accounts.deleteConfirm'))) del.mutate(a.id);
  };
  const openTxn = (a: Account, type: AccountEntryType) => {
    setTxnType(type);
    setTxnAccount(a);
  };

  if (isLoading) return <PageLoader />;

  return (
    <div>
      <PageHeader title={t('accounts.title')}>
        {can('accounts', 'create') && (
          <>
            {/* Needs two accounts to move money between. */}
            {(accounts?.length ?? 0) > 1 && (
              <Button variant="outline" onClick={() => setTransferOpen(true)}>
                <ArrowLeftRight size={16} /> {t('accounts.transfer')}
              </Button>
            )}
            <Button onClick={openNew}>
              <Plus size={16} /> {t('accounts.add')}
            </Button>
          </>
        )}
      </PageHeader>

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-2 text-start">{t('accounts.name')}</th>
              <th className="px-4 py-2 text-start">{t('accounts.bank')}</th>
              <th className="px-4 py-2 text-start">{t('accounts.accountNumber')}</th>
              <th className="px-4 py-2 text-end">{t('accounts.balance')}</th>
              <th className="px-4 py-2 text-end">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {accounts?.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-400">
                  {t('accounts.noAccounts')}
                </td>
              </tr>
            )}
            {accounts?.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-2 font-medium">{a.name}</td>
                <td className="px-4 py-2">{a.bankName || '—'}</td>
                <td className="px-4 py-2">{a.accountNumber || '—'}</td>
                <td
                  className={`px-4 py-2 text-end font-semibold ${a.balance < 0 ? 'text-red-600' : 'text-gray-800'}`}
                >
                  {money(a.balance)}
                </td>
                <td className="px-4 py-2">
                  <div className="flex justify-end gap-1">
                    {can('accounts', 'create') && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openTxn(a, 'DEPOSIT')}
                          title={t('accounts.addBalance')}
                        >
                          <ArrowDownToLine size={15} className="text-brand-700" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openTxn(a, 'WITHDRAWAL')}
                          title={t('accounts.withdraw')}
                        >
                          <ArrowUpFromLine size={15} className="text-amber-600" />
                        </Button>
                      </>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate(`/accounts/${a.id}/ledger`)}
                      title={t('accounts.ledger')}
                    >
                      <BookText size={15} />
                    </Button>
                    {can('accounts', 'update') && (
                      <Button variant="ghost" size="sm" onClick={() => openEdit(a)}>
                        <Pencil size={15} />
                      </Button>
                    )}
                    {can('accounts', 'delete') && (
                      <Button variant="ghost" size="sm" onClick={() => onDelete(a)}>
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

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? t('accounts.edit') : t('accounts.add')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-4"
        >
          <Field label={t('accounts.name')}>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('accounts.bank')}>
              <Input value={bankName} onChange={(e) => setBankName(e.target.value)} />
            </Field>
            <Field label={t('accounts.accountNumber')}>
              <Input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} />
            </Field>
          </div>
          <Field label={t('accounts.openingBalance')}>
            <Input
              type="number"
              step="0.01"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={save.isPending || !name}>
              {save.isPending ? <Spinner /> : t('common.save')}
            </Button>
          </div>
        </form>
      </Modal>

      <AccountTxnDialog
        account={txnAccount}
        initialType={txnType}
        onClose={() => setTxnAccount(null)}
      />

      <AccountTransferDialog
        open={transferOpen}
        accounts={accounts ?? []}
        onClose={() => setTransferOpen(false)}
      />
    </div>
  );
}
