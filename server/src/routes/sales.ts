import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { computeSale } from '../lib/calc.js';
import { getSettings } from '../lib/settings.js';
import { recomputeBuyerBalance } from '../services/buyer.js';
import { logAudit } from '../lib/audit.js';

export const salesRouter = Router();

// Half of a direct sale — it must be edited/deleted as a pair, never on its own.
const DIRECT_SALE_MSG =
  'This is a direct sale — edit or delete it from the Direct Sales page.';

const saleSchema = z.object({
  buyerId: z.coerce.number().int().positive(),
  cropTypeId: z.coerce.number().int().positive(),
  date: z.coerce.date().optional(),
  vehicleNumber: z.string().trim().optional().or(z.literal('')),
  driverName: z.string().trim().optional().or(z.literal('')),
  weightKg: z.coerce.number().positive('Weight is required'),
  kaatKg: z.coerce.number().min(0).default(0),
  moistureLossKg: z.coerce.number().min(0).default(0),
  pricePerMond: z.coerce.number().min(0),
});

const saleInclude = {
  buyer: true,
  cropType: true,
} satisfies Prisma.SaleInclude;

// Build the persisted data from validated input + recomputed values.
async function buildData(data: z.infer<typeof saleSchema>) {
  const settings = await getSettings();
  const c = computeSale(
    {
      weightKg: data.weightKg,
      kaatKg: data.kaatKg,
      moistureLossKg: data.moistureLossKg,
      pricePerMond: data.pricePerMond,
    },
    { maundKg: settings.maundKg },
  );
  return {
    buyerId: data.buyerId,
    cropTypeId: data.cropTypeId,
    date: data.date ?? new Date(),
    vehicleNumber: data.vehicleNumber || null,
    driverName: data.driverName || null,
    weightKg: data.weightKg,
    weightMonds: c.weightMonds,
    kaatKg: data.kaatKg,
    moistureLossKg: data.moistureLossKg,
    netWeightKg: c.netWeightKg,
    netWeightMonds: c.netWeightMonds,
    pricePerMond: data.pricePerMond,
    netAmount: c.netAmount,
  };
}

// GET /sales?search=&cropTypeId=&page=&pageSize=
salesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const search = (req.query.search as string)?.trim() ?? '';
    const cropTypeId = req.query.cropTypeId ? Number(req.query.cropTypeId) : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20));

    const where: Prisma.SaleWhereInput = {
      ...(cropTypeId ? { cropTypeId } : {}),
      ...(search
        ? {
            OR: [
              { buyer: { name: { contains: search } } },
              { buyer: { phone: { contains: search } } },
              { vehicleNumber: { contains: search } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      prisma.sale.count({ where }),
      prisma.sale.findMany({
        where,
        include: saleInclude,
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({ items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) || 1 });
  }),
);

salesRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const sale = await prisma.sale.findUnique({ where: { id }, include: saleInclude });
    if (!sale) throw new HttpError(404, 'Sale not found');
    res.json(sale);
  }),
);

salesRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = saleSchema.parse(req.body);
    const payload = await buildData(data);

    const sale = await prisma.$transaction(async (tx) => {
      const created = await tx.sale.create({ data: payload, include: saleInclude });
      // Buyer owes us the net amount → DEBIT.
      await tx.buyerLedgerEntry.create({
        data: {
          buyerId: created.buyerId,
          date: created.date,
          type: 'DEBIT',
          amount: created.netAmount,
          description: `Sale #${created.id} — ${created.cropType.name}`,
          saleId: created.id,
        },
      });
      await recomputeBuyerBalance(tx, created.buyerId);
      return created;
    });

    await logAudit({
      userId: req.user!.userId,
      module: 'Sale',
      action: 'CREATE',
      entityId: sale.id,
      after: sale,
      summary: `${sale.buyer.name} — ${sale.cropType.name}`,
    });
    res.status(201).json(sale);
  }),
);

salesRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const data = saleSchema.parse(req.body);
    const existing = await prisma.sale.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, 'Sale not found');
    if (existing.isDirect) throw new HttpError(409, DIRECT_SALE_MSG);
    const payload = await buildData(data);

    const sale = await prisma.$transaction(async (tx) => {
      const updated = await tx.sale.update({ where: { id }, data: payload, include: saleInclude });
      await tx.buyerLedgerEntry.update({
        where: { saleId: id },
        data: {
          buyerId: updated.buyerId,
          date: updated.date,
          amount: updated.netAmount,
          description: `Sale #${id} — ${updated.cropType.name}`,
        },
      });
      if (existing.buyerId !== updated.buyerId) {
        await recomputeBuyerBalance(tx, existing.buyerId);
      }
      await recomputeBuyerBalance(tx, updated.buyerId);
      return updated;
    });

    await logAudit({
      userId: req.user!.userId,
      module: 'Sale',
      action: 'UPDATE',
      entityId: id,
      before: existing,
      after: sale,
      summary: `${sale.buyer.name} — ${sale.cropType.name}`,
    });
    res.json(sale);
  }),
);

salesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.sale.findUnique({ where: { id }, include: saleInclude });
    if (!existing) throw new HttpError(404, 'Sale not found');
    if (existing.isDirect) throw new HttpError(409, DIRECT_SALE_MSG);

    await prisma.$transaction(async (tx) => {
      await tx.buyerLedgerEntry.deleteMany({ where: { saleId: id } });
      await tx.sale.delete({ where: { id } });
      await recomputeBuyerBalance(tx, existing.buyerId);
    });

    await logAudit({
      userId: req.user!.userId,
      module: 'Sale',
      action: 'DELETE',
      entityId: id,
      before: existing,
      summary: `${existing.buyer.name} — ${existing.cropType.name}`,
    });
    res.json({ ok: true });
  }),
);
