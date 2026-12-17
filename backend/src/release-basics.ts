import { createHash, timingSafeEqual } from 'node:crypto';
import { requiresMfa } from './privileged-auth.js';

export function databaseTransport(raw: string, production: boolean) {
  if (!production) return {prismaUrl:raw,pool:{connectionString:raw,ssl:undefined}};
  let url:URL;
  try { url=new URL(raw); } catch { throw new Error('Invalid database URL for production TLS.'); }
  const opts=url.searchParams;
  if (!['postgresql:','postgres:'].includes(url.protocol) ||
      opts.getAll('sslmode').length!==1 || opts.get('sslmode')!=='require' ||
      opts.getAll('sslaccept').length!==1 || opts.get('sslaccept')!=='strict' ||
      [...opts.keys()].some(k=>/^(ssl|uselibpqcompat)/i.test(k) && k!=='sslmode' && k!=='sslaccept')) {
    throw new Error('Production database TLS must require encryption and certificate validation.');
  }
  opts.delete('sslmode');opts.delete('sslaccept');
  return {prismaUrl:raw,pool:{connectionString:url.toString(),ssl:{rejectUnauthorized:true as const}}};
}

export function inviteHashes(raw?: string) {
  let value:unknown;
  try { value=raw?JSON.parse(raw):{}; } catch { throw new Error('Invalid SECUREBANK_INVITE_HASHES.'); }
  if (!value || typeof value!=='object' || Array.isArray(value)) throw new Error('Invalid SECUREBANK_INVITE_HASHES.');
  const result=new Map<string,string>();
  const hashes=new Set<string>();
  for (const [email,hash] of Object.entries(value)) {
    const key=email.trim().toLowerCase();
    if (!key || typeof hash!=='string' || !/^[0-9a-f]{64}$/.test(hash) || result.has(key) || hashes.has(hash)) {
      throw new Error('Invalid SECUREBANK_INVITE_HASHES entry.');
    }
    result.set(key,hash);hashes.add(hash);
  }
  return result;
}

export function inviteMatches(invites: Map<string,string>, email: string, token: string) {
  const expected=invites.get(email);
  const candidate=createHash('sha256').update(token).digest();
  const same=timingSafeEqual(candidate,Buffer.from(expected??'0'.repeat(64),'hex'));
  return Boolean(expected && same && /^[A-Za-z0-9_-]{32}$/.test(token));
}

export function sessionAgeAllowed(issuedAt: number|undefined, role: string, now=Date.now()) {
  if (typeof issuedAt!=='number' || !Number.isSafeInteger(issuedAt) || issuedAt<=0 || issuedAt>now) return false;
  return now-issuedAt < (requiresMfa(role)?30*60_000:8*60*60_000);
}
