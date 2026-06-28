import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { money } from '@/lib/utils';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Field, Input, Select, Textarea } from './ui/Input';
import { Spinner } from './ui/Spinner';
import { useToast } from './ui/Toast';
import type { Account, Customer } from '@/types';

export function PaymentDialog({
  customer,
  onClose,
}: {
  customer: Customer | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();

  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);

  const { data: accounts } = useQuery({
    queryKey: ['accounts'],
    queryFn: async () => (await api.get<Account[]>('/accounts')).data,
    enabled: !!customer,
  });

  const reset = () => {
    setAmount('');
    setAccountId('');
    setRecipientName('');
    setDescription('');
    setPhoto(null);
  };

  const save = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('amount', amount);
      fd.append('accountId', accountId);
      fd.append('recipientName', recipientName);
      fd.append('description', description);
      if (photo) fd.append('photo', photo);
      return api.post(`/customers/${customer!.id}/payments`, fd);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customers'] });
      qc.invalidateQueries({ queryKey: ['ledger', customer!.id] });
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(t('common.save'));
      reset();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const hasAccounts = (accounts?.length ?? 0) > 0;
  const selectedAccount = accounts?.find((a) => String(a.id) === accountId);
  const overdraw =
    !!selectedAccount && Number(amount) > selectedAccount.balance && Number(amount) > 0;

  return (
    <Modal
      open={!!customer}
      onClose={onClose}
      title={customer ? t('payment.for', { name: customer.name }) : t('payment.title')}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
        className="space-y-4"
      >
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
        <Field label={t('payment.source')}>
          {hasAccounts ? (
            <Select value={accountId} onChange={(e) => setAccountId(e.target.value)} required>
              <option value="">{t('payment.selectAccount')}</option>
              {accounts?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({money(a.balance)})
                </option>
              ))}
            </Select>
          ) : (
            <div className="flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-700">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span>{t('payment.noAccounts')}</span>
            </div>
          )}
        </Field>
        {overdraw && (
          <div className="flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-700">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            <span>{t('payment.overdrawWarning', { balance: money(selectedAccount!.balance) })}</span>
          </div>
        )}
        <Field label={t('payment.recipient')}>
          <Input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} />
        </Field>
        <Field label={t('payment.description')}>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <Field label={t('payment.photo')}>
          <Input
            type="file"
            accept="image/*"
            onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
            className="file:mr-3 file:rounded file:border-0 file:bg-brand-100 file:px-3 file:py-1 file:text-brand-700"
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={save.isPending || !amount || !accountId}>
            {save.isPending ? <Spinner /> : t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
