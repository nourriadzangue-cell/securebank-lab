import { describe, expect, it } from 'vitest';
import { matchTotpStep, sessionStillValid, requiresMfa } from '../backend/src/privileged-auth';
const secret='GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
describe('privileged defaults',()=>{
  it('validates an RFC 6238 vector using six digits',()=>{
    expect(matchTotpStep(secret,'287082',59_000)).toBe(1);
    expect(matchTotpStep(secret,'287082',120_000)).toBeNull();
    expect(matchTotpStep('invalid','287082',59_000)).toBeNull();
    expect(matchTotpStep(undefined,'287082',59_000)).toBeNull();
  });
  it('requires verification for all overview roles and rejects revoked sessions',()=>{
    expect(['ADMIN','SUPER_ADMIN','SECURITY_ANALYST'].every(requiresMfa)).toBe(true);
    expect(sessionStillValid(1,1,'ADMIN',false)).toBe(false);
    expect(sessionStillValid(1,1,'ADMIN',true)).toBe(true);
    expect(sessionStillValid(0,1,'CUSTOMER',false)).toBe(false);
    expect(sessionStillValid(undefined,0,'CUSTOMER',false)).toBe(false);
  });
});
