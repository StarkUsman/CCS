// Demo data seed — fills every module with a coherent, repeatable data set so
// the app can be shown end to end. Separate from seed.ts so a clean production
// install is still possible.
//
//   npm run db:seed     # bootstrap (settings, admin, permissions, crops)
//   npm run db:demo     # this file — wipes transactional data, then refills
//
// It mirrors exactly what the API routes do on create (ledger entries, account
// entries, cached balances) — see the notes above each section. All numbers are
// derived with the shared calc helpers, never written by hand, and a fixed PRNG
// seed means every run produces identical rows.

import { PrismaClient } from '@prisma/client';
import 'dotenv/config';
import { computePurchase, computeSale, round } from '../src/lib/calc.js';
import { recomputeBalance } from '../src/services/ledger.js';
import { recomputeBuyerBalance } from '../src/services/buyer.js';
import { recomputeAccountBalance } from '../src/services/account.js';

const prisma = new PrismaClient();

// ---- Deterministic helpers ----------------------------------------------

// mulberry32 — a tiny seeded PRNG so the demo set never shifts between runs.
function makeRandom(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = makeRandom(20260802);
const rndInt = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
const pick = <T>(items: readonly T[]) => items[rndInt(0, items.length - 1)];

const START_OF_TODAY = new Date();
START_OF_TODAY.setHours(0, 0, 0, 0);

// A date `days` ago at a plausible business hour.
function daysAgo(days: number, hour = 10, minute = 30): Date {
  const d = new Date(START_OF_TODAY);
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

// ---- Demo parties --------------------------------------------------------

const CUSTOMERS = [
  { name: 'Muhammad Aslam', phone: '0300-4412876', address: 'Chak 45 GB, Faisalabad' },
  { name: 'Ghulam Rasool', phone: '0301-7729114', address: 'Mouza Kot Addu, Muzaffargarh' },
  { name: 'Allah Ditta', phone: '0302-5583091', address: 'Basti Malook, Multan' },
  { name: 'Sardar Khan', phone: '0333-9012447', address: 'Adda Pull 111, Vehari' },
  { name: 'Rana Ijaz Ahmad', phone: '0345-6620358', address: 'Chak 8/AL, Sahiwal' },
];

const BUYERS = [
  { name: 'Al-Karam Trading Co.', phone: '0321-8845217', address: 'Ghalla Mandi, Lahore' },
  { name: 'Fatima Cotton Mills', phone: '0300-2214569', address: 'Sundar Industrial Estate, Lahore' },
  { name: 'Sheikh Brothers Traders', phone: '0322-7789034', address: 'Grain Market, Multan' },
  { name: 'Noor Agro Exports', phone: '0311-4456780', address: 'Korangi, Karachi' },
  { name: 'Haji Yousaf & Sons', phone: '0301-9987654', address: 'Jinnah Road, Sukkur' },
];

// Opening float is sized to comfortably cover a season of payouts, so no
// account ever runs negative in its statement.
const ACCOUNTS = [
  { name: 'Cash in Hand', bankName: null, accountNumber: null, openingBalance: 600000 },
  {
    name: 'HBL Current Account',
    bankName: 'Habib Bank Limited',
    accountNumber: '0142-7901234567',
    openingBalance: 8000000,
  },
  {
    name: 'Meezan Bank Business',
    bankName: 'Meezan Bank',
    accountNumber: '0203-0104578892',
    openingBalance: 6000000,
  },
  {
    name: 'JS Bank Savings',
    bankName: 'JS Bank',
    accountNumber: '0011-2288001',
    openingBalance: 3000000,
  },
];

const CROPS = [
  { name: 'Wheat', price: 3500 },
  { name: 'Maize', price: 2200 },
  { name: 'Rice', price: 4800 },
  { name: 'Cotton (Phutti)', price: 8500 },
];

const VEHICLES = [
  'LES-4471', 'MNG-8823', 'FSD-1092', 'RIM-6640', 'LHR-3318',
  'MUL-7725', 'BWP-2204', 'SGD-9911', 'KHI-5583', 'PES-1147',
];

const DRIVERS = ['Nazir Ahmad', 'Shabbir Hussain', 'Akram Ali', 'Riaz Masih', 'Zulfiqar Ali'];

const BAG_WEIGHTS = [40, 50, 60];

// ---- Wipe ----------------------------------------------------------------

// Deletes transactional + party data only. Settings, users, permissions and
// crop types survive so the login and configuration stay intact.
async function wipe() {
  await prisma.ledgerEntry.deleteMany();
  await prisma.buyerLedgerEntry.deleteMany();
  await prisma.accountEntry.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.buyerPayment.deleteMany();
  await prisma.purchase.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.account.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.buyer.deleteMany();
  await prisma.auditLog.deleteMany();

  // Restart autoincrement so IDs are stable across runs — Sale.id doubles as
  // the customer-facing order number.
  const tables = [
    'LedgerEntry', 'BuyerLedgerEntry', 'AccountEntry', 'Payment', 'BuyerPayment',
    'Purchase', 'Sale', 'Account', 'Customer', 'Buyer', 'AuditLog',
  ];
  const list = tables.map((t) => `'${t}'`).join(', ');
  try {
    await prisma.$executeRawUnsafe(`DELETE FROM sqlite_sequence WHERE name IN (${list})`);
  } catch {
    // sqlite_sequence only exists once an AUTOINCREMENT row has been written.
  }
}

// ---- Main ----------------------------------------------------------------

async function main() {
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) {
    throw new Error('Settings not initialized. Run "npm run db:seed" first, then retry.');
  }
  const calcSettings = {
    maundKg: settings.maundKg,
    kaatKgPerBag: settings.kaatKgPerBag,
    vibrationKgPer100Monds: settings.vibrationKgPer100Monds,
  };

  await wipe();
  console.log('Cleared existing demo/transaction data.');

  // Crops — upsert so the three from the bootstrap seed are reused, not duplicated.
  const crops = [];
  for (const c of CROPS) {
    crops.push(
      await prisma.cropType.upsert({ where: { name: c.name }, update: { price: c.price }, create: c }),
    );
  }

  const customers = [];
  for (const c of CUSTOMERS) customers.push(await prisma.customer.create({ data: c }));

  const buyers = [];
  for (const b of BUYERS) buyers.push(await prisma.buyer.create({ data: b }));

  const accounts = [];
  for (const a of ACCOUNTS) {
    // POST /accounts seeds the cached balance from the opening balance.
    accounts.push(await prisma.account.create({ data: { ...a, balance: a.openingBalance } }));
  }
  // Running balances, tracked so each payout is drawn from the flushest account
  // that can actually fund it — that keeps every statement positive throughout.
  const running = ACCOUNTS.map((a) => a.openingBalance);
  const pickPayer = (amount: number) => {
    let best = -1;
    for (let i = 0; i < running.length; i++) {
      if (running[i] < amount) continue;
      if (best === -1 || running[i] > running[best]) best = i;
    }
    return best === -1 ? running.indexOf(Math.max(...running)) : best;
  };
  console.log(
    `Created ${crops.length} crops, ${customers.length} customers, ${buyers.length} buyers, ${accounts.length} accounts.`,
  );

  // ---- Purchases: 10 per crop -------------------------------------------
  // Mirrors POST /purchases — one CREDIT LedgerEntry per purchase, no account
  // entry (cash moves later, via a Payment).
  const purchasedKgByCrop = new Map<number, number>();
  let purchaseCount = 0;

  for (let ci = 0; ci < crops.length; ci++) {
    const crop = crops[ci];
    for (let i = 0; i < 10; i++) {
      const customer = customers[(ci * 3 + i) % customers.length];
      const scaleType = i % 2 === 0 ? 'PLATFORM' : 'FLOOR';
      const weightPerBag = pick(BAG_WEIGHTS);
      const bags = rndInt(40, 160);

      const base = {
        scaleType: scaleType as 'PLATFORM' | 'FLOOR',
        weightPerBag,
        pricePerMond: round(crop.price * (0.95 + rnd() * 0.1), 0),
        transportCost: rndInt(4, 24) * 500,
        ...(scaleType === 'FLOOR'
          ? { rawWeightKg: round(bags * weightPerBag + rndInt(0, weightPerBag - 1), 2) }
          : { numberOfBags: bags, extraBagWeight: rndInt(0, weightPerBag - 1) }),
      };

      // A couple of rows per crop carry a manual vibration cut so the override
      // is visible in the demo; the rest use the settings rate.
      const auto = computePurchase({ ...base, vibrationCutKg: null }, calcSettings);
      const isOverride = i === 3 || i === 7;
      const vibrationCutKg = isOverride ? Math.ceil(auto.vibrationAutoKg) + 2 : null;
      const c = isOverride ? computePurchase({ ...base, vibrationCutKg }, calcSettings) : auto;

      // The newest row of each crop lands today so the dashboard tiles are non-zero.
      const date = i === 9 ? daysAgo(0, 9, 15 + ci * 10) : daysAgo(88 - i * 9 - ci, rndInt(8, 17), rndInt(0, 59));

      await prisma.$transaction(async (tx) => {
        const created = await tx.purchase.create({
          data: {
            customerId: customer.id,
            cropTypeId: crop.id,
            date,
            vehicleNumber: pick(VEHICLES),
            scaleType: base.scaleType,
            weightPerBag,
            numberOfBags: c.numberOfBags,
            extraBagWeight: c.extraBagWeight,
            kaatKg: c.kaatKg,
            vibrationCutKg: c.vibrationCutKg,
            vibrationOverride: vibrationCutKg != null,
            rawWeightKg: c.rawWeightKg,
            weightKg: c.saafiKg,
            weightMonds: c.weightMonds,
            pricePerMond: base.pricePerMond,
            transportCost: base.transportCost,
            netBill: c.netBill,
          },
        });
        await tx.ledgerEntry.create({
          data: {
            customerId: customer.id,
            date,
            type: 'CREDIT',
            amount: created.netBill,
            description: `Purchase #${created.id} — ${crop.name}`,
            purchaseId: created.id,
          },
        });
      });

      purchasedKgByCrop.set(crop.id, (purchasedKgByCrop.get(crop.id) ?? 0) + c.saafiKg);
      purchaseCount++;
    }
  }
  console.log(`Created ${purchaseCount} purchases (10 per crop) with their ledger entries.`);

  // ---- Sales: 5 per crop -------------------------------------------------
  // Mirrors POST /sales — one DEBIT BuyerLedgerEntry per sale, no account entry.
  // Each crop sells at most ~65% of what was purchased so stock stays positive.
  let saleCount = 0;

  for (let ci = 0; ci < crops.length; ci++) {
    const crop = crops[ci];
    const budgetKg = (purchasedKgByCrop.get(crop.id) ?? 0) * 0.65;
    const chunkKg = round(budgetKg / 5, 2);
    if (chunkKg <= 0) continue;

    for (let i = 0; i < 5; i++) {
      const buyer = buyers[(ci * 2 + i) % buyers.length];
      const weightKg = round(chunkKg * (0.85 + rnd() * 0.15), 2);
      const kaatKg = round(weightKg * 0.004, 2);
      const moistureLossKg = round(weightKg * 0.003, 2);
      // Sell above the purchase price so the profit report shows a margin.
      const pricePerMond = round(crop.price * (1.06 + rnd() * 0.09), 0);

      const c = computeSale({ weightKg, kaatKg, moistureLossKg, pricePerMond }, calcSettings);
      const date = i === 4 ? daysAgo(0, 14, 20 + ci * 8) : daysAgo(70 - i * 14 - ci * 2, rndInt(9, 17), rndInt(0, 59));

      await prisma.$transaction(async (tx) => {
        const sale = await tx.sale.create({
          data: {
            buyerId: buyer.id,
            cropTypeId: crop.id,
            date,
            vehicleNumber: pick(VEHICLES),
            driverName: pick(DRIVERS),
            weightKg,
            weightMonds: c.weightMonds,
            kaatKg,
            moistureLossKg,
            netWeightKg: c.netWeightKg,
            netWeightMonds: c.netWeightMonds,
            pricePerMond,
            netAmount: c.netAmount,
          },
        });
        await tx.buyerLedgerEntry.create({
          data: {
            buyerId: buyer.id,
            date,
            type: 'DEBIT',
            amount: sale.netAmount,
            description: `Sale #${sale.id} — ${crop.name}`,
            saleId: sale.id,
          },
        });
      });
      saleCount++;
    }
  }
  console.log(`Created ${saleCount} sales (5 per crop) with their buyer ledger entries.`);

  // ---- Customer payments (money out) -------------------------------------
  // Mirrors POST /customers/:id/payments — Payment + DEBIT LedgerEntry +
  // WITHDRAWAL AccountEntry, all three linked.
  let paymentCount = 0;

  for (let ci = 0; ci < customers.length; ci++) {
    const customer = customers[ci];
    const credited = await prisma.ledgerEntry.aggregate({
      where: { customerId: customer.id, type: 'CREDIT' },
      _sum: { amount: true },
    });
    const owed = credited._sum.amount ?? 0;
    if (owed <= 0) continue;

    // Rana Ijaz Ahmad is deliberately overpaid so his balance goes negative
    // (he owes the shop) — the dashboard then shows both payable and receivable.
    const shares = ci === customers.length - 1 ? [0.6, 0.5] : [0.3, 0.25];

    for (let i = 0; i < shares.length; i++) {
      const amount = round(Math.ceil((owed * shares[i]) / 1000) * 1000, 2);
      const ai = pickPayer(amount);
      const account = accounts[ai];
      running[ai] -= amount;
      const date = daysAgo(45 - ci * 6 - i * 12, rndInt(10, 16), rndInt(0, 59));

      await prisma.$transaction(async (tx) => {
        const payment = await tx.payment.create({
          data: {
            customerId: customer.id,
            accountId: account.id,
            date,
            amount,
            recipientName: customer.name,
            description: `Part payment against crop supply — ${account.name}`,
          },
        });
        await tx.ledgerEntry.create({
          data: {
            customerId: customer.id,
            date,
            type: 'DEBIT',
            amount,
            description: `Payment #${payment.id}`,
            paymentId: payment.id,
          },
        });
        await tx.accountEntry.create({
          data: {
            accountId: account.id,
            date,
            type: 'WITHDRAWAL',
            amount,
            description: `Payment to ${customer.name}`,
            paymentId: payment.id,
          },
        });
      });
      paymentCount++;
    }
  }
  console.log(`Created ${paymentCount} customer payments (ledger + account entries).`);

  // ---- Buyer payments (money in) -----------------------------------------
  // Mirrors POST /buyers/:id/payments — BuyerPayment + CREDIT BuyerLedgerEntry
  // + DEPOSIT AccountEntry. Buyers stay partly unpaid so receivables show up.
  let buyerPaymentCount = 0;

  for (let bi = 0; bi < buyers.length; bi++) {
    const buyer = buyers[bi];
    const debited = await prisma.buyerLedgerEntry.aggregate({
      where: { buyerId: buyer.id, type: 'DEBIT' },
      _sum: { amount: true },
    });
    const owes = debited._sum.amount ?? 0;
    if (owes <= 0) continue;

    for (const [i, share] of [0.35, 0.3].entries()) {
      const ai = (bi + i + 1) % accounts.length;
      const account = accounts[ai];
      const amount = round(Math.floor((owes * share) / 1000) * 1000, 2);
      if (amount <= 0) continue;
      running[ai] += amount;
      const date = daysAgo(40 - bi * 5 - i * 14, rndInt(10, 16), rndInt(0, 59));

      await prisma.$transaction(async (tx) => {
        const payment = await tx.buyerPayment.create({
          data: {
            buyerId: buyer.id,
            accountId: account.id,
            date,
            amount,
            receivedFrom: buyer.name,
            description: `Received against sales — ${account.name}`,
          },
        });
        await tx.buyerLedgerEntry.create({
          data: {
            buyerId: buyer.id,
            date,
            type: 'CREDIT',
            amount,
            description: `Payment #${payment.id}`,
            paymentId: payment.id,
          },
        });
        await tx.accountEntry.create({
          data: {
            accountId: account.id,
            date,
            type: 'DEPOSIT',
            amount,
            description: `Payment from ${buyer.name}`,
            buyerPaymentId: payment.id,
          },
        });
      });
      buyerPaymentCount++;
    }
  }
  console.log(`Created ${buyerPaymentCount} buyer payments (ledger + account entries).`);

  // ---- Manual account entries --------------------------------------------
  // Standalone shop expenses / injections — no paymentId or buyerPaymentId,
  // same as POST /accounts/:id/entries.
  const manualEntries = [
    { account: 0, type: 'WITHDRAWAL', amount: 45000, description: 'Shop rent — monthly', days: 30 },
    { account: 0, type: 'WITHDRAWAL', amount: 28500, description: 'Labour wages (mandi)', days: 21 },
    { account: 0, type: 'WITHDRAWAL', amount: 12400, description: 'Electricity bill', days: 12 },
    { account: 1, type: 'DEPOSIT', amount: 500000, description: 'Owner capital injection', days: 55 },
    { account: 2, type: 'WITHDRAWAL', amount: 65000, description: 'Godown rent — quarterly', days: 18 },
    { account: 3, type: 'DEPOSIT', amount: 7800, description: 'Bank profit credited', days: 5 },
  ] as const;

  for (const e of manualEntries) {
    await prisma.accountEntry.create({
      data: {
        accountId: accounts[e.account].id,
        date: daysAgo(e.days, 11, 0),
        type: e.type,
        amount: e.amount,
        description: e.description,
      },
    });
  }
  console.log(`Created ${manualEntries.length} manual account entries.`);

  // ---- Cached balances ---------------------------------------------------
  // These columns are denormalized caches; recompute them from the entries with
  // the same services the API uses rather than summing inline.
  for (const c of customers) await recomputeBalance(prisma, c.id);
  for (const b of buyers) await recomputeBuyerBalance(prisma, b.id);
  for (const a of accounts) {
    const balance = await recomputeAccountBalance(prisma, a.id);
    if (balance < 0) console.warn(`  ! ${a.name} ended overdrawn (${balance}) — tune the payment shares.`);
  }
  console.log('Recomputed customer, buyer and account balances.');

  console.log('\nDemo data ready. Log in as "admin" and browse any module.');
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
