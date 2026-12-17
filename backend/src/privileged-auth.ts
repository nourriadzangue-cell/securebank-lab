import { createHmac, timingSafeEqual } from 'node:crypto';

const roles = new Set(['ADMIN','SUPER_ADMIN','SECURITY_ANALYST','SUPPORT']);
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const requiresMfa = (role: string) => roles.has(role);

export function sessionStillValid(sessionVersion: number|undefined, userVersion: number, role: string, mfa: boolean) {
  return sessionVersion === userVersion && (!requiresMfa(role) || mfa);
}

function decodeSecret(secret: string) {
  if (!/^[A-Z2-7]{32,128}$/.test(secret)) return null;
  let value=0, bits=0;
  const bytes: number[]=[];
  for (const digit of secret) {
    value=(value<<5)|alphabet.indexOf(digit);
    bits+=5;
    if (bits>=8) { bits-=8;bytes.push((value>>bits)&255); }
  }
  return Buffer.from(bytes);
}

export function totpForStep(secret: string, step: number): string|null {
  const key=decodeSecret(secret.toUpperCase());
  if (!key || !Number.isSafeInteger(step) || step<0) return null;
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac=createHmac('sha1',key).update(counter).digest();
  return ((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1_000_000).toString().padStart(6,'0');
}

export function matchTotpStep(secret?: string, token?: string, now=Date.now()): number|null {
  if (!secret || !token || !/^\d{6}$/.test(token)) return null;
  const step=Math.floor(now/30_000);
  for (const candidate of [step,step-1,step+1]) {
    const expected=totpForStep(secret,candidate);
    if (expected && timingSafeEqual(Buffer.from(token),Buffer.from(expected))) return candidate;
  }
  return null;
}

export function mfaSecrets(raw?: string) {
  let values: unknown;
  try { values=raw?JSON.parse(raw):{}; } catch { throw new Error('Invalid privileged MFA configuration.'); }
  if (!values || typeof values!=='object' || Array.isArray(values)) throw new Error('SECUREBANK_MFA_SECRETS must be a JSON object.');
  const result=new Map<string,string>();
  const used=new Set<string>();
  for (const [email,secret] of Object.entries(values)) {
    if (typeof secret!=='string' || !decodeSecret(secret.toUpperCase())) throw new Error('Invalid privileged MFA configuration.');
    const normalized=secret.toUpperCase();
    const identity=email.trim().toLowerCase();
    if (!identity || result.has(identity) || new Set(normalized).size<8) throw new Error('Invalid privileged MFA configuration.');
    if (used.has(normalized)) throw new Error('Privileged MFA secrets must be distinct.');
    used.add(normalized);
    result.set(identity,normalized);
  }
  return result;
}
