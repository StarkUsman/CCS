import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { recomputeSellerBalance } from '../services/seller.js';
import { recomputeAccountBalance } from '../services/account.js';
import { upload, deletePhoto } from '../lib/uploads.js';

export const sellerPaymentsRouter = Router();

const sellerPaymentSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  accountId: z.coerce.number().int().positive('A business account is required'),
  receivedFrom: z.string().trim().optional().or(z.literal('')),
  description: z.string().trim().optional().or(z.literal('')),
  date: z.coerce.date().optional(),
});

// GET /sellers/:id/payments
sellerPaymentsRouter.get(
  '/sellers/:id/payments',
  asyncHandler(async (req, res) => {
    const sellerId = Number(req.params.id);
    const payments = await prisma.sellerPayment.findMany({
      where: { sellerId },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      include: { account: { select: { id: true, name: true } } },
    });
    res.json(payments);
  }),
);

// POST /sellers/:id/payments  (multipart: photo optional)
sellerPaymentsRouter.post(
  '/sellers/:id/payments',
  upload.single('photo'),
  asyncHandler(async (req, res) => {
    const sellerId = Number(req.params.id);
    const seller = await prisma.seller.findUnique({ where: { id: sellerId } });
    if (!seller) {
      if (req.file) deletePhoto(req.file.filename);
      throw new HttpError(404, 'Seller not found');
    }

    let data;
    try {
      data = sellerPaymentSchema.parse(req.body);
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
      const created = await tx.sellerPayment.create({
        data: {
          sellerId,
          accountId: data.accountId,
          date,
          amount: data.amount,
          receivedFrom: data.receivedFrom || null,
          description: data.description || null,
          photoPath,
        },
      });
      // Seller side: they owe us less.
      await tx.sellerLedgerEntry.create({
        data: {
          sellerId,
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
          description: `Payment from ${seller.name}`,
          sellerPaymentId: created.id,
        },
      });
      await recomputeSellerBalance(tx, sellerId);
      await recomputeAccountBalance(tx, data.accountId);
      return created;
    });

    res.status(201).json(payment);
  }),
);

// DELETE /seller-payments/:id
sellerPaymentsRouter.delete(
  '/seller-payments/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const payment = await prisma.sellerPayment.findUnique({ where: { id } });
    if (!payment) throw new HttpError(404, 'Payment not found');

    await prisma.$transaction(async (tx) => {
      await tx.sellerLedgerEntry.deleteMany({ where: { paymentId: id } });
      await tx.accountEntry.deleteMany({ where: { sellerPaymentId: id } });
      await tx.sellerPayment.delete({ where: { id } });
      await recomputeSellerBalance(tx, payment.sellerId);
      if (payment.accountId != null) await recomputeAccountBalance(tx, payment.accountId);
    });
    deletePhoto(payment.photoPath);

    res.json({ ok: true });
  }),
);
