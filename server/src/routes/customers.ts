import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { round } from '../lib/calc.js';
import { logAudit } from '../lib/audit.js';

export const customersRouter = Router();

const customerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  phone: z.string().trim().optional().or(z.literal('')),
  address: z.string().trim().optional().or(z.literal('')),
});

// GET /customers?search=&page=&pageSize=
customersRouter.get(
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
      prisma.customer.count({ where }),
      prisma.customer.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({ items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) || 1 });
  }),
);

customersRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const customer = await prisma.customer.findUnique({ where: { id } });
    if (!customer) throw new HttpError(404, 'Customer not found');
    res.json(customer);
  }),
);

// GET /customers/:id/ledger — entries oldest→newest with running balance
customersRouter.get(
  '/:id/ledger',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const customer = await prisma.customer.findUnique({ where: { id } });
    if (!customer) throw new HttpError(404, 'Customer not found');

    const entries = await prisma.ledgerEntry.findMany({
      where: { customerId: id },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      include: {
        purchase: { include: { cropType: true } },
        payment: { include: { account: { select: { id: true, name: true } } } },
      },
    });

    let running = 0;
    const rows = entries.map((e) => {
      running = round(running + (e.type === 'CREDIT' ? e.amount : -e.amount), 2);
      return {
        id: e.id,
        date: e.date,
        type: e.type,
        amount: e.amount,
        description: e.description,
        balance: running,
        purchase: e.purchase,
        payment: e.payment,
      };
    });

    res.json({ customer, entries: rows });
  }),
);

customersRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = customerSchema.parse(req.body);
    const customer = await prisma.customer.create({
      data: { name: data.name, phone: data.phone || null, address: data.address || null },
    });
    await logAudit({
      userId: req.user!.userId,
      module: 'Customer',
      action: 'CREATE',
      entityId: customer.id,
      after: customer,
      summary: customer.name,
    });
    res.status(201).json(customer);
  }),
);

customersRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const data = customerSchema.parse(req.body);
    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, 'Customer not found');
    const customer = await prisma.customer.update({
      where: { id },
      data: { name: data.name, phone: data.phone || null, address: data.address || null },
    });
    await logAudit({
      userId: req.user!.userId,
      module: 'Customer',
      action: 'UPDATE',
      entityId: id,
      before: existing,
      after: customer,
      summary: customer.name,
    });
    res.json(customer);
  }),
);

customersRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, 'Customer not found');
    const [purchases, payments] = await Promise.all([
      prisma.purchase.count({ where: { customerId: id } }),
      prisma.payment.count({ where: { customerId: id } }),
    ]);
    if (purchases > 0 || payments > 0) {
      throw new HttpError(
        409,
        'Cannot delete a customer with purchases or payments. Their ledger must be preserved.',
      );
    }
    await prisma.customer.delete({ where: { id } });
    await logAudit({
      userId: req.user!.userId,
      module: 'Customer',
      action: 'DELETE',
      entityId: id,
      before: existing,
      summary: existing.name,
    });
    res.json({ ok: true });
  }),
);
