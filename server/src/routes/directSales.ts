// Direct sale — buying a load from a customer and sending it straight to a
// buyer, so the crop never enters inventory. It is stored as a normal Purchase
// and a normal Sale, both flagged `isDirect` and linked by Sale.sourcePurchaseId,
// so every ledger, report and balance treats it like the real trade it is. Only
// the inventory aggregations (routes/inventory.ts, /reports/inventory) skip it.
//
// A direct sale is always created, edited and deleted as a pair — the plain
// /purchases and /sales routes reject direct rows with a 409.
//
// Resources are keyed by the PURCHASE id.

import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { computeDirectSale } from '../lib/calc.js';
import { getSettings } from '../lib/settings.js';
import { recomputeBalance } from '../services/ledger.js';
import { recomputeBuyerBalance } from '../services/buyer.js';
import { logAudit } from '../lib/audit.js';

export const directSalesRouter = Router();

const directSaleSchema = z
  .object({
    customerId: z.coerce.number().int().positive(),
    buyerId: z.coerce.number().int().positive(),
    cropTypeId: z.coerce.number().int().positive(),
    date: z.coerce.date().optional(),
    vehicleNumber: z.string().trim().optional().or(z.literal('')),
    driverName: z.string().trim().optional().or(z.literal('')),
    // Purchase side — identical to the /purchases schema.
    scaleType: z.enum(['PLATFORM', 'FLOOR']),
    weightPerBag: z.coerce.number().positive('Weight per bag is required'),
    numberOfBags: z.coerce.number().int().min(0).optional(),
    extraBagWeight: z.coerce.number().min(0).optional(),
    rawWeightKg: z.coerce.number().min(0).optional(),
    vibrationCutKg: z.coerce.number().min(0).nullish(),
    pricePerMond: z.coerce.number().min(0),
    transportCost: z.coerce.number().min(0).default(0),
    // Sale side. saleWeightKg null/absent = chain from the purchase net weight.
    saleWeightKg: z.coerce.number().min(0).nullish(),
    saleKaatKg: z.coerce.number().min(0).default(0),
    moistureLossKg: z.coerce.number().min(0).default(0),
    salePricePerMond: z.coerce.number().min(0),
  })
  .superRefine((val, ctx) => {
    if (val.scaleType === 'PLATFORM') {
      if (val.numberOfBags == null)
        ctx.addIssue({ code: 'custom', path: ['numberOfBags'], message: 'Number of bags is required' });
    } else if (val.rawWeightKg == null) {
      ctx.addIssue({ code: 'custom', path: ['rawWeightKg'], message: 'Raw weight is required' });
    }
  });

// A direct sale is returned as the purchase row with its paired sale attached.
const directInclude = {
  customer: true,
  cropType: true,
  directSale: { include: { buyer: true, cropType: true } },
} satisfies Prisma.PurchaseInclude;

// Build both persisted rows from validated input + recomputed values.
async function buildData(data: z.infer<typeof directSaleSchema>) {
  const settings = await getSettings();
  const c = computeDirectSale(
    {
      purchase: {
        scaleType: data.scaleType,
        weightPerBag: data.weightPerBag,
        numberOfBags: data.numberOfBags,
        extraBagWeight: data.extraBagWeight ?? 0,
        rawWeightKg: data.rawWeightKg,
        vibrationCutKg: data.vibrationCutKg ?? null,
        pricePerMond: data.pricePerMond,
        transportCost: data.transportCost,
      },
      saleWeightKg: data.saleWeightKg ?? null,
      saleKaatKg: data.saleKaatKg,
      moistureLossKg: data.moistureLossKg,
      salePricePerMond: data.salePricePerMond,
    },
    {
      maundKg: settings.maundKg,
      kaatKgPerBag: settings.kaatKgPerBag,
      vibrationKgPer100Monds: settings.vibrationKgPer100Monds,
    },
  );
  const date = data.date ?? new Date();

  return {
    date,
    purchase: {
      customerId: data.customerId,
      cropTypeId: data.cropTypeId,
      date,
      vehicleNumber: data.vehicleNumber || null,
      scaleType: data.scaleType,
      weightPerBag: data.weightPerBag,
      numberOfBags: c.purchase.numberOfBags,
      extraBagWeight: c.purchase.extraBagWeight,
      kaatKg: c.purchase.kaatKg,
      vibrationCutKg: c.purchase.vibrationCutKg,
      vibrationOverride: data.vibrationCutKg != null,
      rawWeightKg: c.purchase.rawWeightKg,
      weightKg: c.purchase.saafiKg,
      weightMonds: c.purchase.weightMonds,
      pricePerMond: data.pricePerMond,
      transportCost: data.transportCost,
      netBill: c.purchase.netBill,
      isDirect: true,
    },
    sale: {
      buyerId: data.buyerId,
      cropTypeId: data.cropTypeId,
      date,
      vehicleNumber: data.vehicleNumber || null,
      driverName: data.driverName || null,
      weightKg: c.saleWeightKg,
      weightMonds: c.sale.weightMonds,
      kaatKg: data.saleKaatKg,
      moistureLossKg: data.moistureLossKg,
      netWeightKg: c.sale.netWeightKg,
      netWeightMonds: c.sale.netWeightMonds,
      pricePerMond: data.salePricePerMond,
      netAmount: c.sale.netAmount,
      isDirect: true,
    },
  };
}

