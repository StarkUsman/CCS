import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler } from '../lib/http.js';
import { round } from '../lib/calc.js';

export const reportsRouter = Router();

// Shared query parsing for date-ranged reports. The client computes preset
// ranges (today/week/month/year) and custom ranges, then sends ISO from/to.
const rangeSchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

function dateWhere(from?: Date, to?: Date): { date?: Prisma.DateTimeFilter } {
  if (!from && !to) return {};
  return { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } };
}

function search(req: { query: Record<string, unknown> }): string {
  return ((req.query.search as string) ?? '').trim();
}

function num(req: { query: Record<string, unknown> }, key: string): number | undefined {
  const v = req.query[key];
  return v ? Number(v) : undefined;
}

// GET /reports/sales?from&to&buyerId&cropTypeId&search
reportsRouter.get(
  '/sales',
  asyncHandler(async (req, res) => {
    const { from, to } = rangeSchema.parse(req.query);
    const buyerId = num(req, 'buyerId');
    const cropTypeId = num(req, 'cropTypeId');
    const s = search(req);

    const where: Prisma.SaleWhereInput = {
      ...dateWhere(from, to),
      ...(buyerId ? { buyerId } : {}),
      ...(cropTypeId ? { cropTypeId } : {}),
      ...(s
        ? {
            OR: [
              { buyer: { name: { contains: s } } },
              { buyer: { phone: { contains: s } } },
              { vehicleNumber: { contains: s } },
              { driverName: { contains: s } },
            ],
          }
        : {}),
    };

    const [items, agg] = await Promise.all([
      prisma.sale.findMany({
        where,
        include: { buyer: true, cropType: true },
        orderBy: [{ date: 'asc' }, { id: 'asc' }],
      }),
      prisma.sale.aggregate({
        where,
        _count: { _all: true },
        _sum: { netWeightKg: true, netWeightMonds: true, netAmount: true },
      }),
    ]);

    res.json({
      items,
      totals: {
        count: agg._count._all,
        netWeightKg: round(agg._sum.netWeightKg ?? 0, 2),
        netWeightMonds: round(agg._sum.netWeightMonds ?? 0, 4),
        netAmount: round(agg._sum.netAmount ?? 0, 2),
      },
    });
  }),
);

// GET /reports/purchases?from&to&customerId&cropTypeId&search
reportsRouter.get(
  '/purchases',
  asyncHandler(async (req, res) => {
    const { from, to } = rangeSchema.parse(req.query);
    const customerId = num(req, 'customerId');
    const cropTypeId = num(req, 'cropTypeId');
    const s = search(req);

    const where: Prisma.PurchaseWhereInput = {
      ...dateWhere(from, to),
      ...(customerId ? { customerId } : {}),
      ...(cropTypeId ? { cropTypeId } : {}),
      ...(s
        ? {
            OR: [
              { customer: { name: { contains: s } } },
              { customer: { phone: { contains: s } } },
              { vehicleNumber: { contains: s } },
            ],
          }
        : {}),
    };

    const [items, agg] = await Promise.all([
      prisma.purchase.findMany({
        where,
        include: { customer: true, cropType: true },
        orderBy: [{ date: 'asc' }, { id: 'asc' }],
      }),
      prisma.purchase.aggregate({
        where,
        _count: { _all: true },
        _sum: { weightKg: true, weightMonds: true, transportCost: true, netBill: true },
      }),
    ]);

    res.json({
      items,
      totals: {
        count: agg._count._all,
        weightKg: round(agg._sum.weightKg ?? 0, 2),
        weightMonds: round(agg._sum.weightMonds ?? 0, 4),
        transportCost: round(agg._sum.transportCost ?? 0, 2),
        netBill: round(agg._sum.netBill ?? 0, 2),
      },
    });
  }),
);

