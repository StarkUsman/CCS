import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../lib/http.js';
import { requireAdmin } from '../middleware/auth.js';
import { logAudit } from '../lib/audit.js';
import { getGate } from '../lib/license/gate.js';
import { activateLicense, refreshLicense } from '../lib/license/state.js';

export const licenseRouter = Router();

// Any signed-in user may see the status — the banner needs it, and an operator
// should be able to tell their admin that the license is about to lapse.
licenseRouter.get(
  '/status',
  asyncHandler(async (_req, res) => {
    res.json(getGate());
  }),
);

const activateSchema = z.object({
  key: z.string().trim().min(1, 'Paste the license key you were sent'),
});

licenseRouter.post(
  '/activate',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { key } = activateSchema.parse(req.body);
    const before = getGate();
    const result = await activateLicense(key);

    if (!result.ok) {
      // 400, not 402: the request itself was bad, and a 402 here would be
      // indistinguishable from the read-only block the client handles globally.
      return res.status(400).json({ error: result.reason ?? 'License key was rejected' });
    }

    await logAudit({
      userId: req.user!.userId,
      module: 'License',
      action: 'UPDATE',
      // Never write the key itself to the audit trail.
      before: { status: before.status, licenseId: before.licenseId },
      after: { status: result.snapshot.status, licenseId: result.snapshot.licenseId },
      summary: `${result.snapshot.customer ?? 'License'} — expires ${
        result.snapshot.expiresAt?.slice(0, 10) ?? 'unknown'
      }`,
    });

    res.json(result.snapshot);
  }),
);

// Lets an admin force a re-check without restarting the container.
licenseRouter.post(
  '/refresh',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    res.json(await refreshLicense());
  }),
);
