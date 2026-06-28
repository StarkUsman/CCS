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
