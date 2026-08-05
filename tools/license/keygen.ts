// Vendor tool — run ONCE to create the signing keypair.
//
//   npx tsx tools/license/keygen.ts
//
// Writes the private key to tools/license/keys/license-private.pem (gitignored,
// and tools/ is excluded from the Docker image) and prints the public key to
// paste into server/src/lib/license/keys.ts.
//
// Losing the private key means you can never issue or renew a license again.
// Back it up somewhere safe and offline.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const keysDir = path.join(__dirname, 'keys');
const privatePath = path.join(keysDir, 'license-private.pem');

if (fs.existsSync(privatePath) && !process.argv.includes('--force')) {
  console.error(`Refusing to overwrite an existing key: ${privatePath}`);
  console.error('Overwriting it would invalidate every license you have ever issued.');
  console.error('Pass --force only if you are certain.');
  process.exit(1);
}

const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');

fs.mkdirSync(keysDir, { recursive: true });
fs.writeFileSync(privatePath, privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(), {
  mode: 0o600,
});

const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
fs.writeFileSync(path.join(keysDir, 'license-public.pem'), publicPem);

console.log(`Private key written to ${privatePath} (keep this secret, back it up).`);
console.log('\nPaste this into server/src/lib/license/keys.ts as LICENSE_PUBLIC_KEY:\n');
console.log(publicPem);
