import { Router } from 'express';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { round } from '../lib/calc.js';

export const inventoryRouter = Router();

// GET /inventory — every crop with its current stock (derived from purchases).
// stock = Σ(purchases). Sales (later) will subtract here.
inventoryRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const [crops, grouped] = await Promise.all([
      prisma.cropType.findMany({ orderBy: { name: 'asc' } }),
      prisma.purchase.groupBy({
        by: ['cropTypeId'],
        _sum: { weightKg: true, rawWeightKg: true, weightMonds: true },
        _count: { _all: true },
      }),
    ]);

    const byCrop = new Map(grouped.map((g) => [g.cropTypeId, g]));

    const items = crops.map((crop) => {
      const g = byCrop.get(crop.id);
      return {
        crop,
        netKg: round(g?._sum.weightKg ?? 0, 2),
        rawKg: round(g?._sum.rawWeightKg ?? 0, 2),
        monds: round(g?._sum.weightMonds ?? 0, 4),
        purchaseCount: g?._count._all ?? 0,
      };
    });

    res.json(items);
  }),
);

// GET /inventory/:cropId — crop header + full movement history (oldest→newest)
// with running stock, mirroring the customer ledger.
inventoryRouter.get(
  '/:cropId',
  asyncHandler(async (req, res) => {
    const cropId = Number(req.params.cropId);
    const crop = await prisma.cropType.findUnique({ where: { id: cropId } });
    if (!crop) throw new HttpError(404, 'Crop not found');

    const purchases = await prisma.purchase.findMany({
      where: { cropTypeId: cropId },
      include: { customer: { select: { name: true } } },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
    });

    let runningNetKg = 0;
    let runningRawKg = 0;
    const entries = purchases.map((p) => {
      // Purchases add to stock; future SALE rows will subtract.
      runningNetKg = round(runningNetKg + p.weightKg, 2);
      runningRawKg = round(runningRawKg + p.rawWeightKg, 2);
      return {
        id: p.id,
        date: p.date,
        type: 'PURCHASE' as const,
        purchaseId: p.id,
        party: p.customer.name,
        netKg: p.weightKg,
        rawKg: p.rawWeightKg,
        monds: p.weightMonds,
        runningNetKg,
        runningRawKg,
      };
    });

    res.json({
      crop,
      netKg: runningNetKg,
      rawKg: runningRawKg,
      monds: round(
        purchases.reduce((s, p) => s + p.weightMonds, 0),
        4,
      ),
      entries,
    });
  }),
);
