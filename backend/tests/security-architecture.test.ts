import { beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import { z } from 'zod';

// Ensure required env vars exist for unit/API tests before importing modules that validate env
beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL =
    process.env.DATABASE_URL ||
    'postgresql://postgres:test@localhost:5432/securebank_lab?schema=public';
  process.env.SESSION_SECRET =
    process.env.SESSION_SECRET || 'unit_test_session_secret_32_characters_minimum_ok';
  process.env.COOKIE_SECRET =
    process.env.COOKIE_SECRET || 'unit_test_cookie_secret_32_characters_minimum_ok';
  process.env.CLIENT_URL = 'http://localhost:3000';
});

vi.mock('../src/config/prisma.js', () => ({
  prisma: {
    auditLog: { create: vi.fn().mockResolvedValue({}) },
    securityEvent: { create: vi.fn().mockResolvedValue({}) },
    loginAttempt: {
      create: vi.fn().mockResolvedValue({}),
      count: vi.fn().mockResolvedValue(0),
    },
    session: { findUnique: vi.fn().mockResolvedValue(null) },
    $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
  },
  checkDatabaseConnection: vi.fn().mockResolvedValue(true),
}));

import {
  PERMISSIONS,
  ROLES,
  hasAllPermissions,
  hasPermission,
  resolvePermissions,
} from '../src/modules/security/rbac.js';
import {
  generateSecureToken,
  hashIdentifier,
  hashPassword,
  hashToken,
  timingSafeEqualHex,
  validateProductionSecurityConfig,
  verifyPassword,
} from '../src/utils/crypto.js';
import { sanitizeData } from '../src/utils/logger.js';
import { enforceJsonContentType } from '../src/middlewares/contentType.js';
import { validateRequest } from '../src/middlewares/validateRequest.js';
import { csrfOriginProtection } from '../src/middlewares/csrf.js';
import {
  assertResourceOwnership,
  requirePermission,
  requireRole,
} from '../src/middlewares/auth.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';
import { createApp } from '../src/app.js';

describe('Phase 02 — RBAC & Moindre Privilège', () => {
  it('restreint CUSTOMER aux seules permissions personnelles (:own)', () => {
    const perms = resolvePermissions([ROLES.CUSTOMER]);
    expect(hasPermission(perms, PERMISSIONS.ACCOUNTS_READ_OWN)).toBe(true);
    expect(hasPermission(perms, PERMISSIONS.TRANSFERS_CREATE_OWN)).toBe(true);
    expect(hasPermission(perms, PERMISSIONS.ADMIN_DASHBOARD_READ)).toBe(false);
    expect(hasPermission(perms, PERMISSIONS.ADMIN_USERS_MANAGE)).toBe(false);
    expect(hasPermission(perms, PERMISSIONS.ADMIN_ROLES_MANAGE)).toBe(false);
  });

  it('applique le moindre privilège à SUPPORT et SECURITY_ANALYST', () => {
    const supportPerms = resolvePermissions([ROLES.SUPPORT]);
    expect(hasPermission(supportPerms, PERMISSIONS.ADMIN_USERS_READ)).toBe(true);
    expect(hasPermission(supportPerms, PERMISSIONS.ADMIN_ACCOUNTS_MANAGE)).toBe(false);
    expect(hasPermission(supportPerms, PERMISSIONS.ADMIN_ROLES_MANAGE)).toBe(false);

    const analystPerms = resolvePermissions([ROLES.SECURITY_ANALYST]);
    expect(hasPermission(analystPerms, PERMISSIONS.ADMIN_SECURITY_READ)).toBe(true);
    expect(hasPermission(analystPerms, PERMISSIONS.ADMIN_AUDIT_READ)).toBe(true);
    expect(hasPermission(analystPerms, PERMISSIONS.ADMIN_ACCOUNTS_MANAGE)).toBe(false);
    expect(hasPermission(analystPerms, PERMISSIONS.ADMIN_ROLES_MANAGE)).toBe(false);
  });

  it('réserve la gestion des rôles à SUPER_ADMIN et ignore les rôles inconnus', () => {
    const adminPerms = resolvePermissions([ROLES.ADMIN]);
    expect(hasPermission(adminPerms, PERMISSIONS.ADMIN_USERS_MANAGE)).toBe(true);
    expect(hasPermission(adminPerms, PERMISSIONS.ADMIN_ROLES_MANAGE)).toBe(false);

    const superPerms = resolvePermissions([ROLES.SUPER_ADMIN]);
    expect(hasAllPermissions(superPerms, Object.values(PERMISSIONS))).toBe(true);

    const unknownPerms = resolvePermissions(['HACKER_ROLE']);
    expect(unknownPerms.size).toBe(0);
  });
});