// GET /reports/crops?from&to — crop-wise purchased vs sold.
reportsRouter.get(
  '/crops',
  asyncHandler(async (req, res) => {
    const { from, to } = rangeSchema.parse(req.query);
    const range = dateWhere(from, to);

    const [crops, purchased, sold] = await Promise.all([
      prisma.cropType.findMany({ orderBy: { name: 'asc' } }),
      prisma.purchase.groupBy({
        by: ['cropTypeId'],
        where: range,
        _count: { _all: true },
        _sum: { weightKg: true, weightMonds: true, netBill: true },
      }),
      prisma.sale.groupBy({
        by: ['cropTypeId'],
        where: range,
        _count: { _all: true },
        _sum: { netWeightKg: true, netWeightMonds: true, netAmount: true },
      }),
    ]);

    const byPurchase = new Map(purchased.map((g) => [g.cropTypeId, g]));
    const bySale = new Map(sold.map((g) => [g.cropTypeId, g]));

    const items = crops
      .map((crop) => {
        const p = byPurchase.get(crop.id);
        const s = bySale.get(crop.id);
        return {
          crop,
          purchased: {
            count: p?._count._all ?? 0,
            kg: round(p?._sum.weightKg ?? 0, 2),
            monds: round(p?._sum.weightMonds ?? 0, 4),
            amount: round(p?._sum.netBill ?? 0, 2),
          },
          sold: {
            count: s?._count._all ?? 0,
            kg: round(s?._sum.netWeightKg ?? 0, 2),
            monds: round(s?._sum.netWeightMonds ?? 0, 4),
            amount: round(s?._sum.netAmount ?? 0, 2),
          },
        };
      })
      .filter((r) => r.purchased.count > 0 || r.sold.count > 0);

    const totals = items.reduce(
      (acc, r) => {
        acc.purchasedKg += r.purchased.kg;
        acc.purchasedAmount += r.purchased.amount;
        acc.soldKg += r.sold.kg;
        acc.soldAmount += r.sold.amount;
        return acc;
      },
      { purchasedKg: 0, purchasedAmount: 0, soldKg: 0, soldAmount: 0 },
    );

    res.json({
      items,
      totals: {
        purchasedKg: round(totals.purchasedKg, 2),
        purchasedAmount: round(totals.purchasedAmount, 2),
        soldKg: round(totals.soldKg, 2),
        soldAmount: round(totals.soldAmount, 2),
      },
    });
  }),
);

// GET /reports/profit?from&to&cropTypeId — period margin per crop.
// NOTE: this compares revenue from sales in the period against the cost of
// purchases in the period (cash-basis margin), not matched-lot COGS — the only
// honest computation without per-lot inventory tracking.
reportsRouter.get(
  '/profit',
  asyncHandler(async (req, res) => {
    const { from, to } = rangeSchema.parse(req.query);
    const cropTypeId = num(req, 'cropTypeId');
    const range = { ...dateWhere(from, to), ...(cropTypeId ? { cropTypeId } : {}) };

    const [crops, purchased, sold] = await Promise.all([
      prisma.cropType.findMany({
        where: cropTypeId ? { id: cropTypeId } : {},
        orderBy: { name: 'asc' },
      }),
      prisma.purchase.groupBy({
        by: ['cropTypeId'],
        where: range,
        _sum: { weightMonds: true, netBill: true },
      }),
      prisma.sale.groupBy({
        by: ['cropTypeId'],
        where: range,
        _sum: { netWeightMonds: true, netAmount: true },
      }),
    ]);

    const byPurchase = new Map(purchased.map((g) => [g.cropTypeId, g]));
    const bySale = new Map(sold.map((g) => [g.cropTypeId, g]));

    const items = crops
      .map((crop) => {
        const p = byPurchase.get(crop.id);
        const s = bySale.get(crop.id);
        const purchasedMonds = round(p?._sum.weightMonds ?? 0, 4);
        const soldMonds = round(s?._sum.netWeightMonds ?? 0, 4);
        const cost = round(p?._sum.netBill ?? 0, 2);
        const revenue = round(s?._sum.netAmount ?? 0, 2);
        const margin = round(revenue - cost, 2);
        return {
          crop,
          purchasedMonds,
          cost,
          soldMonds,
          revenue,
          avgBuy: purchasedMonds > 0 ? round(cost / purchasedMonds, 2) : null,
          avgSell: soldMonds > 0 ? round(revenue / soldMonds, 2) : null,
          margin,
          marginPct: cost > 0 ? round((margin / cost) * 100, 2) : null,
        };
      })
      .filter((r) => r.cost !== 0 || r.revenue !== 0);

    const totals = items.reduce(
      (acc, r) => {
        acc.cost += r.cost;
        acc.revenue += r.revenue;
        acc.margin += r.margin;
        return acc;
      },
      { cost: 0, revenue: 0, margin: 0 },
    );

    res.json({
      items,
      totals: {
        cost: round(totals.cost, 2),
        revenue: round(totals.revenue, 2),
        margin: round(totals.margin, 2),
      },
    });
  }),
);

