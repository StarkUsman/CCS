import { Router } from 'express';
import { prisma } from '../db.js';
import { asyncHandler } from '../lib/http.js';
import { round } from '../lib/calc.js';

export const dashboardRouter = Router();

dashboardRouter.get(
  '/summary',
  asyncHandler(async (_req, res) => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      customerCount,
      cropCount,
      purchaseCount,
      todayAgg,
      todaySalesAgg,
      balances,
      buyerBalances,
      accountsAgg,
      recentPurchases,
    ] = await Promise.all([
      prisma.customer.count(),
      prisma.cropType.count(),
      prisma.purchase.count(),
      prisma.purchase.aggregate({
        where: { date: { gte: startOfToday } },
        _count: { _all: true },
        _sum: { weightKg: true, netBill: true },
      }),
      prisma.sale.aggregate({
        where: { date: { gte: startOfToday } },
        _count: { _all: true },
        _sum: { netAmount: true },
      }),
      prisma.customer.findMany({ select: { balance: true } }),
      prisma.buyer.findMany({ select: { balance: true } }),
      prisma.account.aggregate({ _sum: { balance: true } }),
      prisma.purchase.findMany({
        include: { customer: true, cropType: true },
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        take: 8,
      }),
    ]);

    let totalPayable = 0; // we owe customers (positive balances)
    let totalReceivable = 0; // customers owe us (negative balances)
    for (const c of balances) {
      if (c.balance > 0) totalPayable += c.balance;
      else if (c.balance < 0) totalReceivable += -c.balance;
    }

    let buyersOwe = 0; // buyers owe us (positive balances)
    for (const b of buyerBalances) {
      if (b.balance > 0) buyersOwe += b.balance;
    }

    res.json({
      customerCount,
      cropCount,
      purchaseCount,
      today: {
        count: todayAgg._count._all,
        weightKg: round(todayAgg._sum.weightKg ?? 0, 2),
        netBill: round(todayAgg._sum.netBill ?? 0, 2),
      },
      todaySales: {
        count: todaySalesAgg._count._all,
        netAmount: round(todaySalesAgg._sum.netAmount ?? 0, 2),
      },
      totalPayable: round(totalPayable, 2),
      totalReceivable: round(totalReceivable, 2),
      buyersOwe: round(buyersOwe, 2),
      totalInAccounts: round(accountsAgg._sum.balance ?? 0, 2),
      recentPurchases,
    });
  }),
);
