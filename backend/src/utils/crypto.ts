import crypto from 'node:crypto';
import argon2 from 'argon2';

const ARGON2_OPTIONS: argon2.Options & { raw?: false } = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 1,
};

/**
 * Generates a cryptographically strong URL-safe random token.
 */
export function generateSecureToken(byteLength: number = 32): string {
  return crypto.randomBytes(byteLength).toString('base64url');
}

/**
 * Hashes a high-entropy token (session token, reset token) with SHA-256.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

/**
 * Computes a keyed HMAC-SHA256 digest for user identifiers (e.g. login attempts)
 * so raw emails are never persisted in security telemetry tables.
 */
export function hashIdentifier(identifier: string, pepper: string): string {
  const normalized = identifier.trim().toLowerCase();
  return crypto.createHmac('sha256', pepper).update(normalized, 'utf8').digest('hex');
}

/**
 * Constant-time comparison for two hex-encoded digests.
 */
export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) {
    return false;
  }
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Hashes a user password using Argon2id.
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  return argon2.hash(plainPassword, ARGON2_OPTIONS);
}

/**
 * Verifies a plaintext password against an Argon2id hash.
 */
export async function verifyPassword(
  storedHash: string,
  plainPassword: string
): Promise<boolean> {
  if (!storedHash || !plainPassword) {
    return false;
  }
  try {
    return await argon2.verify(storedHash, plainPassword);
  } catch {
    return false;
  }
}

const WEAK_SECRET_MARKERS = ['dev_', 'change_me', 'example', 'placeholder', 'test_secret'];

/**
 * Validates that production secrets are distinct and do not use development placeholders.
 */
export function validateProductionSecurityConfig(config: {
  NODE_ENV: string;
  SESSION_SECRET: string;
  COOKIE_SECRET: string;
  CLIENT_URL: string;
}): string[] {
  const issues: string[] = [];

  if (config.NODE_ENV !== 'production') {
    return issues;
  }

  if (config.SESSION_SECRET === config.COOKIE_SECRET) {
    issues.push('SESSION_SECRET et COOKIE_SECRET doivent être distincts en production');
  }

  for (const [key, value] of [
    ['SESSION_SECRET', config.SESSION_SECRET],
    ['COOKIE_SECRET', config.COOKIE_SECRET],
  ] as const) {
    const lower = value.toLowerCase();
    if (value.length < 32) {
      issues.push(`${key} doit contenir au moins 32 caractères en production`);
    }
    if (WEAK_SECRET_MARKERS.some((marker) => lower.includes(marker))) {
      issues.push(`${key} contient une valeur de développement/exemple interdite en production`);
    }
  }

  if (!config.CLIENT_URL.startsWith('https://')) {
    issues.push('CLIENT_URL doit utiliser HTTPS en production');
  }

  return issues;
}
