import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { recomputeBalance } from '../services/ledger.js';
import { recomputeAccountBalance } from '../services/account.js';
import { upload, deletePhoto, UPLOADS_DIR } from '../lib/uploads.js';
import { perm } from '../middleware/auth.js';
import { logAudit } from '../lib/audit.js';

export const paymentsRouter = Router();

// Customer payments belong to the "customers" module (gate by verb).
paymentsRouter.use(perm('customers'));

// Re-exported for index.ts (serves /uploads behind auth).
export { UPLOADS_DIR };

const paymentSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  accountId: z.coerce.number().int().positive('A source account is required'),
  recipientName: z.string().trim().optional().or(z.literal('')),
  description: z.string().trim().optional().or(z.literal('')),
  date: z.coerce.date().optional(),
});

// GET /customers/:id/payments
paymentsRouter.get(
  '/customers/:id/payments',
  asyncHandler(async (req, res) => {
    const customerId = Number(req.params.id);
    const payments = await prisma.payment.findMany({
      where: { customerId },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      include: { account: { select: { id: true, name: true } } },
    });
    res.json(payments);
  }),
);

// POST /customers/:id/payments  (multipart: photo optional)
paymentsRouter.post(
  '/customers/:id/payments',
  upload.single('photo'),
  asyncHandler(async (req, res) => {
    const customerId = Number(req.params.id);
    const customer = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) {
      if (req.file) deletePhoto(req.file.filename);
      throw new HttpError(404, 'Customer not found');
    }

    let data;
    try {
      data = paymentSchema.parse(req.body);
    } catch (e) {
      if (req.file) deletePhoto(req.file.filename);
      throw e;
    }

    const account = await prisma.account.findUnique({ where: { id: data.accountId } });
    if (!account) {
      if (req.file) deletePhoto(req.file.filename);
      throw new HttpError(404, 'Source account not found');
    }

    const date = data.date ?? new Date();
    const photoPath = req.file ? `/uploads/${req.file.filename}` : null;

    const payment = await prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          customerId,
          accountId: data.accountId,
          date,
          amount: data.amount,
          recipientName: data.recipientName || null,
          description: data.description || null,
          photoPath,
        },
      });
      // Customer side: we owe them less.
      await tx.ledgerEntry.create({
        data: {
          customerId,
          date,
          type: 'DEBIT',
          amount: data.amount,
          description: data.description || `Payment #${created.id}`,
          paymentId: created.id,
        },
      });
      // Account side: money leaves the account. Overdraw is allowed (not blocked).
      await tx.accountEntry.create({
        data: {
          accountId: data.accountId,
          date,
          type: 'WITHDRAWAL',
          amount: data.amount,
          description: `Payment to ${customer.name}`,
          paymentId: created.id,
        },
      });
      await recomputeBalance(tx, customerId);
      await recomputeAccountBalance(tx, data.accountId);
      return created;
    });

    await logAudit({
      userId: req.user!.userId,
      module: 'Payment',
      action: 'CREATE',
      entityId: payment.id,
      after: payment,
      summary: `Payment to ${customer.name}`,
    });
    res.status(201).json(payment);
  }),
);

// DELETE /payments/:id
paymentsRouter.delete(
  '/payments/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const payment = await prisma.payment.findUnique({ where: { id }, include: { customer: true } });
    if (!payment) throw new HttpError(404, 'Payment not found');

    await prisma.$transaction(async (tx) => {
      await tx.ledgerEntry.deleteMany({ where: { paymentId: id } });
      await tx.accountEntry.deleteMany({ where: { paymentId: id } });
      await tx.payment.delete({ where: { id } });
      await recomputeBalance(tx, payment.customerId);
      if (payment.accountId != null) await recomputeAccountBalance(tx, payment.accountId);
    });
    deletePhoto(payment.photoPath);

    await logAudit({
      userId: req.user!.userId,
      module: 'Payment',
      action: 'DELETE',
      entityId: id,
      before: payment,
      summary: `Payment to ${payment.customer.name}`,
    });
    res.json({ ok: true });
  }),
);
