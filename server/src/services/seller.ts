import type { Prisma } from '@prisma/client';
import { round } from '../lib/calc.js';

// Transaction client type (the `tx` handed to prisma.$transaction callbacks).
type Tx = Prisma.TransactionClient;

// Recompute a seller's cached balance from their ledger entries.
// balance = Σ(DEBIT) - Σ(CREDIT)   (+ = seller owes us, - = advance / we owe them)
export async function recomputeSellerBalance(tx: Tx, sellerId: number): Promise<number> {
  const entries = await tx.sellerLedgerEntry.findMany({
    where: { sellerId },
    select: { type: true, amount: true },
  });
  let balance = 0;
  for (const e of entries) {
    balance += e.type === 'DEBIT' ? e.amount : -e.amount;
  }
  balance = round(balance, 2);
  await tx.seller.update({ where: { id: sellerId }, data: { balance } });
  return balance;
}
