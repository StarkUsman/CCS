import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import 'dotenv/config';

const prisma = new PrismaClient();

async function main() {
  const defaultPin = process.env.DEFAULT_PIN ?? '1234';
  const pinHash = await bcrypt.hash(defaultPin, 10);

  // Settings singleton (id = 1). Keep existing PIN if already configured.
  const existing = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!existing) {
    await prisma.settings.create({
      data: {
        id: 1,
        maundKg: 40,
        kaatKgPerBag: 1,
        vibrationKgPer100Monds: 10,
        currency: 'PKR',
        shopName: 'Commission Shop',
        pinHash,
        defaultLanguage: 'en',
      },
    });
    console.log(`Created settings. Default PIN: ${defaultPin}`);
  } else {
    console.log('Settings already exist — leaving PIN unchanged.');
  }

  // First admin user. Reuse the existing shared PIN so the current PIN keeps working.
  const userCount = await prisma.user.count();
  if (userCount === 0) {
    const settings = await prisma.settings.findUnique({ where: { id: 1 } });
    const adminHash = settings?.pinHash ?? pinHash;
    await prisma.user.create({
      data: { username: 'admin', name: 'Administrator', pinHash: adminHash, role: 'ADMIN' },
    });
    console.log(`Created admin user "admin" (PIN unchanged: ${defaultPin} unless already customized).`);
  } else {
    console.log('Users already exist — leaving accounts unchanged.');
  }

  // Default permission matrix. Operator = view + create everywhere; Viewer = view only.
  const modules = ['customers', 'purchases', 'buyers', 'sales', 'directSales', 'accounts', 'crops', 'inventory', 'reports'];
  for (const module of modules) {
    await prisma.rolePermission.upsert({
      where: { role_module: { role: 'OPERATOR', module } },
      update: {},
      create: { role: 'OPERATOR', module, canView: true, canCreate: true, canUpdate: false, canDelete: false },
    });
    await prisma.rolePermission.upsert({
      where: { role_module: { role: 'VIEWER', module } },
      update: {},
      create: { role: 'VIEWER', module, canView: true, canCreate: false, canUpdate: false, canDelete: false },
    });
  }
  console.log('Seeded default role permissions (Operator, Viewer).');

  // Sample crop types
  const crops = [
    { name: 'Wheat', price: 3500 },
    { name: 'Maize', price: 2200 },
    { name: 'Rice', price: 4800 },
  ];
  for (const c of crops) {
    await prisma.cropType.upsert({
      where: { name: c.name },
      update: {},
      create: c,
    });
  }
  console.log('Seeded sample crops:', crops.map((c) => c.name).join(', '));
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
