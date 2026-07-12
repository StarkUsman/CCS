import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';

import { requireAuth } from './middleware/auth.js';
import { HttpError } from './lib/http.js';
import { authRouter } from './routes/auth.js';
import { cropsRouter } from './routes/crops.js';
import { customersRouter } from './routes/customers.js';
import { purchasesRouter } from './routes/purchases.js';
import { paymentsRouter, UPLOADS_DIR } from './routes/payments.js';
import { accountsRouter } from './routes/accounts.js';
import { buyersRouter } from './routes/buyers.js';
import { buyerPaymentsRouter } from './routes/buyerPayments.js';
import { salesRouter } from './routes/sales.js';
import { inventoryRouter } from './routes/inventory.js';
import { settingsRouter } from './routes/settings.js';
import { dashboardRouter } from './routes/dashboard.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Auth (public)
app.use('/api/auth', authRouter);

// Uploaded payment photos (served behind auth so they aren't public)
app.use('/uploads', requireAuth, express.static(UPLOADS_DIR));

// Protected API
app.use('/api/crops', requireAuth, cropsRouter);
app.use('/api/customers', requireAuth, customersRouter);
app.use('/api/purchases', requireAuth, purchasesRouter);
app.use('/api', requireAuth, paymentsRouter); // /api/customers/:id/payments, /api/payments/:id
app.use('/api', requireAuth, accountsRouter); // /api/accounts, /api/accounts/:id/..., /api/account-entries/:id
app.use('/api/buyers', requireAuth, buyersRouter);
app.use('/api', requireAuth, buyerPaymentsRouter); // /api/buyers/:id/payments, /api/buyer-payments/:id
app.use('/api/sales', requireAuth, salesRouter);
app.use('/api/inventory', requireAuth, inventoryRouter);
app.use('/api/settings', requireAuth, settingsRouter);
app.use('/api/dashboard', requireAuth, dashboardRouter);

// Serve the built client in production (single-process deployment)
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api|\/uploads).*/, (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Centralized error handler
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err instanceof multer.MulterError || (err as Error)?.message === 'Only image files are allowed') {
    return res.status(400).json({ error: (err as Error).message });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Record not found' });
    if (err.code === 'P2002') return res.status(409).json({ error: 'Duplicate value' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Commission Shop server running on http://localhost:${PORT}`);
});
