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

import { requireAuth, requireAdmin, perm } from './middleware/auth.js';
import { enforceLicense } from './middleware/license.js';
import { HttpError } from './lib/http.js';
import { LicenseReadOnlyError } from './db.js';
import { ensureLicenseState, refreshLicense, startLicenseHeartbeat } from './lib/license/state.js';
import { authRouter } from './routes/auth.js';
import { usersRouter } from './routes/users.js';
import { cropsRouter } from './routes/crops.js';
import { customersRouter } from './routes/customers.js';
import { purchasesRouter } from './routes/purchases.js';
import { paymentsRouter, UPLOADS_DIR } from './routes/payments.js';
import { accountsRouter } from './routes/accounts.js';
import { buyersRouter } from './routes/buyers.js';
import { buyerPaymentsRouter } from './routes/buyerPayments.js';
import { salesRouter } from './routes/sales.js';
import { directSalesRouter } from './routes/directSales.js';
import { inventoryRouter } from './routes/inventory.js';
import { settingsRouter } from './routes/settings.js';
import { dashboardRouter } from './routes/dashboard.js';
import { auditLogsRouter } from './routes/auditLogs.js';
import { reportsRouter } from './routes/reports.js';
import { licenseRouter } from './routes/license.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());

// Refuses writes when the license is inactive. Reads always pass, so an expired
// customer keeps full access to their own records. Mounted before every router.
app.use(enforceLicense);

// Health check
app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Auth (public)
app.use('/api/auth', authRouter);

// Uploaded payment photos (served behind auth so they aren't public)
app.use('/uploads', requireAuth, express.static(UPLOADS_DIR));

// Protected API — perm(module) gates each verb by the caller's role (GET→view, POST→create, …).
app.use('/api/crops', requireAuth, perm('crops'), cropsRouter);
app.use('/api/customers', requireAuth, perm('customers'), customersRouter);
app.use('/api/purchases', requireAuth, perm('purchases'), purchasesRouter);
app.use('/api', requireAuth, paymentsRouter); // customers module (gated inside the router)
app.use('/api', requireAuth, accountsRouter); // accounts module (gated inside the router)
app.use('/api/buyers', requireAuth, perm('buyers'), buyersRouter);
app.use('/api', requireAuth, buyerPaymentsRouter); // buyers module (gated inside the router)
app.use('/api/sales', requireAuth, perm('sales'), salesRouter);
app.use('/api/direct-sales', requireAuth, perm('directSales'), directSalesRouter);
app.use('/api/inventory', requireAuth, perm('inventory'), inventoryRouter);
app.use('/api/reports', requireAuth, perm('reports'), reportsRouter);
app.use('/api/settings', requireAuth, settingsRouter); // GET open to any authed; PUT gated inside
app.use('/api/dashboard', requireAuth, dashboardRouter); // any authed user
app.use('/api/users', requireAuth, requireAdmin, usersRouter);
app.use('/api/audit-logs', requireAuth, requireAdmin, auditLogsRouter);
app.use('/api/license', requireAuth, licenseRouter); // GET status any authed; writes gated inside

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
  // A write that slipped past enforceLicense and was stopped at the database.
  if (err instanceof LicenseReadOnlyError) {
    return res.status(402).json({ error: err.message, code: 'LICENSE_READONLY' });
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

// Resolve the license before accepting any traffic, so the very first request
// is already judged against a reconciled clock rather than the fail-closed default.
async function start() {
  await ensureLicenseState();
  const gate = await refreshLicense();
  const expiry = gate.expiresAt ? ` | expires ${gate.expiresAt.slice(0, 10)}` : '';
  console.log(
    `License: ${gate.status}${expiry}${gate.readOnly ? ' | READ-ONLY — writes are blocked' : ''}` +
      (gate.reason ? ` | ${gate.reason}` : ''),
  );
  startLicenseHeartbeat();

  app.listen(PORT, () => {
    console.log(`Commission Shop server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
