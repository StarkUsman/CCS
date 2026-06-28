import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import dayjs from 'dayjs';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

let currencySymbol = 'Rs';
export function setCurrency(code: string) {
  currencySymbol = code === 'PKR' ? 'Rs' : code;
}

// Money: thousands separators, 2 decimals.
export function money(value: number | null | undefined): string {
  const n = Number(value ?? 0);
  return `${currencySymbol} ${n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function num(value: number | null | undefined, decimals = 2): string {
  const n = Number(value ?? 0);
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function formatDate(d: string | Date): string {
  return dayjs(d).format('DD MMM YYYY');
}

export function formatDateTime(d: string | Date): string {
  return dayjs(d).format('DD MMM YYYY, hh:mm A');
}

// For <input type="datetime-local">
export function toLocalInput(d: string | Date): string {
  return dayjs(d).format('YYYY-MM-DDTHH:mm');
}