// GET /reports/balances?search — outstanding customer payables + buyer receivables.
reportsRouter.get(
  '/balances',
  asyncHandler(async (req, res) => {
    const s = search(req);
    const nameFilter = s
      ? { OR: [{ name: { contains: s } }, { phone: { contains: s } }] }
      : {};

    const [customers, buyers] = await Promise.all([
      prisma.customer.findMany({
        where: nameFilter,
        select: { id: true, name: true, phone: true, balance: true },
        orderBy: { name: 'asc' },
      }),
      prisma.buyer.findMany({
        where: nameFilter,
        select: { id: true, name: true, phone: true, balance: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    let payableToCustomers = 0; // we owe customers (+ balance)
    let receivableFromCustomers = 0; // customers owe us (- balance)
    for (const c of customers) {
      if (c.balance > 0) payableToCustomers += c.balance;
      else if (c.balance < 0) receivableFromCustomers += -c.balance;
    }

    let buyersOwe = 0; // buyers owe us (+ balance)
    let buyerAdvances = 0; // we owe buyers (- balance)
    for (const b of buyers) {
      if (b.balance > 0) buyersOwe += b.balance;
      else if (b.balance < 0) buyerAdvances += -b.balance;
    }

    res.json({
      customers,
      buyers,
      totals: {
        payableToCustomers: round(payableToCustomers, 2),
        receivableFromCustomers: round(receivableFromCustomers, 2),
        buyersOwe: round(buyersOwe, 2),
        buyerAdvances: round(buyerAdvances, 2),
      },
    });
  }),
);

// GET /reports/cashflow?from&to&accountId&search&includeManual — money in vs out.
reportsRouter.get(
  '/cashflow',
  asyncHandler(async (req, res) => {
    const { from, to } = rangeSchema.parse(req.query);
    const accountId = num(req, 'accountId');
    const s = search(req);
    const includeManual = req.query.includeManual !== '0';
    const range = dateWhere(from, to);
    const account = accountId ? { accountId } : {};

    const [buyerPayments, payments, manual] = await Promise.all([
      prisma.buyerPayment.findMany({
        where: {
          ...range,
          ...account,
          ...(s
            ? {
                OR: [
                  { buyer: { name: { contains: s } } },
                  { receivedFrom: { contains: s } },
                  { description: { contains: s } },
                ],
              }
            : {}),
        },
        include: { buyer: { select: { name: true } }, account: { select: { name: true } } },
      }),
      prisma.payment.findMany({
        where: {
          ...range,
          ...account,
          ...(s
            ? {
                OR: [
                  { customer: { name: { contains: s } } },
                  { recipientName: { contains: s } },
                  { description: { contains: s } },
                ],
              }
            : {}),
        },
        include: { customer: { select: { name: true } }, account: { select: { name: true } } },
      }),
      includeManual
        ? prisma.accountEntry.findMany({
            where: {
              ...range,
              ...account,
              paymentId: null,
              buyerPaymentId: null,
              // Transfers move money between the shop's own accounts — no cash
              // enters or leaves the business, and counting both legs would
              // inflate totalIn and totalOut alike.
              transferId: null,
              ...(s ? { description: { contains: s } } : {}),
            },
            include: { account: { select: { name: true } } },
          })
        : Promise.resolve([]),
    ]);

    type Item = {
      id: string;
      date: Date;
      direction: 'IN' | 'OUT';
      party: string;
      accountName: string | null;
      description: string | null;
      amount: number;
    };

    const items: Item[] = [
      ...buyerPayments.map((p) => ({
        id: `in-${p.id}`,
        date: p.date,
        direction: 'IN' as const,
        party: p.buyer.name,
        accountName: p.account?.name ?? null,
        description: p.description ?? p.receivedFrom ?? null,
        amount: p.amount,
      })),
      ...payments.map((p) => ({
        id: `out-${p.id}`,
        date: p.date,
        direction: 'OUT' as const,
        party: p.customer.name,
        accountName: p.account?.name ?? null,
        description: p.description ?? p.recipientName ?? null,
        amount: p.amount,
      })),
      ...manual.map((e) => ({
        id: `m-${e.id}`,
        date: e.date,
        direction: (e.type === 'DEPOSIT' ? 'IN' : 'OUT') as 'IN' | 'OUT',
        party: '—',
        accountName: e.account?.name ?? null,
        description: e.description ?? null,
        amount: e.amount,
      })),
    ].sort((a, b) => a.date.getTime() - b.date.getTime());

    let totalIn = 0;
    let totalOut = 0;
    for (const it of items) {
      if (it.direction === 'IN') totalIn += it.amount;
      else totalOut += it.amount;
    }

    res.json({
      items,
      totals: {
        totalIn: round(totalIn, 2),
        totalOut: round(totalOut, 2),
        net: round(totalIn - totalOut, 2),
      },
    });
  }),
);

// GET /reports/inventory?from&to&cropTypeId — stock movement over a period.
reportsRouter.get(
  '/inventory',
  asyncHandler(async (req, res) => {
    const { from, to } = rangeSchema.parse(req.query);
    const cropTypeId = num(req, 'cropTypeId');
    const cropFilter = cropTypeId ? { cropTypeId } : {};
    const range = dateWhere(from, to);
    const beforeFrom = from ? { date: { lt: from } } : null;
    // Direct sales never enter stock, so they are excluded from every one of the
    // four aggregates below — filtering only some of them would permanently skew
    // the opening balance.
    const stockOnly = { isDirect: false };

    const [crops, openPurch, openSale, inPurch, outSale] = await Promise.all([
      prisma.cropType.findMany({
        where: cropTypeId ? { id: cropTypeId } : {},
        orderBy: { name: 'asc' },
      }),
      beforeFrom
        ? prisma.purchase.groupBy({
            by: ['cropTypeId'],
            where: { ...beforeFrom, ...cropFilter, ...stockOnly },
            _sum: { weightKg: true, weightMonds: true },
          })
        : Promise.resolve([]),
      beforeFrom
        ? prisma.sale.groupBy({
            by: ['cropTypeId'],
            where: { ...beforeFrom, ...cropFilter, ...stockOnly },
            _sum: { netWeightKg: true, netWeightMonds: true },
          })
        : Promise.resolve([]),
      prisma.purchase.groupBy({
        by: ['cropTypeId'],
        where: { ...range, ...cropFilter, ...stockOnly },
        _sum: { weightKg: true, weightMonds: true },
      }),
      prisma.sale.groupBy({
        by: ['cropTypeId'],
        where: { ...range, ...cropFilter, ...stockOnly },
        _sum: { netWeightKg: true, netWeightMonds: true },
      }),
    ]);

    const openP = new Map(openPurch.map((g) => [g.cropTypeId, g]));
    const openS = new Map(openSale.map((g) => [g.cropTypeId, g]));
    const inP = new Map(inPurch.map((g) => [g.cropTypeId, g]));
    const outS = new Map(outSale.map((g) => [g.cropTypeId, g]));

    const items = crops
      .map((crop) => {
        const openingKg = round(
          (openP.get(crop.id)?._sum.weightKg ?? 0) - (openS.get(crop.id)?._sum.netWeightKg ?? 0),
          2,
        );
        const openingMonds = round(
          (openP.get(crop.id)?._sum.weightMonds ?? 0) - (openS.get(crop.id)?._sum.netWeightMonds ?? 0),
          4,
        );
        const inKg = round(inP.get(crop.id)?._sum.weightKg ?? 0, 2);
        const inMonds = round(inP.get(crop.id)?._sum.weightMonds ?? 0, 4);
        const outKg = round(outS.get(crop.id)?._sum.netWeightKg ?? 0, 2);
        const outMonds = round(outS.get(crop.id)?._sum.netWeightMonds ?? 0, 4);
        return {
          crop,
          openingKg,
          openingMonds,
          inKg,
          inMonds,
          outKg,
          outMonds,
          closingKg: round(openingKg + inKg - outKg, 2),
          closingMonds: round(openingMonds + inMonds - outMonds, 4),
        };
      })
      .filter((r) => r.openingKg !== 0 || r.inKg !== 0 || r.outKg !== 0);

    const totals = items.reduce(
      (acc, r) => {
        acc.openingKg += r.openingKg;
        acc.inKg += r.inKg;
        acc.outKg += r.outKg;
        acc.closingKg += r.closingKg;
        return acc;
      },
      { openingKg: 0, inKg: 0, outKg: 0, closingKg: 0 },
    );

    res.json({
      items,
      totals: {
        openingKg: round(totals.openingKg, 2),
        inKg: round(totals.inKg, 2),
        outKg: round(totals.outKg, 2),
        closingKg: round(totals.closingKg, 2),
      },
    });
  }),
);
