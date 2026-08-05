import type { Request, Response, NextFunction } from 'express';
import { getGate } from '../lib/license/gate.js';

/**
 * Paths that must keep working while the license is inactive, or the customer
 * could never log in to enter a new key.
 */
const OPEN_PREFIXES = ['/api/health', '/api/auth', '/api/license'];

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Refuses mutating requests when the license is not active.
 *
 * Reads are always allowed: an expired customer can still open the app, run
 * reports and print their records — they just cannot record anything new.
 *
 * Uses 402 rather than 401/403 so the client can tell a license block apart
 * from a dead session (the axios interceptor logs the user out on 401).
 */
export function enforceLicense(req: Request, res: Response, next: NextFunction) {
  const gate = getGate();
  res.setHeader('X-License-Status', gate.status);

  if (!gate.readOnly) return next();
  if (READ_METHODS.has(req.method)) return next();
  if (OPEN_PREFIXES.some((p) => req.path === p || req.path.startsWith(`${p}/`))) return next();
  // Anything outside /api is the built client itself.
  if (!req.path.startsWith('/api')) return next();

  return res.status(402).json({
    error: gate.reason ?? 'This copy of Commission Shop is not licensed.',
    code: 'LICENSE_READONLY',
    licenseStatus: gate.status,
  });
}
