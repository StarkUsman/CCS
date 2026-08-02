import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { computePurchase } from '../lib/calc.js';
import { getSettings } from '../lib/settings.js';
import { recomputeBalance } from '../services/ledger.js';
import { logAudit } from '../lib/audit.js';

export const purchasesRouter = Router();

// Half of a direct sale — it must be edited/deleted as a pair, never on its own.
const DIRECT_SALE_MSG =
  'This is a direct sale — edit or delete it from the Direct Sales page.';

const purchaseSchema = z
  .object({
    customerId: z.coerce.number().int().positive(),
    cropTypeId: z.coerce.number().int().positive(),
    date: z.coerce.date().optional(),
    vehicleNumber: z.string().trim().optional().or(z.literal('')),
    scaleType: z.enum(['PLATFORM', 'FLOOR']),
    weightPerBag: z.coerce.number().positive('Weight per bag is required'),
    numberOfBags: z.coerce.number().int().min(0).optional(),
    extraBagWeight: z.coerce.number().min(0).optional(),
    rawWeightKg: z.coerce.number().min(0).optional(),
    // null / absent = derive from the settings rate; a number = user override.
    vibrationCutKg: z.coerce.number().min(0).nullish(),
    pricePerMond: z.coerce.number().min(0),
    transportCost: z.coerce.number().min(0).default(0),
  })
  .superRefine((val, ctx) => {
    if (val.scaleType === 'PLATFORM') {
      if (val.numberOfBags == null)
        ctx.addIssue({ code: 'custom', path: ['numberOfBags'], message: 'Number of bags is required' });
    } else if (val.rawWeightKg == null) {
      ctx.addIssue({ code: 'custom', path: ['rawWeightKg'], message: 'Raw weight is required' });
    }
  });

const purchaseInclude = {
  customer: true,
  cropType: true,
} satisfies Prisma.PurchaseInclude;

// Build the persisted Prisma data from validated input + recomputed values.
async function buildData(data: z.infer<typeof purchaseSchema>) {
  const settings = await getSettings();
  const c = computePurchase(
    {
      scaleType: data.scaleType,
      weightPerBag: data.weightPerBag,
      numberOfBags: data.numberOfBags,
      extraBagWeight: data.extraBagWeight ?? 0,
      rawWeightKg: data.rawWeightKg,
      vibrationCutKg: data.vibrationCutKg ?? null,
      pricePerMond: data.pricePerMond,
      transportCost: data.transportCost,
    },
    {
      maundKg: settings.maundKg,
      kaatKgPerBag: settings.kaatKgPerBag,
      vibrationKgPer100Monds: settings.vibrationKgPer100Monds,
    },
  );
  return {
    customerId: data.customerId,
    cropTypeId: data.cropTypeId,
    date: data.date ?? new Date(),
    vehicleNumber: data.vehicleNumber || null,
    scaleType: data.scaleType,
    weightPerBag: data.weightPerBag,
    numberOfBags: c.numberOfBags,
    extraBagWeight: c.extraBagWeight,
    kaatKg: c.kaatKg,
    vibrationCutKg: c.vibrationCutKg,
    vibrationOverride: data.vibrationCutKg != null,
    rawWeightKg: c.rawWeightKg,
    weightKg: c.saafiKg,
    weightMonds: c.weightMonds,
    pricePerMond: data.pricePerMond,
    transportCost: data.transportCost,
    netBill: c.netBill,
  };
}

// GET /purchases?search=&cropTypeId=&page=&pageSize=
purchasesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const search = (req.query.search as string)?.trim() ?? '';
    const cropTypeId = req.query.cropTypeId ? Number(req.query.cropTypeId) : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20));

    const where: Prisma.PurchaseWhereInput = {
      ...(cropTypeId ? { cropTypeId } : {}),
      ...(search
        ? {
            OR: [
              { customer: { name: { contains: search } } },
              { customer: { phone: { contains: search } } },
              { vehicleNumber: { contains: search } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      prisma.purchase.count({ where }),
      prisma.purchase.findMany({
        where,
        include: purchaseInclude,
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({ items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) || 1 });
  }),
);

purchasesRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const purchase = await prisma.purchase.findUnique({
      where: { id },
      include: purchaseInclude,
    });
    if (!purchase) throw new HttpError(404, 'Purchase not found');
    res.json(purchase);
  }),
);

purchasesRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = purchaseSchema.parse(req.body);
    const payload = await buildData(data);

    const purchase = await prisma.$transaction(async (tx) => {
      const created = await tx.purchase.create({ data: payload, include: purchaseInclude });
      await tx.ledgerEntry.create({
        data: {
          customerId: created.customerId,
          date: created.date,
          type: 'CREDIT',
          amount: created.netBill,
          description: `Purchase #${created.id} — ${created.cropType.name}`,
          purchaseId: created.id,
        },
      });
      await recomputeBalance(tx, created.customerId);
      return created;
    });

    await logAudit({
      userId: req.user!.userId,
      module: 'Purchase',
      action: 'CREATE',
      entityId: purchase.id,
      after: purchase,
      summary: `${purchase.customer.name} — ${purchase.cropType.name}`,
    });
    res.status(201).json(purchase);
  }),
);

purchasesRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const data = purchaseSchema.parse(req.body);
    const existing = await prisma.purchase.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, 'Purchase not found');
    if (existing.isDirect) throw new HttpError(409, DIRECT_SALE_MSG);
    const payload = await buildData(data);

    const purchase = await prisma.$transaction(async (tx) => {
      const updated = await tx.purchase.update({
        where: { id },
        data: payload,
        include: purchaseInclude,
      });
      await tx.ledgerEntry.update({
        where: { purchaseId: id },
        data: {
          customerId: updated.customerId,
          date: updated.date,
          amount: updated.netBill,
          description: `Purchase #${id} — ${updated.cropType.name}`,
        },
      });
      if (existing.customerId !== updated.customerId) {
        await recomputeBalance(tx, existing.customerId);
      }
      await recomputeBalance(tx, updated.customerId);
      return updated;
    });

    await logAudit({
      userId: req.user!.userId,
      module: 'Purchase',
      action: 'UPDATE',
      entityId: id,
      before: existing,
      after: purchase,
      summary: `${purchase.customer.name} — ${purchase.cropType.name}`,
    });
    res.json(purchase);
  }),
);

purchasesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.purchase.findUnique({ where: { id }, include: purchaseInclude });
    if (!existing) throw new HttpError(404, 'Purchase not found');
    if (existing.isDirect) throw new HttpError(409, DIRECT_SALE_MSG);

    await prisma.$transaction(async (tx) => {
      await tx.ledgerEntry.deleteMany({ where: { purchaseId: id } });
      await tx.purchase.delete({ where: { id } });
      await recomputeBalance(tx, existing.customerId);
    });

    await logAudit({
      userId: req.user!.userId,
      module: 'Purchase',
      action: 'DELETE',
      entityId: id,
      before: existing,
      summary: `${existing.customer.name} — ${existing.cropType.name}`,
    });
    res.json({ ok: true });
  }),
);
