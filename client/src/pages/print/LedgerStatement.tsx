import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { money, formatDate } from '@/lib/utils';
import { PageLoader } from '@/components/ui/Spinner';
import { PrintShell } from './PrintShell';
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

  return (
    <PrintShell ready={!!data}>
      <h2 className="my-4 text-center text-lg font-semibold">{t('ledger.statement')}</h2>

      <div className="mb-4 text-sm">
        <div>
          <strong>{customer.name}</strong>
        </div>
        {customer.phone && <div className="text-gray-600">{customer.phone}</div>}
        {customer.address && <div className="text-gray-600">{customer.address}</div>}
      </div>

      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-y border-gray-400 text-xs uppercase text-gray-600">
            <th className="px-2 py-1.5 text-start">{t('ledger.date')}</th>
            <th className="px-2 py-1.5 text-start">{t('ledger.description')}</th>
            <th className="px-2 py-1.5 text-end">{t('ledger.credit')}</th>
            <th className="px-2 py-1.5 text-end">{t('ledger.debit')}</th>
            <th className="px-2 py-1.5 text-end">{t('ledger.balance')}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id} className="border-b border-gray-200">
              <td className="px-2 py-1.5 whitespace-nowrap">{formatDate(e.date)}</td>
              <td className="px-2 py-1.5">{e.description || '—'}</td>
              <td className="px-2 py-1.5 text-end">{e.type === 'CREDIT' ? money(e.amount) : ''}</td>
              <td className="px-2 py-1.5 text-end">{e.type === 'DEBIT' ? money(e.amount) : ''}</td>
              <td className="px-2 py-1.5 text-end font-medium">{money(e.balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 flex justify-end border-t-2 border-gray-800 pt-2 text-lg font-bold">
        <span className="me-6">{t('ledger.currentBalance')}:</span>
        <span>{money(customer.balance)}</span>
      </div>

      <p className="mt-8 text-center text-xs text-gray-400">
        {formatDate(new Date())} · {t('app.title')}
      </p>
    </PrintShell>
  );
}
