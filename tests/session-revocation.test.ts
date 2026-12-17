import { describe, expect, it } from 'vitest';
import { revokeSession } from '../backend/src/session-revocation';
describe('session revocation',()=>{
  it('waits for the store',async()=>{
    let completed=false;
    let done!: (error?:unknown)=>void;
    const revoking=revokeSession({destroy:(callback)=>{done=callback}}).then(()=>{completed=true});
    await Promise.resolve();
    expect(completed).toBe(false);
    done();
    await revoking;
    expect(completed).toBe(true);
  });
  it('reports a failed deletion rather than confirming logout',async()=>{
    const error=new Error('store unavailable');
    await expect(revokeSession({destroy:(done)=>done(error)})).rejects.toBe(error);
  });
});
