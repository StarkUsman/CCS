import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { round } from '../lib/calc.js';

export const sellersRouter = Router();

const sellerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  phone: z.string().trim().optional().or(z.literal('')),
  address: z.string().trim().optional().or(z.literal('')),
});

// GET /sellers?search=&page=&pageSize=
sellersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const search = (req.query.search as string)?.trim() ?? '';
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20));

    const where = search
      ? {
          OR: [
            { name: { contains: search } },
            { phone: { contains: search } },
            { address: { contains: search } },
          ],
        }
      : {};

    const [total, items] = await Promise.all([
      prisma.seller.count({ where }),
      prisma.seller.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({ items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) || 1 });
  }),
);

sellersRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const seller = await prisma.seller.findUnique({ where: { id } });
    if (!seller) throw new HttpError(404, 'Seller not found');
    res.json(seller);
  }),
);

// GET /sellers/:id/ledger — entries oldest→newest with running balance (+ = owes us)
sellersRouter.get(
  '/:id/ledger',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const seller = await prisma.seller.findUnique({ where: { id } });
    if (!seller) throw new HttpError(404, 'Seller not found');

    const entries = await prisma.sellerLedgerEntry.findMany({
      where: { sellerId: id },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      include: {
        payment: { include: { account: { select: { id: true, name: true } } } },
      },
    });

    let running = 0;
    const rows = entries.map((e) => {
      running = round(running + (e.type === 'DEBIT' ? e.amount : -e.amount), 2);
      return {
        id: e.id,
        date: e.date,
        type: e.type,
        amount: e.amount,
        description: e.description,
        balance: running,
        payment: e.payment,
      };
    });

    res.json({ seller, entries: rows });
  }),
);

sellersRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = sellerSchema.parse(req.body);
    const seller = await prisma.seller.create({
      data: { name: data.name, phone: data.phone || null, address: data.address || null },
    });
    res.status(201).json(seller);
  }),
);

sellersRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const data = sellerSchema.parse(req.body);
    const seller = await prisma.seller.update({
      where: { id },
      data: { name: data.name, phone: data.phone || null, address: data.address || null },
    });
    res.json(seller);
  }),
);

sellersRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const [payments, ledgerEntries] = await Promise.all([
      prisma.sellerPayment.count({ where: { sellerId: id } }),
      prisma.sellerLedgerEntry.count({ where: { sellerId: id } }),
    ]);
    if (payments > 0 || ledgerEntries > 0) {
      throw new HttpError(
        409,
        'Cannot delete a seller with payments or ledger history. Their ledger must be preserved.',
      );
    }
    await prisma.seller.delete({ where: { id } });
    res.json({ ok: true });
  }),
);
