import { PrismaClient } from '@prisma/client';
import type { ITXClientDenyList } from '@prisma/client/runtime/library';
import { getGate, WRITE_ALLOWED_MODELS } from './lib/license/gate.js';

const WRITE_OPERATIONS = new Set([
  'create',
  'createMany',
  'update',
  'updateMany',
  'upsert',
  'delete',
  'deleteMany',
]);

export class LicenseReadOnlyError extends Error {
  readonly code = 'LICENSE_READONLY';
  constructor(reason: string) {
    super(reason);
    this.name = 'LicenseReadOnlyError';
  }
}

// Single shared Prisma client for the whole server process.
//
// Writes are refused at this level as well as in the HTTP middleware. The two
// checks are independent on purpose: removing one still leaves the other, and a
// write reaching the database without passing a license check should not be
// possible from anywhere in the codebase.
export const prisma = new PrismaClient().$extends({
  name: 'licenseGate',
  query: {
    $allModels: {
      $allOperations({ model, operation, args, query }) {
        if (WRITE_OPERATIONS.has(operation) && !WRITE_ALLOWED_MODELS.has(String(model))) {
          const gate = getGate();
          if (gate.readOnly) {
            throw new LicenseReadOnlyError(gate.reason ?? 'License is not active');
          }
        }
        return query(args);
      },
    },
  },
});

/**
 * Transaction client for the extended Prisma client above.
 *
 * Prisma's own `Prisma.TransactionClient` describes the *unextended* client, so
 * services that accept a `$transaction` callback argument must use this instead.
 */
export type Tx = Omit<typeof prisma, ITXClientDenyList>;
