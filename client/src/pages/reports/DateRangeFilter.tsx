import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { cn } from '@/lib/utils';

export type Preset = 'today' | 'week' | 'month' | 'year' | 'all' | 'custom';

export interface RangeValue {
  preset: Preset;
  from: string; // YYYY-MM-DD (empty = unbounded)
  to: string; // YYYY-MM-DD (empty = unbounded)
}

export const DEFAULT_RANGE: RangeValue = presetRange('month');

// Compute the from/to date strings for a named preset.
export function presetRange(preset: Preset): RangeValue {
  const now = dayjs();
  switch (preset) {
    case 'today':
      return { preset, from: now.startOf('day').format('YYYY-MM-DD'), to: now.endOf('day').format('YYYY-MM-DD') };
    case 'week':
      return { preset, from: now.startOf('week').format('YYYY-MM-DD'), to: now.endOf('week').format('YYYY-MM-DD') };
    case 'month':
      return { preset, from: now.startOf('month').format('YYYY-MM-DD'), to: now.endOf('month').format('YYYY-MM-DD') };
    case 'year':
      return { preset, from: now.startOf('year').format('YYYY-MM-DD'), to: now.endOf('year').format('YYYY-MM-DD') };
    case 'all':
    default:
      return { preset: 'all', from: '', to: '' };
  }
}

// Convert a range into ISO from/to query params (inclusive day bounds).
export function toApiRange(value: RangeValue): { from?: string; to?: string } {
  return {
    from: value.from ? dayjs(value.from).startOf('day').toISOString() : undefined,
    to: value.to ? dayjs(value.to).endOf('day').toISOString() : undefined,
  };
}

// Human-readable label for a range (used in the print header).
export function rangeLabel(value: RangeValue): string {
  if (!value.from && !value.to) return '';
  const f = value.from ? dayjs(value.from).format('DD MMM YYYY') : '…';
  const t = value.to ? dayjs(value.to).format('DD MMM YYYY') : '…';
  return `${f} – ${t}`;
}

const PRESETS: Preset[] = ['today', 'week', 'month', 'year', 'all'];
const PRESET_KEY: Record<Preset, string> = {
  today: 'reports.today',
  week: 'reports.thisWeek',
  month: 'reports.thisMonth',
  year: 'reports.thisYear',
  all: 'reports.allTime',
  custom: 'reports.range',
};

export function DateRangeFilter({
  value,
  onChange,
}: {
  value: RangeValue;
  onChange: (v: RangeValue) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(presetRange(p))}
            className={cn(
              'rounded-md border px-2.5 py-1.5 text-xs font-medium',
              value.preset === p
                ? 'border-brand-500 bg-brand-50 text-brand-700'
                : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50',
            )}
          >
            {t(PRESET_KEY[p])}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1 text-sm">
        <span className="text-gray-500">{t('reports.from')}</span>
        <input
          type="date"
          value={value.from}
          onChange={(e) => onChange({ ...value, preset: 'custom', from: e.target.value })}
          className="rounded-md border border-gray-300 px-2 py-1.5 text-sm shadow-sm focus:border-brand-500 focus:outline-none"
        />
        <span className="text-gray-500">{t('reports.to')}</span>
        <input
          type="date"
          value={value.to}
          onChange={(e) => onChange({ ...value, preset: 'custom', to: e.target.value })}
          className="rounded-md border border-gray-300 px-2 py-1.5 text-sm shadow-sm focus:border-brand-500 focus:outline-none"
        />
      </div>
    </div>
  );
}
