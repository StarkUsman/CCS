import { Router } from 'express';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { round } from '../lib/calc.js';

export const inventoryRouter = Router();

// GET /inventory — every crop with its current stock.
// stock = Σ(purchases) − Σ(sales). Raw stock ↔ gross weight; net stock ↔ net weight.
inventoryRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const [crops, purchased, sold] = await Promise.all([
      prisma.cropType.findMany({ orderBy: { name: 'asc' } }),
      prisma.purchase.groupBy({
        by: ['cropTypeId'],
        where: { isDirect: false },
        _sum: { weightKg: true, rawWeightKg: true, weightMonds: true },
        _count: { _all: true },
      }),
      prisma.sale.groupBy({
        by: ['cropTypeId'],
        where: { isDirect: false },
        _sum: { netWeightKg: true, weightKg: true, netWeightMonds: true },
        _count: { _all: true },
      }),
    ]);

    const byPurchase = new Map(purchased.map((g) => [g.cropTypeId, g]));
    const bySale = new Map(sold.map((g) => [g.cropTypeId, g]));

    const items = crops.map((crop) => {
      const p = byPurchase.get(crop.id);
      const s = bySale.get(crop.id);
      return {
        crop,
        netKg: round((p?._sum.weightKg ?? 0) - (s?._sum.netWeightKg ?? 0), 2),
        rawKg: round((p?._sum.rawWeightKg ?? 0) - (s?._sum.weightKg ?? 0), 2),
        monds: round((p?._sum.weightMonds ?? 0) - (s?._sum.netWeightMonds ?? 0), 4),
        purchaseCount: p?._count._all ?? 0,
        saleCount: s?._count._all ?? 0,
      };
    });

    res.json(items);
  }),
);

// GET /inventory/:cropId — crop header + full movement history (oldest→newest)
// with running stock. Purchases add stock; sales subtract it.
inventoryRouter.get(
  '/:cropId',
  asyncHandler(async (req, res) => {
    const cropId = Number(req.params.cropId);
    const crop = await prisma.cropType.findUnique({ where: { id: cropId } });
    if (!crop) throw new HttpError(404, 'Crop not found');

    const [purchases, sales] = await Promise.all([
      prisma.purchase.findMany({
        where: { cropTypeId: cropId, isDirect: false },
        include: { customer: { select: { name: true } } },
        orderBy: [{ date: 'asc' }, { id: 'asc' }],
      }),
      prisma.sale.findMany({
        where: { cropTypeId: cropId, isDirect: false },
        include: { buyer: { select: { name: true } } },
        orderBy: [{ date: 'asc' }, { id: 'asc' }],
      }),
    ]);

    // Unified, signed movement list. Purchases: net/raw = saafi/raw weight.
    // Sales: net/raw = net/gross weight (the amounts leaving each stock figure).
    type Movement = {
      id: string;
      sortDate: number;
      sortId: number;
      date: Date;
      type: 'PURCHASE' | 'SALE';
      purchaseId: number | null;
      saleId: number | null;
      party: string;
      netKg: number;
      rawKg: number;
      monds: number;
    };

    const movements: Movement[] = [
      ...purchases.map((p) => ({
        id: `p${p.id}`,
        sortDate: p.date.getTime(),
        sortId: p.id,
        date: p.date,
        type: 'PURCHASE' as const,
        purchaseId: p.id,
        saleId: null,
        party: p.customer.name,
        netKg: p.weightKg,
        rawKg: p.rawWeightKg,
        monds: p.weightMonds,
      })),
      ...sales.map((s) => ({
        id: `s${s.id}`,
        sortDate: s.date.getTime(),
        sortId: s.id,
        date: s.date,
        type: 'SALE' as const,
        purchaseId: null,
        saleId: s.id,
        party: s.buyer.name,
        netKg: s.netWeightKg,
        rawKg: s.weightKg,
        monds: s.netWeightMonds,
      })),
    ].sort((a, b) => a.sortDate - b.sortDate || a.sortId - b.sortId);

    let runningNetKg = 0;
    let runningRawKg = 0;
    const entries = movements.map((m) => {
      const sign = m.type === 'PURCHASE' ? 1 : -1;
      runningNetKg = round(runningNetKg + sign * m.netKg, 2);
      runningRawKg = round(runningRawKg + sign * m.rawKg, 2);
      return {
        id: m.id,
        date: m.date,
        type: m.type,
        purchaseId: m.purchaseId,
        saleId: m.saleId,
        party: m.party,
        netKg: m.netKg,
        rawKg: m.rawKg,
        monds: m.monds,
        runningNetKg,
        runningRawKg,
      };
    });

    res.json({
      crop,
      netKg: runningNetKg,
      rawKg: runningRawKg,
      monds: round(
        purchases.reduce((sum, p) => sum + p.weightMonds, 0) -
          sales.reduce((sum, s) => sum + s.netWeightMonds, 0),
        4,
      ),
      entries,
    });
  }),
);
