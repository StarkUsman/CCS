// Vendor tool — issue a license key for a customer.
//
//   npx tsx tools/license/issue.ts --customer "Ali Traders, Multan" --months 12
//   npx tsx tools/license/issue.ts --customer "Test" --minutes 2 --grace-minutes 1
//
// Options:
//   --customer <name>     required, shown in the customer's Settings screen
//   --months <n>          term length in months (default 12)
//   --days <n>            term length in days (overrides --months)
//   --minutes <n>         term length in minutes (testing only, overrides the above)
//   --grace <n>           grace days after expiry (default 7)
//   --grace-minutes <n>   grace in minutes (testing only, overrides --grace)
//   --id <lid>            license id (default CCS-<year>-<random>)
//   --start <YYYY-MM-DD>  valid-from date (default now)

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { signLicense, PAYLOAD_VERSION, type LicensePayload } from '../../server/src/lib/license/format.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

const customer = arg('customer');
if (!customer) {
  console.error('Missing --customer "<name>". See the header of this file for usage.');
  process.exit(1);
}

const privatePath = path.join(__dirname, 'keys', 'license-private.pem');
if (!fs.existsSync(privatePath)) {
  console.error(`No signing key at ${privatePath}. Run: npx tsx tools/license/keygen.ts`);
  process.exit(1);
}

const startArg = arg('start');
const start = startArg ? new Date(`${startArg}T00:00:00Z`) : new Date();
if (Number.isNaN(start.getTime())) {
  console.error(`--start "${startArg}" is not a valid YYYY-MM-DD date.`);
  process.exit(1);
}

const nbf = Math.floor(start.getTime() / 1000);
const minutes = Number(arg('minutes') ?? 0);
const days = Number(arg('days') ?? 0);
const months = Number(arg('months') ?? 12);

let exp: number;
if (minutes > 0) exp = nbf + minutes * 60;
else if (days > 0) exp = nbf + days * 86400;
else {
  const end = new Date(start);
  end.setMonth(end.getMonth() + months);
  exp = Math.floor(end.getTime() / 1000);
}

// Grace is stored in days; --grace-minutes lets tests exercise the window quickly.
const graceMinutes = Number(arg('grace-minutes') ?? 0);
const grace = graceMinutes > 0 ? graceMinutes / 1440 : Number(arg('grace') ?? 7);

const payload: LicensePayload = {
  v: PAYLOAD_VERSION,
  lid: arg('id') ?? `CCS-${start.getUTCFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
  cus: customer,
  iat: Math.floor(Date.now() / 1000),
  nbf,
  exp,
  grace,
  bind: null,
  feat: {},
  lim: {},
};

const key = signLicense(payload, fs.readFileSync(privatePath, 'utf8'));

const day = (epochSeconds: number) => new Date(epochSeconds * 1000).toISOString().slice(0, 10);

// Every issued key is written to a file. Copying a 290-character string out of a
// terminal is the easiest way to ship a truncated key, and the saved copies also
// double as the record of what has been issued to whom.
const outPath = arg('out') ?? path.join(__dirname, 'issued', `${payload.lid}_${day(payload.exp)}.txt`);
const letter = `Commission Shop — license key
Customer : ${payload.cus}
License  : ${payload.lid}
Valid    : ${day(payload.nbf)} to ${day(payload.exp)} (+${payload.grace} day grace)

To activate: sign in as an admin, go to Settings > License, paste the key
below into the License key box, and press Activate. It takes effect at once —
no restart needed.

${key}
`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, letter);

console.log('\nLicense issued\n');
console.log(`  Customer : ${payload.cus}`);
console.log(`  ID       : ${payload.lid}`);
console.log(`  Valid    : ${new Date(payload.nbf * 1000).toISOString()}`);
console.log(`  Expires  : ${new Date(payload.exp * 1000).toISOString()}`);
console.log(`  Grace    : ${payload.grace} day(s)`);
console.log(`\nSaved to: ${outPath}`);
console.log('Send that file to the customer (or paste the key below).\n');
console.log(key);
console.log();
