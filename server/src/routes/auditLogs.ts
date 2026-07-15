import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import { asyncHandler } from '../lib/http.js';

export const auditLogsRouter = Router();

// GET /audit-logs?search=&module=&action=&page=&pageSize=
auditLogsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const search = (req.query.search as string)?.trim() ?? '';
    const module = (req.query.module as string)?.trim() || undefined;
    const action = (req.query.action as string)?.trim() || undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20));

    const where: Prisma.AuditLogWhereInput = {
      ...(module ? { module } : {}),
      ...(action ? { action } : {}),
      ...(search
        ? {
            OR: [
              { username: { contains: search } },
              { module: { contains: search } },
              { summary: { contains: search } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({
      items: items.map((row) => ({
        ...row,
        before: row.before ? JSON.parse(row.before) : null,
        after: row.after ? JSON.parse(row.after) : null,
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize) || 1,
    });
  }),
);
