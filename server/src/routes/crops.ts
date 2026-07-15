import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { logAudit } from '../lib/audit.js';

export const cropsRouter = Router();

const cropSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  price: z.coerce.number().min(0).default(0),
});

cropsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const crops = await prisma.cropType.findMany({ orderBy: { name: 'asc' } });
    res.json(crops);
  }),
);

cropsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = cropSchema.parse(req.body);
    const existing = await prisma.cropType.findUnique({ where: { name: data.name } });
    if (existing) throw new HttpError(409, 'A crop with this name already exists');
    const crop = await prisma.cropType.create({ data });
    await logAudit({
      userId: req.user!.userId,
      module: 'CropType',
      action: 'CREATE',
      entityId: crop.id,
      after: crop,
      summary: crop.name,
    });
    res.status(201).json(crop);
  }),
);

cropsRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const data = cropSchema.parse(req.body);
    const existing = await prisma.cropType.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, 'Crop type not found');
    const clash = await prisma.cropType.findFirst({
      where: { name: data.name, NOT: { id } },
    });
    if (clash) throw new HttpError(409, 'A crop with this name already exists');
    const crop = await prisma.cropType.update({ where: { id }, data });
    await logAudit({
      userId: req.user!.userId,
      module: 'CropType',
      action: 'UPDATE',
      entityId: id,
      before: existing,
      after: crop,
      summary: crop.name,
    });
    res.json(crop);
  }),
);

cropsRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.cropType.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, 'Crop type not found');
    const used = await prisma.purchase.count({ where: { cropTypeId: id } });
    if (used > 0) {
      throw new HttpError(
        409,
        `Cannot delete: ${used} purchase(s) use this crop. Reassign or delete them first.`,
      );
    }
    await prisma.cropType.delete({ where: { id } });
    await logAudit({
      userId: req.user!.userId,
      module: 'CropType',
      action: 'DELETE',
      entityId: id,
      before: existing,
      summary: existing.name,
    });
    res.json({ ok: true });
  }),
);
