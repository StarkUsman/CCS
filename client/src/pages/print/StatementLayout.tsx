import { useTranslation } from 'react-i18next';
import { money, formatDate } from '@/lib/utils';
import { PrintShell } from './PrintShell';

export interface StatementRow {
  id: string | number;
  date: string;
  description: string;
  credit?: number;
  debit?: number;
  balance: number;
}

// Generic printable statement: party header + credit/debit/balance ledger table
// + a bold closing balance. Shared by customer, buyer, and account statements.
export function StatementLayout({
  ready,
  title,
  partyLines,
  columns,
  rows,
  footerLabel,
  footerValue,
  opening,
}: {
  ready: boolean;
  title: string;
  partyLines: string[];
  columns: { credit: string; debit: string };
  rows: StatementRow[];
  footerLabel: string;
  footerValue: number;
  opening?: { label: string; balance: number };
}) {
  const { t } = useTranslation();

  return (
    <PrintShell ready={ready}>
      <h2 className="my-4 text-center text-lg font-semibold">{title}</h2>

      <div className="mb-4 text-sm">
        {partyLines.map((line, i) => (
          <div key={i} className={i === 0 ? 'font-semibold' : 'text-gray-600'}>
            {line}
          </div>
        ))}
      </div>

      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-y border-gray-400 text-xs uppercase text-gray-600">
            <th className="px-2 py-1.5 text-start">{t('ledger.date')}</th>
            <th className="px-2 py-1.5 text-start">{t('ledger.description')}</th>
            <th className="px-2 py-1.5 text-end">{columns.credit}</th>
            <th className="px-2 py-1.5 text-end">{columns.debit}</th>
            <th className="px-2 py-1.5 text-end">{t('ledger.balance')}</th>
          </tr>
        </thead>
        <tbody>
          {opening && (
            <tr className="border-b border-gray-200">
              <td className="px-2 py-1.5 text-gray-500">—</td>
              <td className="px-2 py-1.5 italic text-gray-500">{opening.label}</td>
              <td className="px-2 py-1.5"></td>
              <td className="px-2 py-1.5"></td>
              <td className="px-2 py-1.5 text-end font-medium">{money(opening.balance)}</td>
            </tr>
          )}
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-gray-200">
              <td className="px-2 py-1.5 whitespace-nowrap">{formatDate(r.date)}</td>
              <td className="px-2 py-1.5">{r.description || '—'}</td>
              <td className="px-2 py-1.5 text-end">{r.credit != null ? money(r.credit) : ''}</td>
              <td className="px-2 py-1.5 text-end">{r.debit != null ? money(r.debit) : ''}</td>
              <td className="px-2 py-1.5 text-end font-medium">{money(r.balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 flex justify-end border-t-2 border-gray-800 pt-2 text-lg font-bold">
        <span className="me-6">{footerLabel}:</span>
        <span>{money(footerValue)}</span>
      </div>

      <p className="mt-8 text-center text-xs text-gray-400">
        {formatDate(new Date())} · {t('app.title')}
      </p>
    </PrintShell>
  );
}
