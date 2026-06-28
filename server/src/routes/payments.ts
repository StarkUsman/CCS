import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { recomputeBalance } from '../services/ledger.js';
import { recomputeAccountBalance } from '../services/account.js';

export const paymentsRouter = Router();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, unique);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  },
});

const paymentSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  accountId: z.coerce.number().int().positive('A source account is required'),
  recipientName: z.string().trim().optional().or(z.literal('')),
  description: z.string().trim().optional().or(z.literal('')),
  date: z.coerce.date().optional(),
});

function deletePhoto(photoPath: string | null) {
  if (!photoPath) return;
  const file = path.join(UPLOADS_DIR, path.basename(photoPath));
  fs.promises.unlink(file).catch(() => {});
}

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

    res.status(201).json(payment);
  }),
);

// DELETE /payments/:id
paymentsRouter.delete(
  '/payments/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const payment = await prisma.payment.findUnique({ where: { id } });
    if (!payment) throw new HttpError(404, 'Payment not found');

    await prisma.$transaction(async (tx) => {
      await tx.ledgerEntry.deleteMany({ where: { paymentId: id } });
      await tx.accountEntry.deleteMany({ where: { paymentId: id } });
      await tx.payment.delete({ where: { id } });
      await recomputeBalance(tx, payment.customerId);
      if (payment.accountId != null) await recomputeAccountBalance(tx, payment.accountId);
    });
    deletePhoto(payment.photoPath);

    res.json({ ok: true });
  }),
);
