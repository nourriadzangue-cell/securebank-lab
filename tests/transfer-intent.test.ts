import { describe, expect, it } from 'vitest';
import { acquireTransferKey, settleTransfer } from '../frontend/src/transfer-intent';
const storage = () => {
  const data = new Map<string,string>();
  return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)},removeItem:(k:string)=>{data.delete(k)}};
};
const transfer={sourceAccountId:'source',destinationAccountNumber:'DEST',amount:200,description:'test'};
describe('transfer intent',()=>{
  it('reuses the same key until the submission is confirmed',async()=>{
    const s=storage();
    const first=await acquireTransferKey(s,'customer',transfer);
    expect(await acquireTransferKey(s,'customer',transfer)).toBe(first);
    await settleTransfer(s,'customer',transfer,first);
    expect(await acquireTransferKey(s,'customer',transfer)).not.toBe(first);
  });
  it('keeps distinct payloads and users separate',async()=>{
    const s=storage();
    const first=await acquireTransferKey(s,'customer',transfer);
    expect(await acquireTransferKey(s,'customer',{...transfer,amount:300})).not.toBe(first);
    expect(await acquireTransferKey(s,'other',transfer)).not.toBe(first);
    expect(await acquireTransferKey(s,'customer',transfer)).toBe(first);
  });
  it('does not discard a newer intent on a late confirmation',async()=>{
    const s=storage();
    const first=await acquireTransferKey(s,'customer',transfer);
    await settleTransfer(s,'customer',transfer,first);
    const second=await acquireTransferKey(s,'customer',transfer);
    await settleTransfer(s,'customer',transfer,first);
    expect(await acquireTransferKey(s,'customer',transfer)).toBe(second);
  });
});
