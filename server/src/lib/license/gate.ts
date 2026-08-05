// In-memory view of the current license decision.
//
// Deliberately dependency-free: db.ts imports this to gate writes, so anything
// imported here would become a require cycle. State is pushed in by state.ts
// at boot, on every heartbeat, and on activation.

export type LicenseStatusCode =
  | 'NOT_ACTIVATED'
  | 'ACTIVE'
  | 'EXPIRING_SOON'
  | 'GRACE'
  | 'EXPIRED'
  | 'INVALID'
  | 'TAMPERED';

export interface GateSnapshot {
  status: LicenseStatusCode;
  /** true → mutating requests and Prisma writes are refused. */
  readOnly: boolean;
  reason: string | null;
  customer: string | null;
  licenseId: string | null;
  expiresAt: string | null;
  graceEndsAt: string | null;
  daysRemaining: number | null;
  installId: string | null;
  checkedAt: string | null;
}

// Fail closed: until state.ts has evaluated a license, writes are refused.
// Evaluation happens before app.listen, so real traffic never sees this value.
let current: GateSnapshot = {
  status: 'NOT_ACTIVATED',
  readOnly: true,
  reason: 'License not yet verified',
  customer: null,
  licenseId: null,
  expiresAt: null,
  graceEndsAt: null,
  daysRemaining: null,
  installId: null,
  checkedAt: null,
};

// state.ts registers a resolver that re-judges the cached license against the
// clock on every read. Without it the decision would only be as fresh as the
// last heartbeat, and writes would keep succeeding for minutes after expiry.
// Kept as a callback so this module stays dependency-free.
let resolver: (() => GateSnapshot | null) | null = null;

export function setGateResolver(fn: () => GateSnapshot | null): void {
  resolver = fn;
}

export function getGate(): GateSnapshot {
  if (resolver) {
    try {
      const live = resolver();
      if (live) return live;
    } catch {
      // Fall back to the last published snapshot rather than failing open.
    }
  }
  return current;
}

export function setGate(next: GateSnapshot): void {
  current = next;
}

/** Models that must stay writable while locked, or activation could never happen. */
export const WRITE_ALLOWED_MODELS = new Set(['LicenseState', 'AuditLog']);
