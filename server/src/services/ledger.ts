import { round } from '../lib/calc.js';

// Transaction client type (the `tx` handed to prisma.$transaction callbacks).
// Sourced from db.ts because the client is extended — Prisma.TransactionClient
// describes the unextended client and no longer matches.
import type { Tx } from '../db.js';

// Recompute a customer's cached balance from their ledger entries.
// balance = Σ(CREDIT) - Σ(DEBIT)   (+ = we owe customer, - = customer owes us)
export async function recomputeBalance(tx: Tx, customerId: number): Promise<number> {
  const entries = await tx.ledgerEntry.findMany({
    where: { customerId },
    select: { type: true, amount: true },
  });
  let balance = 0;
  for (const e of entries) {
    balance += e.type === 'CREDIT' ? e.amount : -e.amount;
  }
  balance = round(balance, 2);
  await tx.customer.update({ where: { id: customerId }, data: { balance } });
  return balance;
}
