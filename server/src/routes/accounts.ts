import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { round } from '../lib/calc.js';
import { recomputeAccountBalance } from '../services/account.js';
import { perm } from '../middleware/auth.js';
import { logAudit } from '../lib/audit.js';

export const accountsRouter = Router();

// All routes in this file are the "accounts" module (gate by verb).
accountsRouter.use(perm('accounts'));

const accountSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  bankName: z.string().trim().optional().or(z.literal('')),
  accountNumber: z.string().trim().optional().or(z.literal('')),
  openingBalance: z.coerce.number().default(0),
});

const entrySchema = z.object({
  type: z.enum(['DEPOSIT', 'WITHDRAWAL']),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  description: z.string().trim().optional().or(z.literal('')),
  date: z.coerce.date().optional(),
});

const transferSchema = z
  .object({
    fromAccountId: z.coerce.number().int().positive(),
    toAccountId: z.coerce.number().int().positive(),
    amount: z.coerce.number().positive('Amount must be greater than 0'),
    description: z.string().trim().optional().or(z.literal('')),
    date: z.coerce.date().optional(),
  })
  .refine((v) => v.fromAccountId !== v.toAccountId, {
    path: ['toAccountId'],
    message: 'Choose two different accounts',
  });

// Both legs of a transfer carry the account names so the UI can label them
// ("Transfer to X" / "Transfer from Y") in the user's language.
const transferInclude = {
  fromAccount: { select: { id: true, name: true } },
  toAccount: { select: { id: true, name: true } },
};

// GET /accounts — list all with cached balance
accountsRouter.get(
  '/accounts',
  asyncHandler(async (_req, res) => {
    const accounts = await prisma.account.findMany({ orderBy: { name: 'asc' } });
    res.json(accounts);
  }),
);

// GET /accounts/:id
accountsRouter.get(
  '/accounts/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const account = await prisma.account.findUnique({ where: { id } });
    if (!account) throw new HttpError(404, 'Account not found');
    res.json(account);
  }),
);

// GET /accounts/:id/ledger — entries oldest→newest with running balance seeded by openingBalance
accountsRouter.get(
  '/accounts/:id/ledger',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const account = await prisma.account.findUnique({ where: { id } });
    if (!account) throw new HttpError(404, 'Account not found');

    const entries = await prisma.accountEntry.findMany({
      where: { accountId: id },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      include: {
        payment: { include: { customer: true } },
        buyerPayment: { include: { buyer: true } },
        transfer: { include: transferInclude },
      },
    });

    let running = round(account.openingBalance, 2);
    const rows = entries.map((e) => {
      running = round(running + (e.type === 'DEPOSIT' ? e.amount : -e.amount), 2);
      return {
        id: e.id,
        date: e.date,
        type: e.type,
        amount: e.amount,
        description: e.description,
        balance: running,
        paymentId: e.paymentId,
        buyerPaymentId: e.buyerPaymentId,
        transferId: e.transferId,
        payment: e.payment,
        buyerPayment: e.buyerPayment,
        transfer: e.transfer,
      };
    });

    res.json({ account, entries: rows });
  }),
);

// POST /accounts
accountsRouter.post(
  '/accounts',
  asyncHandler(async (req, res) => {
    const data = accountSchema.parse(req.body);
    const account = await prisma.account.create({
      data: {
        name: data.name,
        bankName: data.bankName || null,
        accountNumber: data.accountNumber || null,
        openingBalance: data.openingBalance,
        balance: data.openingBalance,
      },
    });
    await logAudit({
      userId: req.user!.userId,
      module: 'Account',
      action: 'CREATE',
      entityId: account.id,
      after: account,
      summary: account.name,
    });
    res.status(201).json(account);
  }),
);

// PUT /accounts/:id — opening balance may change, so recompute
accountsRouter.put(
  '/accounts/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const data = accountSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.account.findUnique({ where: { id } });
      if (!existing) throw new HttpError(404, 'Account not found');
      await tx.account.update({
        where: { id },
        data: {
          name: data.name,
          bankName: data.bankName || null,
          accountNumber: data.accountNumber || null,
          openingBalance: data.openingBalance,
        },
      });
      await recomputeAccountBalance(tx, id);
      const updated = await tx.account.findUnique({ where: { id } });
      return { existing, updated };
    });

    await logAudit({
      userId: req.user!.userId,
      module: 'Account',
      action: 'UPDATE',
      entityId: id,
      before: result.existing,
      after: result.updated,
      summary: result.updated!.name,
    });
    res.json(result.updated);
  }),
);

// DELETE /accounts/:id — blocked if it has entries or linked payments
accountsRouter.delete(
  '/accounts/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.account.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, 'Account not found');
    const [entries, payments, buyerPayments] = await Promise.all([
      prisma.accountEntry.count({ where: { accountId: id } }),
      prisma.payment.count({ where: { accountId: id } }),
      prisma.buyerPayment.count({ where: { accountId: id } }),
    ]);
    if (entries > 0 || payments > 0 || buyerPayments > 0) {
      throw new HttpError(
        409,
        'Cannot delete an account with transactions or payments. Its ledger must be preserved.',
      );
    }
    await prisma.account.delete({ where: { id } });
    await logAudit({
      userId: req.user!.userId,
      module: 'Account',
      action: 'DELETE',
      entityId: id,
      before: existing,
      summary: existing.name,
    });
    res.json({ ok: true });
  }),
);

