// Vendor tool — check a license key offline, using the same verification the
// product uses. Handy for confirming a key before emailing it to a customer,
// or for diagnosing a key a customer says is being rejected.
//
//   npx tsx tools/license/verify.ts CCS1.xxxx.yyyy

import { verifyLicense } from '../../server/src/lib/license/format.js';
import { LICENSE_PUBLIC_KEY } from '../../server/src/lib/license/keys.js';

const key = process.argv[2];
if (!key) {
  console.error('Usage: npx tsx tools/license/verify.ts <license-key>');
  process.exit(1);
}

const result = verifyLicense(key, LICENSE_PUBLIC_KEY);

if (!result.ok) {
  console.error(`REJECTED — ${result.reason}`);
  process.exit(1);
}

const p = result.payload;
const expMs = p.exp * 1000;
const graceEndsMs = expMs + p.grace * 86400_000;
const now = Date.now();

console.log('ACCEPTED\n');
console.log(`  Customer   : ${p.cus}`);
console.log(`  ID         : ${p.lid}`);
console.log(`  Issued     : ${new Date(p.iat * 1000).toISOString()}`);
console.log(`  Valid from : ${new Date(p.nbf * 1000).toISOString()}`);
console.log(`  Expires    : ${new Date(expMs).toISOString()}`);
console.log(`  Grace ends : ${new Date(graceEndsMs).toISOString()} (${p.grace} day(s))`);
console.log(`  Bound to   : ${p.bind ?? 'not bound — runs on any install'}`);
console.log(
  `\n  Against this machine's clock: ${
    now < p.nbf * 1000 ? 'NOT YET VALID' : now < expMs ? 'ACTIVE' : now < graceEndsMs ? 'IN GRACE' : 'EXPIRED'
  }`,
);
