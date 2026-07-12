import type { Prisma } from '@prisma/client';
import { round } from '../lib/calc.js';

// Transaction client type (the `tx` handed to prisma.$transaction callbacks).
type Tx = Prisma.TransactionClient;

// Recompute a buyer's cached balance from their ledger entries.
// balance = Σ(DEBIT) - Σ(CREDIT)   (+ = buyer owes us, - = advance / we owe them)
export async function recomputeBuyerBalance(tx: Tx, buyerId: number): Promise<number> {
  const entries = await tx.buyerLedgerEntry.findMany({
    where: { buyerId },
    select: { type: true, amount: true },
  });
  let balance = 0;
  for (const e of entries) {
    balance += e.type === 'DEBIT' ? e.amount : -e.amount;
  }
  balance = round(balance, 2);
  await tx.buyer.update({ where: { id: buyerId }, data: { balance } });
  return balance;
}
