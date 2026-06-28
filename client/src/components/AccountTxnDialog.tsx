import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { money } from '@/lib/utils';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Field, Input, Select, Textarea } from './ui/Input';
import { Spinner } from './ui/Spinner';
import { useToast } from './ui/Toast';
import type { Account, AccountEntryType } from '@/types';

export function AccountTxnDialog({
  account,
  initialType = 'DEPOSIT',
  onClose,
}: {
  account: Account | null;
  initialType?: AccountEntryType;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();

  const [type, setType] = useState<AccountEntryType>(initialType);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');

  // Reset whenever the dialog is (re)opened for an account.
  useEffect(() => {
    if (account) {
      setType(initialType);
      setAmount('');
      setDescription('');
    }
  }, [account, initialType]);

  const save = useMutation({
    mutationFn: async () =>
      api.post(`/accounts/${account!.id}/entries`, {
        type,
        amount: Number(amount),
        description,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['account-ledger', account!.id] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(t('common.save'));
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const overdraw =
    type === 'WITHDRAWAL' && !!account && Number(amount) > account.balance && Number(amount) > 0;

  return (
    <Modal
      open={!!account}
      onClose={onClose}
      title={account ? t('accounts.transaction', { name: account.name }) : t('accounts.transaction', { name: '' })}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
        className="space-y-4"
      >
        <Field label={t('accounts.type')}>
          <Select value={type} onChange={(e) => setType(e.target.value as AccountEntryType)}>
            <option value="DEPOSIT">{t('accounts.deposit')}</option>
            <option value="WITHDRAWAL">{t('accounts.withdraw')}</option>
          </Select>
        </Field>
        <Field label={t('payment.amount')}>
          <Input
            type="number"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
            required
          />
        </Field>
        {overdraw && (
          <div className="flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-700">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            <span>{t('accounts.overdrawWarning', { balance: money(account!.balance) })}</span>
          </div>
        )}
        <Field label={t('payment.description')}>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={save.isPending || !amount}>
            {save.isPending ? <Spinner /> : t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
