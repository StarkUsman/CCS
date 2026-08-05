import { round } from '../lib/calc.js';

// Transaction client type (the `tx` handed to prisma.$transaction callbacks).
// Sourced from db.ts because the client is extended — Prisma.TransactionClient
// describes the unextended client and no longer matches.
import type { Tx } from '../db.js';

// Recompute an account's cached balance from its opening balance + ledger entries.
// balance = openingBalance + Σ(DEPOSIT) - Σ(WITHDRAWAL)
export async function recomputeAccountBalance(tx: Tx, accountId: number): Promise<number> {
  const account = await tx.account.findUnique({
    where: { id: accountId },
    select: { openingBalance: true },
  });
  if (!account) return 0;

  const entries = await tx.accountEntry.findMany({
    where: { accountId },
    select: { type: true, amount: true },
  });

  let balance = account.openingBalance;
  for (const e of entries) {
    balance += e.type === 'DEPOSIT' ? e.amount : -e.amount;
  }
  balance = round(balance, 2);
  await tx.account.update({ where: { id: accountId }, data: { balance } });
  return balance;
}
