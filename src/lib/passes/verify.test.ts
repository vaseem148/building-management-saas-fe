import { getPublicKeyAsync, signAsync, utils } from '@noble/ed25519';
import { describe, expect, it } from 'vitest';
import { b64uEncode, decideOffline, verifyPassToken } from './verify';

async function issue(payload: Record<string, unknown>) {
  const secret = utils.randomSecretKey();
  const publicKey = b64uEncode(await getPublicKeyAsync(secret));
  const body = new TextEncoder().encode(JSON.stringify(payload));
  const token = `BNY1.${b64uEncode(body)}.${b64uEncode(await signAsync(body, secret))}`;
  return { token, keys: { k1: publicKey } };
}

const now = Date.parse('2026-12-17T10:00:00Z');
const claimsPayload = {
  e: 's',
  exp: now / 1000 + 3600,
  kid: 'k1',
  n: 'Amal Youssef',
  nbf: now / 1000 - 60,
  pid: 'pass-1',
  tw: 'tower-1',
  v: 1,
};

describe('verifyPassToken', () => {
  it('accepts a genuine pass and exposes its claims', async () => {
    const { token, keys } = await issue(claimsPayload);
    const outcome = await verifyPassToken(token, keys);
    expect(outcome).toMatchObject({
      ok: true,
      claims: { passId: 'pass-1', visitor: 'Amal Youssef' },
    });
  });

  it('rejects tampering, unknown keys and garbage', async () => {
    const { token, keys } = await issue(claimsPayload);
    const [prefix, , signature] = token.split('.');
    const forgedBody = b64uEncode(
      new TextEncoder().encode(JSON.stringify({ ...claimsPayload, n: 'Mallory' })),
    );
    expect(await verifyPassToken(`${prefix}.${forgedBody}.${signature}`, keys)).toEqual({
      ok: false,
      reason: 'bad_signature',
    });
    expect(await verifyPassToken(token, {})).toEqual({ ok: false, reason: 'unknown_key' });
    expect(await verifyPassToken('hello', keys)).toEqual({ ok: false, reason: 'malformed' });
  });
});

describe('decideOffline', () => {
  const claims = {
    passId: 'pass-1',
    towerId: 'tower-1',
    notBefore: now / 1000 - 60,
    expires: now / 1000 + 3600,
    entry: 's' as const,
    visitor: 'Amal Youssef',
    kid: 'k1',
  };
  const bundle = { passes: [], revokedPassIds: [], blacklist: [] };
  const base = { towerId: 'tower-1', now, bundle, usedOffline: new Set<string>() };

  it('admits a valid single-entry pass once', () => {
    expect(decideOffline(claims, base).result).toBe('accepted');
    expect(decideOffline(claims, { ...base, usedOffline: new Set(['pass-1']) }).result).toBe(
      'already_used',
    );
  });

  it('checks tower, window, revocation and blacklist', () => {
    expect(decideOffline(claims, { ...base, towerId: 'tower-2' }).result).toBe('wrong_tower');
    expect(decideOffline(claims, { ...base, now: now + 2 * 3600_000 }).result).toBe('expired');
    expect(decideOffline(claims, { ...base, now: now - 3600_000 }).result).toBe('not_yet_valid');
    expect(
      decideOffline(claims, { ...base, bundle: { ...bundle, revokedPassIds: ['pass-1'] } }).result,
    ).toBe('revoked');
    const blacklist = [
      {
        id: 'b1',
        towerId: null,
        name: 'amal  youssef',
        phone: null,
        plate: null,
        reason: 'x',
        createdAt: '',
      },
    ];
    expect(decideOffline(claims, { ...base, bundle: { ...bundle, blacklist } }).result).toBe(
      'blacklisted',
    );
  });
});
