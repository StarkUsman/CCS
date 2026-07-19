import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { PageLoader } from '@/components/ui/Spinner';
import { StatementLayout, type StatementRow } from './StatementLayout';
import type { LedgerResponse } from '@/types';

export function LedgerStatement() {
  const { t } = useTranslation();
  const { id } = useParams();

  const { data, isLoading } = useQuery({
    queryKey: ['ledger', Number(id)],
    queryFn: async () => (await api.get<LedgerResponse>(`/customers/${id}/ledger`)).data,
  });

  if (isLoading || !data) return <PageLoader />;
  const { customer, entries } = data;

  const rows: StatementRow[] = entries.map((e) => ({
    id: e.id,
    date: e.date,
    description: e.description || '',
    credit: e.type === 'CREDIT' ? e.amount : undefined,
    debit: e.type === 'DEBIT' ? e.amount : undefined,
    balance: e.balance,
  }));

  return (
    <StatementLayout
      ready={!!data}
      title={t('ledger.statement')}
      partyLines={[customer.name, customer.phone, customer.address].filter(Boolean) as string[]}
      columns={{ credit: t('ledger.credit'), debit: t('ledger.debit') }}
      rows={rows}
      footerLabel={t('ledger.currentBalance')}
      footerValue={customer.balance}
    />
  );
}
