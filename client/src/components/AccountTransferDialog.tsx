import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { money, toLocalInput } from '@/lib/utils';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Field, Input, Select, Textarea } from './ui/Input';
import { Spinner } from './ui/Spinner';
import { useToast } from './ui/Toast';
import type { Account } from '@/types';

export function AccountTransferDialog({
  open,
  accounts,
  onClose,
}: {
  open: boolean;
  accounts: Account[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();

  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(toLocalInput(new Date()));
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (!open) return;
    setFromId('');
    setToId('');
    setAmount('');
    setDate(toLocalInput(new Date()));
    setDescription('');
  }, [open]);

  const from = accounts.find((a) => String(a.id) === fromId) ?? null;
  const to = accounts.find((a) => String(a.id) === toId) ?? null;
  const value = Number(amount) || 0;

  const save = useMutation({
    mutationFn: async () =>
      api.post('/account-transfers', {
        fromAccountId: Number(fromId),
        toAccountId: Number(toId),
        amount: value,
        date: new Date(date).toISOString(),
        description,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      // Both ledgers changed. The print statement shares this key, so it
      // refreshes along with the page.
      qc.invalidateQueries({ queryKey: ['account-ledger', Number(fromId)] });
      qc.invalidateQueries({ queryKey: ['account-ledger', Number(toId)] });
      toast.success(t('common.save'));
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const overdraw = !!from && value > from.balance && value > 0;
  const canSave = !!from && !!to && from.id !== to.id && value > 0;

  return (
    <Modal open={open} onClose={onClose} title={t('accounts.transferTitle')}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSave) save.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('accounts.fromAccount')}>
            <Select value={fromId} onChange={(e) => setFromId(e.target.value)} required>
              <option value="" disabled>
                {t('accounts.selectAccount')}
              </option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {money(a.balance)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('accounts.toAccount')}>
            <Select value={toId} onChange={(e) => setToId(e.target.value)} required>
              <option value="" disabled>
                {t('accounts.selectAccount')}
              </option>
              {/* The source can't also be the destination. */}
              {accounts
                .filter((a) => String(a.id) !== fromId)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} — {money(a.balance)}
                  </option>
                ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('payment.amount')}>
            <Input
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </Field>
          <Field label={t('accounts.date')}>
            <Input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>

        {/* Before → after, from the balances already loaded for the list. */}
        {from && to && value > 0 && (
          <div className="space-y-1 rounded-md bg-brand-50 px-4 py-3 text-sm">
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
              {t('accounts.afterTransfer')}
            </div>
            <BalanceShift name={from.name} before={from.balance} after={from.balance - value} />
            <BalanceShift name={to.name} before={to.balance} after={to.balance + value} />
          </div>
        )}

        {overdraw && (
          <div className="flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-700">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            <span>{t('accounts.overdrawWarning', { balance: money(from!.balance) })}</span>
          </div>
        )}

        <Field label={t('payment.description')}>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={save.isPending || !canSave}>
            {save.isPending ? <Spinner /> : t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function BalanceShift({ name, before, after }: { name: string; before: number; after: number }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-gray-600">{name}</span>
      <span className="flex items-center gap-1.5">
        <span className="text-gray-400 line-through">{money(before)}</span>
        <ArrowRight size={12} className="text-gray-400 rtl:rotate-180" />
        <span className={`font-semibold ${after < 0 ? 'text-red-600' : 'text-gray-800'}`}>
          {money(after)}
        </span>
      </span>
    </div>
  );
}
