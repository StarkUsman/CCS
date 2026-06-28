import { prisma } from '../db.js';

// Always-present singleton settings row (id = 1). Created by the seed, but we
// fall back gracefully if it is somehow missing.
export async function getSettings() {
  const s = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!s) throw new Error('Settings not initialized. Run the seed script.');
  return s;
}
