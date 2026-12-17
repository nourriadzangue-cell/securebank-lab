import { describe, expect, it, vi } from 'vitest';
import { randomBytes } from 'node:crypto';
import { assertSessionSecret, checkPassword, classifyApiMethod, csrfMatches, identifierDigest, previewApiAllowed } from '../backend/src/security-policy';

describe('API security defaults',()=>{
  it('rejects missing, placeholder and trivial session secrets',()=>{
    for(const value of [undefined,'short','replace-with-at-least-32-random-characters','x'.repeat(60)]){
      expect(()=>assertSessionSecret(value)).toThrow(/SESSION_SECRET/);
    }
    expect(()=>assertSessionSecret(randomBytes(48).toString('base64url'))).not.toThrow();
  });
  it('requires JSON on write methods unless explicitly allowing folder binary upload',()=>{
    expect(classifyApiMethod('POST',false)).toBe('reject');
    expect(classifyApiMethod('POST',false,true)).toBe('write');
    expect(classifyApiMethod('PATCH',true)).toBe('write');
    expect(classifyApiMethod('OPTIONS',false)).toBe('read');
    expect(classifyApiMethod('HEAD',false)).toBe('read');
  });
  it('rejects missing and different CSRF tokens',()=>{
    const token='a'.repeat(64);
    expect(csrfMatches(token,token)).toBe(true);
    expect(csrfMatches(undefined,token)).toBe(false);
    expect(csrfMatches('a',token)).toBe(false);
    expect(csrfMatches('b'.repeat(64),token)).toBe(false);
  });
  it('runs a password check on a missing account without authenticating it',async()=>{
    const verify=vi.fn(async ()=>true);
    expect(await checkPassword(verify,undefined,'demo input')).toBe(false);
    expect(verify).toHaveBeenCalledOnce();
    expect(await checkPassword(verify,'stored hash','demo input')).toBe(true);
  });
  it('uses keyed, deterministic pseudonyms for auth history',()=>{
    const email='someone@example.invalid';
    expect(identifierDigest(email,'secret')).toBe(identifierDigest(email,'secret'));
    expect(identifierDigest(email,'secret')).not.toBe(identifierDigest(email,'other secret'));
  });
  it('disables preview API by default without affecting production',()=>{
    expect(previewApiAllowed('preview',undefined)).toBe(false);
    expect(previewApiAllowed('preview','1')).toBe(true);
    expect(previewApiAllowed('production',undefined)).toBe(true);
  });
});
