import { beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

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

import { createApp } from '../src/app.js';

describe('Phase 03 — API Contact publique', () => {
  it('valide les champs côté serveur et rejette un message trop court (HTTP 400)', async () => {
    const app = createApp();
    const res = await request(app).post('/api/contact').send({
      name: 'Camille',
      email: 'camille@exemple.org',
      subject: 'Test',
      message: 'Court',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('bloque les soumissions automatisées via le champ honeypot (HTTP 400)', async () => {
    const app = createApp();
    const res = await request(app).post('/api/contact').send({
      name: 'Bot',
      email: 'bot@exemple.org',
      subject: 'Spam automatique',
      message: 'Un message de spam suffisamment long pour passer la longueur.',
      website: 'https://spam.example.com',
    });
    expect(res.status).toBe(400);
  });

  it('accepte une demande de contact légitime (HTTP 201)', async () => {
    const app = createApp();
    const res = await request(app).post('/api/contact').send({
      name: 'Camille Martin',
      email: 'camille@exemple.org',
      subject: 'Démonstration SecureBank Lab',
      message: 'Bonjour, je souhaite tester la plateforme SecureBank Lab.',
      website: '',
    });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });
});
