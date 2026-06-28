import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db.js';
import { getSettings } from '../lib/settings.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../lib/http.js';

export const authRouter = Router();

const loginSchema = z.object({ pin: z.string().min(1) });

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { pin } = loginSchema.parse(req.body);
    const settings = await getSettings();
    const ok = await bcrypt.compare(pin, settings.pinHash);
    if (!ok) throw new HttpError(401, 'Incorrect PIN');
    res.json({ token: signToken() });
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
    const settings = await getSettings();
    const ok = await bcrypt.compare(currentPin, settings.pinHash);
    if (!ok) throw new HttpError(401, 'Current PIN is incorrect');
    const pinHash = await bcrypt.hash(newPin, 10);
    await prisma.settings.update({ where: { id: 1 }, data: { pinHash } });
    res.json({ ok: true });
  }),
);
