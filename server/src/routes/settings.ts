import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler } from '../lib/http.js';
import { getSettings } from '../lib/settings.js';
import { requireAdmin } from '../middleware/auth.js';
import { logAudit } from '../lib/audit.js';

export const settingsRouter = Router();

// Never expose the PIN hash to the client.
function publicSettings(s: Awaited<ReturnType<typeof getSettings>>) {
  const { pinHash, ...rest } = s;
  return rest;
}

settingsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const s = await getSettings();
    res.json(publicSettings(s));
  }),
);

const updateSchema = z.object({
  maundKg: z.coerce.number().positive(),
  kaatKgPerBag: z.coerce.number().min(0),
  vibrationKgPer100Monds: z.coerce.number().min(0),
  currency: z.string().trim().min(1),
  shopName: z.string().trim().min(1),
  shopAddress: z.string().trim().optional().or(z.literal('')),
  shopPhone: z.string().trim().optional().or(z.literal('')),
  defaultLanguage: z.enum(['en', 'ur']),
});

settingsRouter.put(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = updateSchema.parse(req.body);
    const existing = await getSettings();
    const s = await prisma.settings.update({
      where: { id: 1 },
      data: {
        maundKg: data.maundKg,
        kaatKgPerBag: data.kaatKgPerBag,
        vibrationKgPer100Monds: data.vibrationKgPer100Monds,
        currency: data.currency,
        shopName: data.shopName,
        shopAddress: data.shopAddress || null,
        shopPhone: data.shopPhone || null,
        defaultLanguage: data.defaultLanguage,
      },
    });
    await logAudit({
      userId: req.user!.userId,
      module: 'Settings',
      action: 'UPDATE',
      entityId: s.id,
      before: existing,
      after: s,
      summary: s.shopName,
    });
    res.json(publicSettings(s));
  }),
);
