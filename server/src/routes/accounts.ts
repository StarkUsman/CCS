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
        payment: e.payment,
        buyerPayment: e.buyerPayment,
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
