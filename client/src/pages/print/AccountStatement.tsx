import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { PageLoader } from '@/components/ui/Spinner';
import { StatementLayout, type StatementRow } from './StatementLayout';
import type { AccountLedgerResponse } from '@/types';

export function AccountStatement() {
  const { t } = useTranslation();
  const { id } = useParams();

  const { data, isLoading } = useQuery({
    queryKey: ['account-ledger', Number(id)],
    queryFn: async () => (await api.get<AccountLedgerResponse>(`/accounts/${id}/ledger`)).data,
  });

  if (isLoading || !data) return <PageLoader />;
  const { account, entries } = data;

  // First amount column = Deposit; second = Withdraw.
  const rows: StatementRow[] = entries.map((e) => ({
    id: e.id,
    date: e.date,
    description: e.payment
      ? t('accounts.paymentTo', { name: e.payment.customer.name })
      : e.description || '',
    credit: e.type === 'DEPOSIT' ? e.amount : undefined,
    debit: e.type === 'WITHDRAWAL' ? e.amount : undefined,
    balance: e.balance,
  }));

  const parts = [account.name, [account.bankName, account.accountNumber].filter(Boolean).join(' · ')].filter(
    Boolean,
  ) as string[];

  return (
    <StatementLayout
      ready={!!data}
      title={t('accounts.ledger')}
      partyLines={parts}
      columns={{ credit: t('accounts.deposit'), debit: t('accounts.withdraw') }}
      rows={rows}
      footerLabel={t('accounts.balance')}
      footerValue={account.balance}
      opening={{ label: t('accounts.openingBalance'), balance: account.openingBalance }}
    />
  );
}
