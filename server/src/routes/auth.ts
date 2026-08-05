import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { resolvePermissions } from '../lib/permissions.js';
import { refreshLicense } from '../lib/license/state.js';

export const authRouter = Router();

const loginSchema = z.object({
  username: z.string().trim().min(1),
  pin: z.string().min(1),
});

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { username, pin } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { username } });
    // Generic error for bad username OR pin (don't reveal which).
    if (!user || !user.active) throw new HttpError(401, 'Incorrect username or PIN');
    const ok = await bcrypt.compare(pin, user.pinHash);
    if (!ok) throw new HttpError(401, 'Incorrect username or PIN');
    // Re-check the trusted clock at every sign-in. This never blocks the login
    // itself — an expired customer must still be able to get in and paste a key.
    await refreshLicense().catch((err) => console.error('[license] refresh on login failed:', err));
    res.json({ token: signToken({ userId: user.id, role: user.role }) });
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });
    if (!user || !user.active) throw new HttpError(401, 'Session user not found');
    const permissions = await resolvePermissions(user.role);
    res.json({
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      permissions,
    });
  }),
);

const changePinSchema = z.object({
  currentPin: z.string().min(1),
  newPin: z.string().min(4, 'New PIN must be at least 4 characters'),
});

authRouter.post(
  '/change-pin',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { currentPin, newPin } = changePinSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });
    if (!user) throw new HttpError(401, 'Session user not found');
    const ok = await bcrypt.compare(currentPin, user.pinHash);
    if (!ok) throw new HttpError(401, 'Current PIN is incorrect');
    const pinHash = await bcrypt.hash(newPin, 10);
    await prisma.user.update({ where: { id: user.id }, data: { pinHash } });
    res.json({ ok: true });
  }),
);
