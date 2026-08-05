// License key format and Ed25519 verification.
//
//   CCS1.<base64url(payload JSON)>.<base64url(signature)>
//
// The signed bytes are the *literal* payload segment as it appears in the key —
// never a re-serialized object — so key order and whitespace can never cause a
// valid key to fail. Node's crypto.verify with an ed25519 key has no algorithm
// field to negotiate, which rules out the JWT "alg: none" class of bugs.

import crypto from 'node:crypto';

export const KEY_PREFIX = 'CCS1';
export const PAYLOAD_VERSION = 1;

export interface LicensePayload {
  v: number;
  lid: string; // license id — unique per customer, makes a leaked key traceable
  cus: string; // customer name, displayed in the UI
  iat: number; // issued at (epoch seconds)
  nbf: number; // valid from (epoch seconds)
  exp: number; // expires at (epoch seconds)
  grace: number; // grace days after exp
  bind: string | null; // RESERVED: install-id binding. null = unbound.
  feat: Record<string, unknown>; // RESERVED: feature flags
  lim: Record<string, unknown>; // RESERVED: limits (maxUsers, …)
}

export type VerifyResult =
  | { ok: true; payload: LicensePayload }
  | { ok: false; reason: string };

const b64url = (b: Buffer) => b.toString('base64url');

/** Strip whitespace so a key pasted out of an email or PDF still parses. */
export function normalizeKey(key: string): string {
  return key.replace(/\s+/g, '');
}

export function encodePayload(payload: LicensePayload): string {
  return b64url(Buffer.from(JSON.stringify(payload), 'utf8'));
}

/** Vendor-side only. The private key never ships in the product image. */
export function signLicense(payload: LicensePayload, privateKeyPem: string): string {
  const segment = encodePayload(payload);
  const key = crypto.createPrivateKey(privateKeyPem);
  const signature = crypto.sign(null, Buffer.from(segment, 'utf8'), key);
  return `${KEY_PREFIX}.${segment}.${b64url(signature)}`;
}

export function verifyLicense(rawKey: string, publicKeyPem: string): VerifyResult {
  const key = normalizeKey(rawKey ?? '');
  if (!key) return { ok: false, reason: 'No license key' };

  const parts = key.split('.');
  if (parts.length !== 3) return { ok: false, reason: 'Malformed license key' };

  const [prefix, segment, sig] = parts;
  if (prefix !== KEY_PREFIX) return { ok: false, reason: 'Unrecognized license key format' };

  let signatureOk = false;
  try {
    signatureOk = crypto.verify(
      null,
      Buffer.from(segment, 'utf8'),
      crypto.createPublicKey(publicKeyPem),
      Buffer.from(sig, 'base64url'),
    );
  } catch {
    return { ok: false, reason: 'Malformed license key' };
  }
  if (!signatureOk) return { ok: false, reason: 'License key signature is not valid' };

  let payload: LicensePayload;
  try {
    payload = JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, reason: 'Malformed license key' };
  }

  if (payload?.v !== PAYLOAD_VERSION) {
    return { ok: false, reason: `Unsupported license version (${payload?.v})` };
  }
  for (const field of ['lid', 'cus'] as const) {
    if (typeof payload[field] !== 'string' || !payload[field]) {
      return { ok: false, reason: 'Malformed license key' };
    }
  }
  for (const field of ['iat', 'nbf', 'exp'] as const) {
    if (typeof payload[field] !== 'number' || !Number.isFinite(payload[field])) {
      return { ok: false, reason: 'Malformed license key' };
    }
  }
  if (payload.exp <= payload.nbf) return { ok: false, reason: 'Malformed license key' };

  return { ok: true, payload };
}
