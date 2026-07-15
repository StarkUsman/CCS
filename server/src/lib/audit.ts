import { prisma } from '../db.js';

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE';

const REDACT_KEYS = new Set(['pinHash']);

// Keep only this row's own scalar columns — drop nested relation objects/arrays
// (rows fetched with `include`, e.g. purchase.customer) and secrets like pinHash.
function sanitize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitize);
  if (!value || typeof value !== 'object' || value instanceof Date) return value;
  const clone: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    if (REDACT_KEYS.has(key)) continue;
    if (v !== null && typeof v === 'object' && !(v instanceof Date)) continue;
    clone[key] = v;
  }
  return clone;
}

interface LogAuditParams {
  userId: number;
  module: string;
  action: AuditAction;
  entityId?: number;
  before?: unknown;
  after?: unknown;
  summary?: string;
}

// Records one create/update/delete for the admin audit trail.
// Best-effort: called after the real write already succeeded, so a failure
// here is logged and swallowed rather than failing the request.
export async function logAudit(params: LogAuditParams) {
  try {
    const user = await prisma.user.findUnique({ where: { id: params.userId } });
    await prisma.auditLog.create({
      data: {
        action: params.action,
        module: params.module,
        entityId: params.entityId ?? null,
        before: params.before !== undefined ? JSON.stringify(sanitize(params.before)) : null,
        after: params.after !== undefined ? JSON.stringify(sanitize(params.after)) : null,
        summary: params.summary ?? null,
        userId: params.userId,
        username: user?.name || user?.username || 'Unknown',
      },
    });
  } catch (err) {
    console.error('Failed to write audit log', err);
  }
}