// POST /accounts/:id/entries — manual deposit / withdrawal
accountsRouter.post(
  '/accounts/:id/entries',
  asyncHandler(async (req, res) => {
    const accountId = Number(req.params.id);
    const account = await prisma.account.findUnique({ where: { id: accountId } });
    if (!account) throw new HttpError(404, 'Account not found');

    const data = entrySchema.parse(req.body);
    const date = data.date ?? new Date();

    const entry = await prisma.$transaction(async (tx) => {
      const created = await tx.accountEntry.create({
        data: {
          accountId,
          date,
          type: data.type,
          amount: data.amount,
          description: data.description || null,
        },
      });
      await recomputeAccountBalance(tx, accountId);
      return created;
    });

    await logAudit({
      userId: req.user!.userId,
      module: 'AccountEntry',
      action: 'CREATE',
      entityId: entry.id,
      after: entry,
      summary: `${entry.type} — ${account.name}`,
    });
    res.status(201).json(entry);
  }),
);

// DELETE /account-entries/:id — manual entries only (payment-linked entries are owned by the payment)
accountsRouter.delete(
  '/account-entries/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const entry = await prisma.accountEntry.findUnique({ where: { id }, include: { account: true } });
    if (!entry) throw new HttpError(404, 'Entry not found');
    if (entry.paymentId != null) {
      throw new HttpError(
        409,
        'This entry belongs to a customer payment. Delete it from the customer ledger instead.',
      );
    }
    if (entry.buyerPaymentId != null) {
      throw new HttpError(
        409,
        'This entry belongs to a buyer payment. Delete it from the buyer ledger instead.',
      );
    }
    if (entry.transferId != null) {
      throw new HttpError(
        409,
        'This entry is one half of an account transfer. Delete the transfer to remove both sides.',
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.accountEntry.delete({ where: { id } });
      await recomputeAccountBalance(tx, entry.accountId);
    });

    await logAudit({
      userId: req.user!.userId,
      module: 'AccountEntry',
      action: 'DELETE',
      entityId: id,
      before: entry,
      summary: `${entry.type} — ${entry.account.name}`,
    });
    res.json({ ok: true });
  }),
);

// POST /account-transfers — move money between two of the shop's own accounts.
// Writes a WITHDRAWAL on the source and a matching DEPOSIT on the destination in
// one transaction, both owned by the transfer so they can never drift apart.
// The business total is unchanged, so transfers are excluded from /reports/cashflow.
accountsRouter.post(
  '/account-transfers',
  asyncHandler(async (req, res) => {
    const data = transferSchema.parse(req.body);

    const [from, to] = await Promise.all([
      prisma.account.findUnique({ where: { id: data.fromAccountId } }),
      prisma.account.findUnique({ where: { id: data.toAccountId } }),
    ]);
    if (!from) throw new HttpError(404, 'Source account not found');
    if (!to) throw new HttpError(404, 'Destination account not found');

    const date = data.date ?? new Date();
    const description = data.description || null;

    const transfer = await prisma.$transaction(async (tx) => {
      const created = await tx.accountTransfer.create({
        data: {
          fromAccountId: from.id,
          toAccountId: to.id,
          date,
          amount: data.amount,
          description,
        },
        include: transferInclude,
      });
      // Overdrawing the source is allowed, same as a customer payment.
      await tx.accountEntry.create({
        data: {
          accountId: from.id,
          date,
          type: 'WITHDRAWAL',
          amount: data.amount,
          description,
          transferId: created.id,
        },
      });
      await tx.accountEntry.create({
        data: {
          accountId: to.id,
          date,
          type: 'DEPOSIT',
          amount: data.amount,
          description,
          transferId: created.id,
        },
      });
      await recomputeAccountBalance(tx, from.id);
      await recomputeAccountBalance(tx, to.id);
      return created;
    });

    await logAudit({
      userId: req.user!.userId,
      module: 'AccountTransfer',
      action: 'CREATE',
      entityId: transfer.id,
      after: transfer,
      summary: `${from.name} → ${to.name}`,
    });
    res.status(201).json(transfer);
  }),
);

// DELETE /account-transfers/:id — removes both legs (the entries cascade).
accountsRouter.delete(
  '/account-transfers/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.accountTransfer.findUnique({
      where: { id },
      include: transferInclude,
    });
    if (!existing) throw new HttpError(404, 'Transfer not found');

    await prisma.$transaction(async (tx) => {
      await tx.accountTransfer.delete({ where: { id } });
      await recomputeAccountBalance(tx, existing.fromAccountId);
      await recomputeAccountBalance(tx, existing.toAccountId);
    });

    await logAudit({
      userId: req.user!.userId,
      module: 'AccountTransfer',
      action: 'DELETE',
      entityId: id,
      before: existing,
      summary: `${existing.fromAccount.name} → ${existing.toAccount.name}`,
    });
    res.json({ ok: true });
  }),
);
