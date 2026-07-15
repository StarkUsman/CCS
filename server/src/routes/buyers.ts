import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { round } from '../lib/calc.js';
import { logAudit } from '../lib/audit.js';

export const buyersRouter = Router();

const buyerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  phone: z.string().trim().optional().or(z.literal('')),
  address: z.string().trim().optional().or(z.literal('')),
});

// GET /buyers?search=&page=&pageSize=
buyersRouter.get(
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
      prisma.buyer.count({ where }),
      prisma.buyer.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({ items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) || 1 });
  }),
);

buyersRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const buyer = await prisma.buyer.findUnique({ where: { id } });
    if (!buyer) throw new HttpError(404, 'Buyer not found');
    res.json(buyer);
  }),
);

// GET /buyers/:id/ledger — entries oldest→newest with running balance (+ = owes us)
buyersRouter.get(
  '/:id/ledger',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const buyer = await prisma.buyer.findUnique({ where: { id } });
    if (!buyer) throw new HttpError(404, 'Buyer not found');

    const entries = await prisma.buyerLedgerEntry.findMany({
      where: { buyerId: id },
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

    res.json({ buyer, entries: rows });
  }),
);

buyersRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = buyerSchema.parse(req.body);
    const buyer = await prisma.buyer.create({
      data: { name: data.name, phone: data.phone || null, address: data.address || null },
    });
    await logAudit({
      userId: req.user!.userId,
      module: 'Buyer',
      action: 'CREATE',
      entityId: buyer.id,
      after: buyer,
      summary: buyer.name,
    });
    res.status(201).json(buyer);
  }),
);

buyersRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const data = buyerSchema.parse(req.body);
    const existing = await prisma.buyer.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, 'Buyer not found');
    const buyer = await prisma.buyer.update({
      where: { id },
      data: { name: data.name, phone: data.phone || null, address: data.address || null },
    });
    await logAudit({
      userId: req.user!.userId,
      module: 'Buyer',
      action: 'UPDATE',
      entityId: id,
      before: existing,
      after: buyer,
      summary: buyer.name,
    });
    res.json(buyer);
  }),
);

buyersRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.buyer.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, 'Buyer not found');
    const [payments, ledgerEntries] = await Promise.all([
      prisma.buyerPayment.count({ where: { buyerId: id } }),
      prisma.buyerLedgerEntry.count({ where: { buyerId: id } }),
    ]);
    if (payments > 0 || ledgerEntries > 0) {
      throw new HttpError(
        409,
        'Cannot delete a buyer with payments or ledger history. Their ledger must be preserved.',
      );
    }
    await prisma.buyer.delete({ where: { id } });
    await logAudit({
      userId: req.user!.userId,
      module: 'Buyer',
      action: 'DELETE',
      entityId: id,
      before: existing,
      summary: existing.name,
    });
    res.json({ ok: true });
  }),
);
