// Trusted-time sources for the license clock.
//
// The system clock is never trusted on its own. Two independent sources give a
// lower bound on "now", and the license is evaluated against the highest of them:
//
//   A. businessFloor()  — the newest DB-generated row timestamp. Cheap, and the
//      customer cannot roll it back without destroying their own records.
//   B. the sealed watermark in state.ts, which also ticks on a monotonic timer
//      so that freezing the clock still burns license time.
//
// IMPORTANT: only DB-generated createdAt/updatedAt columns are read here.
// The `date` columns (Purchase.date, Sale.date, Payment.date, …) are entered by
// the user — backdating a purchase is normal business behaviour, and one typo'd
// future date would poison the floor and lock out an honest customer.

import { prisma } from '../../db.js';

/** Tolerance for honest clock drift, DST/timezone edits and NTP corrections. */
export const SKEW_TOLERANCE_MS = 6 * 60 * 60 * 1000;

function newest(...values: (Date | null | undefined)[]): Date | null {
  let max: Date | null = null;
  for (const v of values) {
    if (v instanceof Date && !Number.isNaN(v.getTime()) && (!max || v > max)) max = v;
  }
  return max;
}

/**
 * Newest timestamp written by the application itself. AuditLog is the primary
 * source: it is indexed on createdAt and logAudit runs on every create/update/
 * delete across all mutating routers. The others are backups in case only the
 * audit rows are deleted.
 */
export async function businessFloor(): Promise<Date | null> {
  try {
    const [audit, settings, purchase, sale] = await Promise.all([
      prisma.auditLog.aggregate({ _max: { createdAt: true } }),
      prisma.settings.aggregate({ _max: { updatedAt: true } }),
      prisma.purchase.aggregate({ _max: { createdAt: true } }),
      prisma.sale.aggregate({ _max: { createdAt: true } }),
    ]);
    return newest(
      audit._max.createdAt,
      settings._max.updatedAt,
      purchase._max.createdAt,
      sale._max.createdAt,
    );
  } catch {
    // A missing table (fresh database mid-migration) must not brick startup.
    return null;
  }
}

/**
 * True when the system clock has been pushed meaningfully below a point we know
 * has already happened.
 */
export function isRolledBack(systemMs: number, floorMs: number | null): boolean {
  if (floorMs === null) return false;
  return systemMs < floorMs - SKEW_TOLERANCE_MS;
}
