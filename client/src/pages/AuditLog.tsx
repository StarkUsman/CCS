import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Search, Eye } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDateTime, cn } from '@/lib/utils';
import { PageHeader, Button } from '@/components/Layout';
import { Select } from '@/components/ui/Input';
import { PageLoader } from '@/components/ui/Spinner';
import { Pagination } from '@/components/ui/Pagination';
import { Modal } from '@/components/ui/Modal';
import type { AuditAction, AuditLogEntry, Paginated } from '@/types';

const MODULES = [
  'Customer',
  'Purchase',
  'Payment',
  'Account',
  'AccountEntry',
  'AccountTransfer',
  'Buyer',
  'BuyerPayment',
  'Sale',
  'DirectSale',
  'CropType',
  'User',
  'Permissions',
  'Settings',
];

const ACTIONS: AuditAction[] = ['CREATE', 'UPDATE', 'DELETE'];

const ACTION_BADGE: Record<AuditAction, string> = {
  CREATE: 'bg-green-100 text-green-700',
  UPDATE: 'bg-blue-100 text-blue-700',
  DELETE: 'bg-red-100 text-red-700',
};

const SKIP_KEYS = new Set(['id', 'createdAt', 'updatedAt']);

function fmtVal(key: string, v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'string' && /date/i.test(key) && !Number.isNaN(Date.parse(v))) {
    return formatDateTime(v);
  }
  return String(v);
}

interface DiffRow {
  key: string;
  before?: unknown;
  after?: unknown;
}

function computeDiff(entry: AuditLogEntry): DiffRow[] {
  const { before, after } = entry;
  if (entry.action === 'CREATE') {
    return Object.keys(after ?? {})
      .filter((k) => !SKIP_KEYS.has(k))
      .map((key) => ({ key, after: after![key] }));
  }
  if (entry.action === 'DELETE') {
    return Object.keys(before ?? {})
      .filter((k) => !SKIP_KEYS.has(k))
      .map((key) => ({ key, before: before![key] }));
  }
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  const rows: DiffRow[] = [];
  for (const key of keys) {
    if (SKIP_KEYS.has(key)) continue;
    const b = before?.[key];
    const a = after?.[key];
    if (JSON.stringify(b) !== JSON.stringify(a)) rows.push({ key, before: b, after: a });
  }
  return rows;
}

export function AuditLog() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [module, setModule] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<AuditLogEntry | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', search, module, action, page],
    queryFn: async () =>
      (
        await api.get<Paginated<AuditLogEntry>>('/audit-logs', {
          params: { search, module: module || undefined, action: action || undefined, page },
        })
      ).data,
    placeholderData: keepPreviousData,
  });

  const diff = viewing ? computeDiff(viewing) : [];

  return (
    <div>
      <PageHeader title={t('auditLog.title')} />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 shadow-sm sm:max-w-sm">
          <Search size={16} className="text-gray-400" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t('auditLog.searchPlaceholder')}
            className="w-full text-sm focus:outline-none"
          />
        </div>
        <Select
          value={module}
          onChange={(e) => {
            setModule(e.target.value);
            setPage(1);
          }}
          className="sm:w-44"
        >
          <option value="">{t('auditLog.allModules')}</option>
          {MODULES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </Select>
        <Select
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          className="sm:w-36"
        >
          <option value="">{t('auditLog.allActions')}</option>
          {ACTIONS.map((a) => (
            <option key={a} value={a}>
              {t(`auditLog.action${a.charAt(0)}${a.slice(1).toLowerCase()}`)}
            </option>
          ))}
        </Select>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2 text-start">{t('auditLog.date')}</th>
                  <th className="px-3 py-2 text-start">{t('auditLog.user')}</th>
                  <th className="px-3 py-2 text-start">{t('auditLog.action')}</th>
                  <th className="px-3 py-2 text-start">{t('auditLog.module')}</th>
                  <th className="px-3 py-2 text-start">{t('auditLog.summary')}</th>
                  <th className="px-3 py-2 text-end">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data?.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-gray-400">
                      {t('common.noData')}
                    </td>
                  </tr>
                )}
                {data?.items.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-3 py-2 whitespace-nowrap">{formatDateTime(entry.createdAt)}</td>
                    <td className="px-3 py-2 font-medium">{entry.username}</td>
                    <td className="px-3 py-2">
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs font-medium',
                          ACTION_BADGE[entry.action],
                        )}
                      >
                        {t(
                          `auditLog.action${entry.action.charAt(0)}${entry.action.slice(1).toLowerCase()}`,
                        )}
                      </span>
                    </td>
                    <td className="px-3 py-2">{entry.module}</td>
                    <td className="px-3 py-2">{entry.summary ?? '—'}</td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end">
                        <Button variant="ghost" size="sm" onClick={() => setViewing(entry)}>
                          <Eye size={15} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data?.page ?? 1} totalPages={data?.totalPages ?? 1} onChange={setPage} />
        </>
      )}

      <Modal open={!!viewing} onClose={() => setViewing(null)} title={t('auditLog.details')}>
        {viewing && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-sm text-gray-600">
              <div>
                <span className="font-medium text-gray-700">{t('auditLog.user')}: </span>
                {viewing.username}
              </div>
              <div>
                <span className="font-medium text-gray-700">{t('auditLog.date')}: </span>
                {formatDateTime(viewing.createdAt)}
              </div>
              <div>
                <span className="font-medium text-gray-700">{t('auditLog.module')}: </span>
                {viewing.module}
              </div>
              <div>
                <span className="font-medium text-gray-700">{t('auditLog.action')}: </span>
                {t(
                  `auditLog.action${viewing.action.charAt(0)}${viewing.action.slice(1).toLowerCase()}`,
                )}
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto rounded-md border border-gray-200">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-3 py-2 text-start">{t('auditLog.field')}</th>
                    {viewing.action !== 'CREATE' && (
                      <th className="px-3 py-2 text-start">{t('auditLog.before')}</th>
                    )}
                    {viewing.action !== 'DELETE' && (
                      <th className="px-3 py-2 text-start">{t('auditLog.after')}</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {diff.length === 0 && (
                    <tr>
                      <td
                        colSpan={3}
                        className="px-3 py-4 text-center text-gray-400"
                      >
                        {t('auditLog.noChanges')}
                      </td>
                    </tr>
                  )}
                  {diff.map((row) => (
                    <tr key={row.key}>
                      <td className="px-3 py-2 font-medium text-gray-700">{row.key}</td>
                      {viewing.action !== 'CREATE' && (
                        <td className="px-3 py-2 text-gray-600">{fmtVal(row.key, row.before)}</td>
                      )}
                      {viewing.action !== 'DELETE' && (
                        <td className="px-3 py-2 text-gray-600">{fmtVal(row.key, row.after)}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
