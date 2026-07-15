import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { MODULES } from '../lib/permissions.js';
import { logAudit } from '../lib/audit.js';

export const usersRouter = Router();

const ROLES = ['ADMIN', 'OPERATOR', 'VIEWER'] as const;

// Public shape — never expose pinHash.
function publicUser(u: {
  id: number;
  username: string;
  name: string | null;
  role: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  const { id, username, name, role, active, createdAt, updatedAt } = u;
  return { id, username, name, role, active, createdAt, updatedAt };
}

// Count of admins who can actually still log in.
function activeAdminCount() {
  return prisma.user.count({ where: { role: 'ADMIN', active: true } });
}

// ---- Editable permission matrix (Operator + Viewer) --------------------------
// NOTE: these static paths must be declared before the "/:id" routes below,
// otherwise "/permissions" is captured as an :id.

usersRouter.get(
  '/permissions',
  asyncHandler(async (_req, res) => {
    const rows = await prisma.rolePermission.findMany({
      where: { role: { in: ['OPERATOR', 'VIEWER'] } },
    });
    res.json(rows);
  }),
);

const permsSchema = z.object({
  permissions: z
    .array(
      z.object({
        role: z.enum(['OPERATOR', 'VIEWER']),
        module: z.enum(MODULES),
        canView: z.boolean(),
        canCreate: z.boolean(),
        canUpdate: z.boolean(),
        canDelete: z.boolean(),
      }),
    )
    .min(1),
});

usersRouter.put(
  '/permissions',
  asyncHandler(async (req, res) => {
    const { permissions } = permsSchema.parse(req.body);
    const before = await prisma.rolePermission.findMany({
      where: { role: { in: ['OPERATOR', 'VIEWER'] } },
    });
    await prisma.$transaction(
      permissions.map((p) =>
        prisma.rolePermission.upsert({
          where: { role_module: { role: p.role, module: p.module } },
          update: {
            canView: p.canView,
            canCreate: p.canCreate,
            canUpdate: p.canUpdate,
            canDelete: p.canDelete,
          },
          create: p,
        }),
      ),
    );
    const rows = await prisma.rolePermission.findMany({
      where: { role: { in: ['OPERATOR', 'VIEWER'] } },
    });
    await logAudit({
      userId: req.user!.userId,
      module: 'Permissions',
      action: 'UPDATE',
      before,
      after: rows,
      summary: 'Role permissions updated',
    });
    res.json(rows);
  }),
);

// ---- Users CRUD --------------------------------------------------------------

usersRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({ orderBy: [{ role: 'asc' }, { username: 'asc' }] });
    res.json(users.map(publicUser));
  }),
);

const createSchema = z.object({
  username: z.string().trim().min(1, 'Username is required').toLowerCase(),
  name: z.string().trim().optional().or(z.literal('')),
  pin: z.string().min(4, 'PIN must be at least 4 characters'),
  role: z.enum(ROLES),
});

usersRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = createSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { username: data.username } });
    if (existing) throw new HttpError(409, 'Username already taken');
    const pinHash = await bcrypt.hash(data.pin, 10);
    const user = await prisma.user.create({
      data: { username: data.username, name: data.name || null, pinHash, role: data.role },
    });
    await logAudit({
      userId: req.user!.userId,
      module: 'User',
      action: 'CREATE',
      entityId: user.id,
      after: user,
      summary: user.name || user.username,
    });
    res.status(201).json(publicUser(user));
  }),
);

const updateSchema = z.object({
  name: z.string().trim().optional().or(z.literal('')),
  role: z.enum(ROLES).optional(),
  active: z.boolean().optional(),
  newPin: z.string().min(4, 'PIN must be at least 4 characters').optional(),
});

usersRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const data = updateSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new HttpError(404, 'User not found');

    // Guard the last active admin against demotion/deactivation.
    const demoting = data.role !== undefined && data.role !== 'ADMIN' && user.role === 'ADMIN';
    const deactivating = data.active === false && user.active && user.role === 'ADMIN';
    if (demoting || deactivating) {
      if ((await activeAdminCount()) <= 1) {
        throw new HttpError(409, 'At least one active admin is required');
      }
    }

    const patch: Record<string, unknown> = {};
    if (data.name !== undefined) patch.name = data.name || null;
    if (data.role !== undefined) patch.role = data.role;
    if (data.active !== undefined) patch.active = data.active;
    if (data.newPin) patch.pinHash = await bcrypt.hash(data.newPin, 10);

    const updated = await prisma.user.update({ where: { id }, data: patch });
    await logAudit({
      userId: req.user!.userId,
      module: 'User',
      action: 'UPDATE',
      entityId: id,
      before: user,
      after: updated,
      summary: updated.name || updated.username,
    });
    res.json(publicUser(updated));
  }),
);

usersRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (id === req.user!.userId) throw new HttpError(409, 'You cannot delete your own account');
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new HttpError(404, 'User not found');
    if (user.role === 'ADMIN' && (await activeAdminCount()) <= 1) {
      throw new HttpError(409, 'At least one active admin is required');
    }
    await prisma.user.delete({ where: { id } });
    await logAudit({
      userId: req.user!.userId,
      module: 'User',
      action: 'DELETE',
      entityId: id,
      before: user,
      summary: user.name || user.username,
    });
    res.json({ ok: true });
  }),
);