async function findDirect(id: number) {
  const purchase = await prisma.purchase.findUnique({ where: { id }, include: directInclude });
  if (!purchase?.isDirect || !purchase.directSale) throw new HttpError(404, 'Direct sale not found');
  return purchase;
}

// GET /direct-sales?search=&cropTypeId=&page=&pageSize=
directSalesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const search = (req.query.search as string)?.trim() ?? '';
    const cropTypeId = req.query.cropTypeId ? Number(req.query.cropTypeId) : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20));

    const where: Prisma.PurchaseWhereInput = {
      isDirect: true,
      ...(cropTypeId ? { cropTypeId } : {}),
      ...(search
        ? {
            OR: [
              { customer: { name: { contains: search } } },
              { customer: { phone: { contains: search } } },
              { directSale: { buyer: { name: { contains: search } } } },
              { vehicleNumber: { contains: search } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      prisma.purchase.count({ where }),
      prisma.purchase.findMany({
        where,
        include: directInclude,
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({ items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) || 1 });
  }),
);

directSalesRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    res.json(await findDirect(Number(req.params.id)));
  }),
);

directSalesRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = directSaleSchema.parse(req.body);
    const payload = await buildData(data);

    const created = await prisma.$transaction(async (tx) => {
      // Purchase half — the customer is owed the net bill (CREDIT).
      const purchase = await tx.purchase.create({
        data: payload.purchase,
        include: { cropType: true },
      });
      await tx.ledgerEntry.create({
        data: {
          customerId: purchase.customerId,
          date: purchase.date,
          type: 'CREDIT',
          amount: purchase.netBill,
          description: `Direct sale #${purchase.id} — ${purchase.cropType.name} (purchase)`,
          purchaseId: purchase.id,
        },
      });

      // Sale half — the buyer owes the net amount (DEBIT).
      const sale = await tx.sale.create({
        data: { ...payload.sale, sourcePurchaseId: purchase.id },
      });
      await tx.buyerLedgerEntry.create({
        data: {
          buyerId: sale.buyerId,
          date: sale.date,
          type: 'DEBIT',
          amount: sale.netAmount,
          description: `Direct sale #${purchase.id} — ${purchase.cropType.name} (sale #${sale.id})`,
          saleId: sale.id,
        },
      });

      await recomputeBalance(tx, purchase.customerId);
      await recomputeBuyerBalance(tx, sale.buyerId);
      return purchase.id;
    });

    const result = await findDirect(created);
    await logAudit({
      userId: req.user!.userId,
      module: 'DirectSale',
      action: 'CREATE',
      entityId: result.id,
      after: result,
      summary: `${result.customer.name} → ${result.directSale!.buyer.name} — ${result.cropType.name}`,
    });
    res.status(201).json(result);
  }),
);

directSalesRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await findDirect(id);
    const data = directSaleSchema.parse(req.body);
    const payload = await buildData(data);
    const saleId = existing.directSale!.id;

    await prisma.$transaction(async (tx) => {
      const purchase = await tx.purchase.update({
        where: { id },
        data: payload.purchase,
        include: { cropType: true },
      });
      await tx.ledgerEntry.update({
        where: { purchaseId: id },
        data: {
          customerId: purchase.customerId,
          date: purchase.date,
          amount: purchase.netBill,
          description: `Direct sale #${id} — ${purchase.cropType.name} (purchase)`,
        },
      });

      const sale = await tx.sale.update({ where: { id: saleId }, data: payload.sale });
      await tx.buyerLedgerEntry.update({
        where: { saleId },
        data: {
          buyerId: sale.buyerId,
          date: sale.date,
          amount: sale.netAmount,
          description: `Direct sale #${id} — ${purchase.cropType.name} (sale #${saleId})`,
        },
      });

      // Recompute the party that lost the entry too, when either side changed hands.
      if (existing.customerId !== purchase.customerId) {
        await recomputeBalance(tx, existing.customerId);
      }
      await recomputeBalance(tx, purchase.customerId);
      if (existing.directSale!.buyerId !== sale.buyerId) {
        await recomputeBuyerBalance(tx, existing.directSale!.buyerId);
      }
      await recomputeBuyerBalance(tx, sale.buyerId);
    });

    const result = await findDirect(id);
    await logAudit({
      userId: req.user!.userId,
      module: 'DirectSale',
      action: 'UPDATE',
      entityId: id,
      before: existing,
      after: result,
      summary: `${result.customer.name} → ${result.directSale!.buyer.name} — ${result.cropType.name}`,
    });
    res.json(result);
  }),
);

directSalesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await findDirect(id);
    const sale = existing.directSale!;

    await prisma.$transaction(async (tx) => {
      // Sale half first — Sale.sourcePurchaseId is onDelete: Restrict.
      await tx.buyerLedgerEntry.deleteMany({ where: { saleId: sale.id } });
      await tx.sale.delete({ where: { id: sale.id } });
      await tx.ledgerEntry.deleteMany({ where: { purchaseId: id } });
      await tx.purchase.delete({ where: { id } });
      await recomputeBalance(tx, existing.customerId);
      await recomputeBuyerBalance(tx, sale.buyerId);
    });

    await logAudit({
      userId: req.user!.userId,
      module: 'DirectSale',
      action: 'DELETE',
      entityId: id,
      before: existing,
      summary: `${existing.customer.name} → ${sale.buyer.name} — ${existing.cropType.name}`,
    });
    res.json({ ok: true });
  }),
);
