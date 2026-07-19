import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { PageLoader } from '@/components/ui/Spinner';
import { StatementLayout, type StatementRow } from './StatementLayout';
import type { BuyerLedgerResponse } from '@/types';

export function BuyerStatement() {
  const { t } = useTranslation();
  const { id } = useParams();

  const { data, isLoading } = useQuery({
    queryKey: ['buyer-ledger', Number(id)],
    queryFn: async () => (await api.get<BuyerLedgerResponse>(`/buyers/${id}/ledger`)).data,
  });

  if (isLoading || !data) return <PageLoader />;
  const { buyer, entries } = data;

  // First amount column = Sale (DEBIT: owes us more); second = Payment (CREDIT).
  const rows: StatementRow[] = entries.map((e) => ({
    id: e.id,
    date: e.date,
    description: e.description || '',
    credit: e.type === 'DEBIT' ? e.amount : undefined,
    debit: e.type === 'CREDIT' ? e.amount : undefined,
    balance: e.balance,
  }));

  return (
    <StatementLayout
      ready={!!data}
      title={t('ledger.statement')}
      partyLines={[buyer.name, buyer.phone, buyer.address].filter(Boolean) as string[]}
      columns={{ credit: t('buyers.sale'), debit: t('buyers.payment') }}
      rows={rows}
      footerLabel={t('ledger.currentBalance')}
      footerValue={buyer.balance}
    />
  );
}