describe('Phase 02 — Cryptographie & Protection des Secrets', () => {
  it('hache et vérifie les mots de passe avec Argon2id', async () => {
    const hash = await hashPassword('Bank@Secure2026!');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(hash, 'Bank@Secure2026!')).toBe(true);
    expect(await verifyPassword(hash, 'MauvaisMotDePasse')).toBe(false);
    expect(await verifyPassword(hash, '')).toBe(false);
  });

  it('génère des jetons CSPRNG et hache en SHA-256 / HMAC-SHA256', () => {
    const t1 = generateSecureToken(32);
    const t2 = generateSecureToken(32);
    expect(t1).not.toBe(t2);
    expect(hashToken(t1)).toHaveLength(64);
    expect(timingSafeEqualHex(hashToken(t1), hashToken(t1))).toBe(true);
    expect(timingSafeEqualHex(hashToken(t1), hashToken(t2))).toBe(false);

    const h1 = hashIdentifier('Client@Example.COM ', 'pepper_key');
    const h2 = hashIdentifier('client@example.com', 'pepper_key');
    expect(h1).toBe(h2);
    expect(h1).not.toContain('client@example.com');
  });

  it('rejette les secrets faibles ou identiques en production', () => {
    const issues = validateProductionSecurityConfig({
      NODE_ENV: 'production',
      SESSION_SECRET: 'dev_session_secret_32_characters_long',
      COOKIE_SECRET: 'dev_session_secret_32_characters_long',
      CLIENT_URL: 'http://insecure.example.com',
    });
    expect(issues.length).toBeGreaterThanOrEqual(3);

    const validIssues = validateProductionSecurityConfig({
      NODE_ENV: 'production',
      SESSION_SECRET: 'A9xK!mP2qR7vZ4wL8nB5cT1yH6jD3fG0s',
      COOKIE_SECRET: 'Z4wL8nB5cT1yH6jD3fG0sA9xK!mP2qR7v',
      CLIENT_URL: 'https://securebank.example.com',
    });
    expect(validIssues).toEqual([]);
  });

  it('masque automatiquement les clés sensibles dans les logs', () => {
    const cleaned = sanitizeData({
      email: 'client@test.com',
      password: 'SecretPassword123',
      nested: {
        token: 'raw-token',
        cookie: 'sb_session=abc',
        safeField: 'visible',
      },
    });
    expect(cleaned.email).toBe('client@test.com');
    expect(cleaned.password).toBe('[REDACTED]');
    expect(cleaned.nested.token).toBe('[REDACTED]');
    expect(cleaned.nested.cookie).toBe('[REDACTED]');
    expect(cleaned.nested.safeField).toBe('visible');
  });
});

describe('Phase 02 — Middlewares de Sécurité API, CSRF, RBAC & Propriété', () => {
  it('rejette les Content-Type non JSON sur POST avec corps (HTTP 415)', async () => {
    const testApp = express();
    testApp.use(enforceJsonContentType);
    testApp.use(express.json());
    testApp.post('/test', (_req, res) => res.json({ ok: true }));
    testApp.use(errorHandler);

    const badRes = await request(testApp)
      .post('/test')
      .set('Content-Type', 'text/plain')
      .send('raw text');
    expect(badRes.status).toBe(415);

    const goodRes = await request(testApp)
      .post('/test')
      .set('Content-Type', 'application/json')
      .send({ hello: 'world' });
    expect(goodRes.status).toBe(200);
  });

  it('valide les entrées avec Zod via validateRequest (HTTP 400)', async () => {
    const testApp = express();
    testApp.use(express.json());
    testApp.post(
      '/transfer-preview',
      validateRequest({
        body: z.object({ amountCents: z.number().int().positive() }),
      }),
      (req, res) => res.json({ ok: true, amountCents: req.body.amountCents })
    );
    testApp.use(errorHandler);

    const invalid = await request(testApp)
      .post('/transfer-preview')
      .send({ amountCents: -50 });
    expect(invalid.status).toBe(400);
    expect(invalid.body.success).toBe(false);

    const valid = await request(testApp)
      .post('/transfer-preview')
      .send({ amountCents: 1500 });
    expect(valid.status).toBe(200);
  });

  it('bloque les requêtes mutantes cross-origin authentifiées par cookie (CSRF 403)', async () => {
    const testApp = express();
    testApp.use(cookieParser());
    testApp.use(csrfOriginProtection);
    testApp.post('/mutate', (_req, res) => res.json({ ok: true }));
    testApp.use(errorHandler);

    const blocked = await request(testApp)
      .post('/mutate')
      .set('Cookie', ['sb_session=fake-token'])
      .set('Origin', 'https://evil-attacker.example')
      .send({});
    expect(blocked.status).toBe(403);

    const allowed = await request(testApp)
      .post('/mutate')
      .set('Cookie', ['sb_session=fake-token'])
      .set('Origin', 'http://localhost:3000')
      .send({});
    expect(allowed.status).toBe(200);
  });

  it('applique requirePermission, requireRole et assertResourceOwnership', async () => {
    const testApp = express();
    testApp.use((req, _res, next) => {
      req.auth = {
        userId: 'user-1',
        sessionId: 'sess-1',
        email: 'user1@test.com',
        firstName: 'Alice',
        lastName: 'Dupont',
        status: 'ACTIVE',
        roles: [ROLES.CUSTOMER],
        permissions: resolvePermissions([ROLES.CUSTOMER]),
      };
      next();
    });

    testApp.get(
      '/admin-only',
      requireRole(ROLES.ADMIN),
      (_req, res) => res.json({ ok: true })
    );
    testApp.get(
      '/audit-only',
      requirePermission(PERMISSIONS.ADMIN_AUDIT_READ),
      (_req, res) => res.json({ ok: true })
    );
    testApp.get('/accounts/:ownerId', async (req, res, next) => {
      try {
        await assertResourceOwnership(
          req,
          req.params.ownerId,
          PERMISSIONS.ADMIN_ACCOUNTS_READ
        );
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    });
    testApp.use(errorHandler);

    expect((await request(testApp).get('/admin-only')).status).toBe(403);
    expect((await request(testApp).get('/audit-only')).status).toBe(403);
    expect((await request(testApp).get('/accounts/user-2')).status).toBe(403);
    expect((await request(testApp).get('/accounts/user-1')).status).toBe(200);
  });

  it('expose les en-têtes de sécurité et bloque les origines CORS non autorisées', async () => {
    const app = createApp();
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.headers['x-powered-by']).toBeUndefined();
    expect(health.headers['x-request-id']).toBeTruthy();
    expect(health.headers['content-security-policy']).toContain("default-src 'self'");

    const corsBlocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://malicious.site');
    expect(corsBlocked.status).toBe(500);
  });
});
