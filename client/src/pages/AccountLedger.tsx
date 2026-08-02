import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowDownToLine, ArrowUpFromLine, Trash2, Printer } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { money, formatDateTime } from '@/lib/utils';
import { accountEntryLabel } from '@/lib/accountEntry';
import { PageHeader, Button } from '@/components/Layout';
import { PageLoader } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { AccountTxnDialog } from '@/components/AccountTxnDialog';
import { useAuth } from '@/auth';
import type { Account, AccountEntryRow, AccountEntryType, AccountLedgerResponse } from '@/types';

export function AccountLedger() {
  const { t } = useTranslation();
  const { id } = useParams();
  const accountId = Number(id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { can } = useAuth();

  const [txnAccount, setTxnAccount] = useState<Account | null>(null);
  const [txnType, setTxnType] = useState<AccountEntryType>('DEPOSIT');

  const { data, isLoading } = useQuery({
    queryKey: ['account-ledger', accountId],
    queryFn: async () =>
      (await api.get<AccountLedgerResponse>(`/accounts/${accountId}/ledger`)).data,
  });

  const delEntry = useMutation({
    mutationFn: (entryId: number) => api.delete(`/account-entries/${entryId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['account-ledger', accountId] });
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(t('common.delete'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  // A transfer is deleted whole — removing one leg would unbalance the pair.
  const delTransfer = useMutation({
    mutationFn: (transferId: number) => api.delete(`/account-transfers/${transferId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['account-ledger'] });
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(t('common.delete'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading || !data) return <PageLoader />;

  const { account, entries } = data;

  const onDeleteEntry = async (entryId: number) => {
    if (await confirm(t('common.confirmDelete'))) delEntry.mutate(entryId);
  };
  // Deleting either leg of a transfer removes both, so name both accounts.
  const onDeleteTransfer = async (e: AccountEntryRow) => {
    const { fromAccount, toAccount } = e.transfer!;
    const message = t('accounts.transferDeleteConfirm', {
      from: fromAccount.name,
      to: toAccount.name,
    });
    if (await confirm(message)) delTransfer.mutate(e.transfer!.id);
  };
  const openTxn = (type: AccountEntryType) => {
    setTxnType(type);
    setTxnAccount(account);
  };

  return (
    <div>
      <PageHeader title={t('accounts.ledgerFor', { name: account.name })}>
        <Button variant="outline" onClick={() => navigate('/accounts')}>
          <ArrowLeft size={16} /> {t('common.back')}
        </Button>
        {can('accounts', 'create') && (
          <>
            <Button variant="outline" onClick={() => openTxn('DEPOSIT')}>
              <ArrowDownToLine size={16} /> {t('accounts.addBalance')}
            </Button>
            <Button variant="outline" onClick={() => openTxn('WITHDRAWAL')}>
              <ArrowUpFromLine size={16} /> {t('accounts.withdraw')}
            </Button>
          </>
        )}
        <Button variant="outline" onClick={() => window.open(`/print/account-ledger/${accountId}`, '_blank')}>
          <Printer size={16} /> {t('ledger.statement')}
        </Button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-4">
        <div className="inline-flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-5 py-3 shadow-sm">
          <span className="text-sm text-gray-500">{t('accounts.balance')}</span>
          <span className={`text-xl font-bold ${account.balance < 0 ? 'text-red-600' : 'text-brand-700'}`}>
            {money(account.balance)}
          </span>
        </div>
        {(account.bankName || account.accountNumber) && (
          <div className="text-sm text-gray-500">
            {[account.bankName, account.accountNumber].filter(Boolean).join(' · ')}
          </div>
        )}
      </div>

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-2 text-start">{t('ledger.date')}</th>
              <th className="px-4 py-2 text-start">{t('ledger.description')}</th>
              <th className="px-4 py-2 text-end">{t('accounts.deposit')}</th>
              <th className="px-4 py-2 text-end">{t('accounts.withdraw')}</th>
              <th className="px-4 py-2 text-end">{t('ledger.balance')}</th>
              <th className="px-4 py-2 text-end">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            <tr className="bg-gray-50/50">
              <td className="px-4 py-2 text-gray-500">—</td>
              <td className="px-4 py-2 italic text-gray-500">{t('accounts.openingBalance')}</td>
              <td className="px-4 py-2"></td>
              <td className="px-4 py-2"></td>
              <td className="px-4 py-2 text-end font-medium">{money(account.openingBalance)}</td>
              <td className="px-4 py-2"></td>
            </tr>
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-2 whitespace-nowrap">{formatDateTime(e.date)}</td>
                <td className="px-4 py-2">{accountEntryLabel(e, t) || '—'}</td>
                <td className="px-4 py-2 text-end text-brand-700">
                  {e.type === 'DEPOSIT' ? money(e.amount) : ''}
                </td>
                <td className="px-4 py-2 text-end text-amber-600">
                  {e.type === 'WITHDRAWAL' ? money(e.amount) : ''}
                </td>
                <td className="px-4 py-2 text-end font-medium">{money(e.balance)}</td>
                <td className="px-4 py-2">
                  <div className="flex justify-end gap-1">
                    {/* Payment-linked rows are owned by their payment and are
                        deleted from the customer/buyer ledger instead. */}
                    {can('accounts', 'delete') &&
                      e.paymentId == null &&
                      e.buyerPaymentId == null &&
                      (e.transfer ? (
                        <Button variant="ghost" size="sm" onClick={() => onDeleteTransfer(e)}>
                          <Trash2 size={15} className="text-red-600" />
                        </Button>
                      ) : (
                        <Button variant="ghost" size="sm" onClick={() => onDeleteEntry(e.id)}>
                          <Trash2 size={15} className="text-red-600" />
                        </Button>
                      ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AccountTxnDialog
        account={txnAccount}
        initialType={txnType}
        onClose={() => setTxnAccount(null)}
      />
    </div>
  );
}
