import { createHmac, timingSafeEqual } from 'node:crypto';

// Public dummy hash with production work parameters; it never authenticates a user.
const DUMMY_PASSWORD_HASH = '$argon2id$v=19$m=19456,t=2,p=1$kwnKcQU0NleBlS2enM4Lrw$PYY+8hSMsUnohC1JUZY/LpxZqn2S0SCpCLJXWdhfr2c';

export function assertSessionSecret(secret?: string): asserts secret is string {
  if (!secret || secret.length < 32 || secret !== secret.trim() ||
      new Set(secret).size < 12 || /replace-with|change.?me|example/i.test(secret)) {
    throw new Error('SESSION_SECRET must be a strong random value of at least 32 characters.');
  }
}

export function classifyApiMethod(method: string, hasJsonBody: boolean, allowBinaryUpload = false) {
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return 'read';
  if (allowBinaryUpload) return 'write';
  return hasJsonBody ? 'write' : 'reject';
}

export function csrfMatches(received?: string, expected?: string) {
  if (!received || !expected || !/^[0-9a-f]{64}$/.test(received) || !/^[0-9a-f]{64}$/.test(expected)) return false;
  return timingSafeEqual(Buffer.from(received, 'hex'), Buffer.from(expected, 'hex'));
}

export async function checkPassword(verify: (hash: string, password: string) => Promise<boolean>, storedHash: string | undefined, password: string) {
  const result = await verify(storedHash ?? DUMMY_PASSWORD_HASH, password).catch(() => false);
  return Boolean(storedHash && result);
}

export function identifierDigest(identifier: string, secret: string) {
  return createHmac('sha256', secret).update('auth-history:v1:').update(identifier).digest('hex');
}

export function previewApiAllowed(environment?: string, flag?: string) {
  return environment !== 'preview' || flag === '1';
}
