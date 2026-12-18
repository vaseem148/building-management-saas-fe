// Offline verification of Binaya visitor passes: `BNY1.<payload>.<signature>`, where the
// signature is Ed25519 over the payload bytes (canonical JSON). Mirrors the API's signing.py.
import { verifyAsync } from '@noble/ed25519';
import type { BundlePass, GateBundle, GateResult } from '../api/types';

export interface PassClaims {
  passId: string;
  towerId: string;
  notBefore: number;
  expires: number;
  entry: 's' | 'm';
  visitor: string;
  kid: string;
}

export type VerifyOutcome =
  | { ok: true; claims: PassClaims }
  | { ok: false; reason: 'malformed' | 'unknown_key' | 'bad_signature' };

export function b64uDecode(text: string): Uint8Array {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export function b64uEncode(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const looksLikeToken = (value: string) => value.trim().startsWith('BNY1.');

/** Checks structure and signature against the cached public keys (kid -> base64url key). */
export async function verifyPassToken(
  token: string,
  keys: Record<string, string>,
): Promise<VerifyOutcome> {
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'BNY1') return { ok: false, reason: 'malformed' };
  let payloadBytes: Uint8Array;
  let signature: Uint8Array;
  let payload: Record<string, unknown>;
  try {
    payloadBytes = b64uDecode(parts[1]!);
    signature = b64uDecode(parts[2]!);
    payload = JSON.parse(new TextDecoder().decode(payloadBytes)) as Record<string, unknown>;
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  const key = keys[String(payload.kid)];
  if (!key) return { ok: false, reason: 'unknown_key' };
  let valid = false;
  try {
    valid = await verifyAsync(signature, payloadBytes, b64uDecode(key));
  } catch {
    valid = false;
  }
  if (!valid) return { ok: false, reason: 'bad_signature' };
  return {
    ok: true,
    claims: {
      passId: String(payload.pid),
      towerId: String(payload.tw),
      notBefore: Number(payload.nbf),
      expires: Number(payload.exp),
      entry: payload.e === 'm' ? 'm' : 's',
      visitor: String(payload.n ?? ''),
      kid: String(payload.kid),
    },
  };
}

const normalizeName = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

export interface OfflineContext {
  towerId: string;
  now: number;
  bundle: Pick<GateBundle, 'revokedPassIds' | 'blacklist' | 'passes'> | null;
  /** Single-entry passes this tablet already admitted while offline. */
  usedOffline: ReadonlySet<string>;
}

export interface OfflineDecision {
  result: GateResult;
  pass: BundlePass | null;
}

/** The gate's best local judgement. The server re-checks everything when the scan syncs. */
export function decideOffline(claims: PassClaims, context: OfflineContext): OfflineDecision {
  const pass = context.bundle?.passes.find((item) => item.id === claims.passId) ?? null;
  const seconds = Math.floor(context.now / 1000);
  const blacklisted = context.bundle?.blacklist.some(
    (entry) =>
      normalizeName(entry.name) === normalizeName(claims.visitor) ||
      (entry.plate &&
        pass?.plate &&
        entry.plate.replace(/\W/g, '') === pass.plate.replace(/\W/g, '')),
  );
  let result: GateResult = 'accepted';
  if (claims.towerId !== context.towerId) result = 'wrong_tower';
  else if (context.bundle?.revokedPassIds.includes(claims.passId)) result = 'revoked';
  else if (blacklisted) result = 'blacklisted';
  else if (seconds < claims.notBefore) result = 'not_yet_valid';
  else if (seconds > claims.expires) result = 'expired';
  else if (
    claims.entry === 's' &&
    (context.usedOffline.has(claims.passId) || (pass !== null && pass.usedCount > 0))
  )
    result = 'already_used';
  return { result, pass };
}
