import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronsUpDown, Check, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props<T> {
  items: T[];
  value: number | null;
  onChange: (value: number) => void;
  getId: (item: T) => number;
  getLabel: (item: T) => string;
  getSublabel?: (item: T) => string | null;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
}

export function Combobox<T>({
  items,
  value,
  onChange,
  getId,
  getLabel,
  getSublabel,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  disabled,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  const selected = items.find((i) => getId(i) === value) ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => {
      const sub = getSublabel?.(i) ?? '';
      return (getLabel(i) + ' ' + sub).toLowerCase().includes(q);
    });
  }, [items, query, getLabel, getSublabel]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex w-full items-center justify-between rounded-md border border-gray-300 bg-white px-3 py-2 text-start text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:bg-gray-100',
        )}
      >
        <span className={selected ? '' : 'text-gray-400'}>
          {selected ? getLabel(selected) : placeholder}
        </span>
        <ChevronsUpDown size={16} className="text-gray-400" />
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-full rounded-md border border-gray-200 bg-white shadow-lg">
          <div className="flex items-center gap-2 border-b px-3 py-2">
            <Search size={14} className="text-gray-400" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full text-sm focus:outline-none"
            />
          </div>
          <ul className="max-h-60 overflow-y-auto py-1">
            {filtered.length === 0 && (
              <li className="px-3 py-2 text-sm text-gray-400">—</li>
            )}
            {filtered.map((item) => {
              const id = getId(item);
              const sub = getSublabel?.(item);
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(id);
                      setOpen(false);
                      setQuery('');
                    }}
                    className="flex w-full items-center justify-between px-3 py-2 text-start text-sm hover:bg-brand-50"
                  >
                    <span>
                      <span className="block">{getLabel(item)}</span>
                      {sub && <span className="block text-xs text-gray-500">{sub}</span>}
                    </span>
                    {id === value && <Check size={16} className="text-brand-600" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
