import { afterEach, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { PgRateLimitStore } from '../backend/src/pg-rate-limit-store';

afterEach(()=>vi.unstubAllEnvs());
it('binds counter data separately from SQL and does not persist the raw client identifier',async()=>{
  vi.stubEnv('SESSION_SECRET','unit-test-synthetic-key');
  const resetTime=new Date('2030-01-01T00:00:00Z');
  const query=vi.fn(async(..._params:unknown[])=>[{hits:1,resetTime}]);
  const store=new PgRateLimitStore({$queryRaw:query,$executeRaw:vi.fn(async()=>0)} as unknown as PrismaClient,'auth');
  await expect(store.increment('client-demo')).resolves.toEqual({totalHits:1,resetTime});
  const [sql,key,window]=query.mock.calls[0]!;
  expect(sql).toEqual(expect.any(Array));
  expect((sql as string[]).join('')).not.toContain('client-demo');
  expect(key).toMatch(/^[0-9a-f]{64}$/);
  expect(window).toBe(15*60*1000);
});
