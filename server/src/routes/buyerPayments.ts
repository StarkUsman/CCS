import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { recomputeBuyerBalance } from '../services/buyer.js';
import { recomputeAccountBalance } from '../services/account.js';
import { upload, deletePhoto } from '../lib/uploads.js';
import { perm } from '../middleware/auth.js';
import { logAudit } from '../lib/audit.js';

export const buyerPaymentsRouter = Router();

// Buyer payments belong to the "buyers" module (gate by verb).
buyerPaymentsRouter.use(perm('buyers'));

const buyerPaymentSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  accountId: z.coerce.number().int().positive('A business account is required'),
  receivedFrom: z.string().trim().optional().or(z.literal('')),
  description: z.string().trim().optional().or(z.literal('')),
  date: z.coerce.date().optional(),
});

// GET /buyers/:id/payments
buyerPaymentsRouter.get(
  '/buyers/:id/payments',
  asyncHandler(async (req, res) => {
    const buyerId = Number(req.params.id);
    const payments = await prisma.buyerPayment.findMany({
      where: { buyerId },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      include: { account: { select: { id: true, name: true } } },
    });
    res.json(payments);
  }),
);

// POST /buyers/:id/payments  (multipart: photo optional)
buyerPaymentsRouter.post(
  '/buyers/:id/payments',
  upload.single('photo'),
  asyncHandler(async (req, res) => {
    const buyerId = Number(req.params.id);
    const buyer = await prisma.buyer.findUnique({ where: { id: buyerId } });
    if (!buyer) {
      if (req.file) deletePhoto(req.file.filename);
      throw new HttpError(404, 'Buyer not found');
    }

    let data;
    try {
      data = buyerPaymentSchema.parse(req.body);
    } catch (e) {
      if (req.file) deletePhoto(req.file.filename);
      throw e;
    }

    const account = await prisma.account.findUnique({ where: { id: data.accountId } });
    if (!account) {
      if (req.file) deletePhoto(req.file.filename);
      throw new HttpError(404, 'Business account not found');
    }

    const date = data.date ?? new Date();
    const photoPath = req.file ? `/uploads/${req.file.filename}` : null;

    const payment = await prisma.$transaction(async (tx) => {
      const created = await tx.buyerPayment.create({
        data: {
          buyerId,
          accountId: data.accountId,
          date,
          amount: data.amount,
          receivedFrom: data.receivedFrom || null,
          description: data.description || null,
          photoPath,
        },
      });
      // Buyer side: they owe us less.
      await tx.buyerLedgerEntry.create({
        data: {
          buyerId,
          date,
          type: 'CREDIT',
          amount: data.amount,
          description: data.description || `Payment #${created.id}`,
          paymentId: created.id,
        },
      });
      // Account side: money enters the business account.
      await tx.accountEntry.create({
        data: {
          accountId: data.accountId,
          date,
          type: 'DEPOSIT',
          amount: data.amount,
          description: `Payment from ${buyer.name}`,
          buyerPaymentId: created.id,
        },
      });
      await recomputeBuyerBalance(tx, buyerId);
      await recomputeAccountBalance(tx, data.accountId);
      return created;
    });

    await logAudit({
      userId: req.user!.userId,
      module: 'BuyerPayment',
      action: 'CREATE',
      entityId: payment.id,
      after: payment,
      summary: `Payment from ${buyer.name}`,
    });
    res.status(201).json(payment);
  }),
);

// DELETE /buyer-payments/:id
buyerPaymentsRouter.delete(
  '/buyer-payments/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const payment = await prisma.buyerPayment.findUnique({ where: { id }, include: { buyer: true } });
    if (!payment) throw new HttpError(404, 'Payment not found');

    await prisma.$transaction(async (tx) => {
      await tx.buyerLedgerEntry.deleteMany({ where: { paymentId: id } });
      await tx.accountEntry.deleteMany({ where: { buyerPaymentId: id } });
      await tx.buyerPayment.delete({ where: { id } });
      await recomputeBuyerBalance(tx, payment.buyerId);
      if (payment.accountId != null) await recomputeAccountBalance(tx, payment.accountId);
    });
    deletePhoto(payment.photoPath);

    await logAudit({
      userId: req.user!.userId,
      module: 'BuyerPayment',
      action: 'DELETE',
      entityId: id,
      before: payment,
      summary: `Payment from ${payment.buyer.name}`,
    });
    res.json({ ok: true });
  }),
);
