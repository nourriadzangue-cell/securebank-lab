import { createHash, randomBytes } from 'node:crypto';
import { expect, it } from 'vitest';
import { databaseTransport, inviteHashes, inviteMatches, sessionAgeAllowed } from '../backend/src/release-basics';

it('requires certificate verification for each production database client',()=>{
  expect(()=>databaseTransport('postgresql://pg@db.example.invalid/db',true)).toThrow(/TLS/);
  expect(()=>databaseTransport('postgresql://pg@db.example.invalid/db?sslmode=require&sslaccept=accept_invalid_certs',true)).toThrow(/TLS/);
  const config=databaseTransport('postgresql://pg@db.example.invalid/db?sslmode=require&sslaccept=strict',true);
  expect(config.prismaUrl).toContain('sslaccept=strict');
  expect(config.pool).toEqual({connectionString:'postgresql://pg@db.example.invalid/db',ssl:{rejectUnauthorized:true}});
  expect(databaseTransport('postgresql://pg@localhost/db',false).pool.ssl).toBeUndefined();
});
it('checks a hashed invitation against the invited email only',()=>{
  const token=randomBytes(24).toString('base64url');
  const digest=createHash('sha256').update(token).digest('hex');
  const entries=inviteHashes(JSON.stringify({'JURY@example.invalid':digest}));
  expect(inviteMatches(entries,'jury@example.invalid',token)).toBe(true);
  expect(inviteMatches(entries,'everyone@example.invalid',token)).toBe(false);
  expect(inviteMatches(entries,'jury@example.invalid','wrong')).toBe(false);
});
it('expires a session based on issuance, regardless of activity',()=>{
  const now=1_000_000_000;
  expect(sessionAgeAllowed(undefined,'ADMIN',now)).toBe(false);
  expect(sessionAgeAllowed(now+1,'ADMIN',now)).toBe(false);
  expect(sessionAgeAllowed(now-60_000,'ADMIN',now)).toBe(true);
  expect(sessionAgeAllowed(now-30*60_000,'ADMIN',now)).toBe(false);
  expect(sessionAgeAllowed(now-8*60*60_000,'CUSTOMER',now)).toBe(false);
});
