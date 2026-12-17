import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import argon2 from 'argon2';
import { afterAll, beforeAll, expect, it, describe, vi } from 'vitest';
import { totpForStep } from '../backend/src/privileged-auth';

const testUrl=process.env.SECUREBANK_TEST_DATABASE_URL;
const fixtureSecret='GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // public RFC test vector, never deployed
const password='V3r1f-Lab!2026#';
const adminEmail='review-admin@example.invalid';
const inviteAlice=randomBytes(24).toString('base64url'),inviteBob=randomBytes(24).toString('base64url');
const readinessToken=randomBytes(32).toString('hex');
describe.skipIf(!testUrl)('secure journeys over HTTP with PostgreSQL',()=>{
  let base:string, server:Server, setup:PrismaClient;
  let closeApiConnections:()=>Promise<void>;
  beforeAll(async()=>{
    const trusted=new URL(testUrl!);
    if(!['127.0.0.1','localhost'].includes(trusted.hostname)||trusted.pathname!=='/securebank_test'){
      throw new Error('Use a fresh local database named securebank_test.');
    }
    const owner=new Pool({connectionString:testUrl!});
    try{
      await owner.query('CREATE ROLE securebank_runtime LOGIN PASSWORD \'fixture-runtime-password\' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT');
      await owner.query(readFileSync('security/db/runtime-grants.sql','utf8'));
    }finally{await owner.end()}
    setup=new PrismaClient({datasources:{db:{url:testUrl!}}});
    const runtime=new URL(testUrl!);
    runtime.username='securebank_runtime';
    runtime.password='fixture-runtime-password';
    vi.stubEnv('DATABASE_URL',runtime.toString());
    vi.stubEnv('DATABASE_URL_POOLED','');
    vi.stubEnv('NODE_ENV','test');
    vi.stubEnv('SECUREBANK_NO_LISTEN','1');
    vi.stubEnv('SECUREBANK_READINESS_TOKEN',readinessToken);
    vi.stubEnv('SECUREBANK_INVITE_HASHES',JSON.stringify({
      'alice@example.invalid':createHash('sha256').update(inviteAlice).digest('hex'),
      'bob@example.invalid':createHash('sha256').update(inviteBob).digest('hex'),
    }));
    vi.stubEnv('SESSION_SECRET',randomBytes(48).toString('base64url'));
    vi.stubEnv('SECUREBANK_MFA_SECRETS',JSON.stringify({[adminEmail]:fixtureSecret}));
    const passwordHash=await argon2.hash(password);
    await setup.user.createMany({data:[{email:adminEmail,firstName:'Demo',lastName:'Admin',role:'ADMIN',passwordHash}]});
    await setup.loginAttempt.createMany({data:Array.from({length:5},()=>({identifierHash:'synthetic-fixture',successful:false}))});
    const imported=await import('../backend/src/server');
    closeApiConnections=imported.closeApiConnections;
    await new Promise<void>((resolve,reject)=>{server=imported.default.listen(0,'127.0.0.1',error=>error?reject(error):resolve())});
    base='http://127.0.0.1:'+ (server.address() as AddressInfo).port;
  },20_000);
  afterAll(async()=>{
    if(server){server.closeAllConnections(); await new Promise<void>(resolve=>server.close(()=>resolve()));}
    await closeApiConnections?.();
    await setup?.$disconnect();
    vi.unstubAllEnvs();
  });
  async function request(path:string, body?:object, session?:{cookie:string; csrfToken:string}, idempotencyKey?:string){
    const headers=new Headers();
    if(body)headers.set('Content-Type','application/json');
    if(session){headers.set('Cookie',session.cookie);headers.set('X-CSRF-Token',session.csrfToken);}
    if(idempotencyKey)headers.set('Idempotency-Key',idempotencyKey);
    const res=await fetch(base+'/api'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined});
    const data=res.status===204?null:res.headers.get('Content-Type')?.includes('application/json')?await res.json():null;
    const cookie=res.headers.get('set-cookie')?.split(';')[0]??'';
    if(res.status===500||res.status===503)throw new Error(`Unexpected ${res.status} on ${path}: ${JSON.stringify(data)}`);
    return {status:res.status,data,session:{cookie,csrfToken:data?.csrfToken??''}};
  }
  it('separates client records, applies transfer only once, revokes sessions, and gates admin with MFA',async()=>{
    const token=totpForStep(fixtureSecret,Math.floor(Date.now()/30_000));
    const passwordOnly=await request('/auth/login',{email:adminEmail,password});
    expect(passwordOnly.status).toBe(401);
    const admin=await request('/auth/login',{email:adminEmail,password,mfaCode:token});
    expect(admin.status).toBe(200);
    const reuse=await request('/auth/login',{email:adminEmail,password,mfaCode:token});
    expect(reuse.status).toBe(401);
    const overview=await request('/admin/overview',undefined,admin.session);
    expect(overview.status).toBe(200);
    expect(overview.data.securityAlerts).toBeGreaterThan(0);

    expect((await request('/health')).data).toEqual({status:'ok'});
    expect((await request('/ready')).status).toBe(404);
    expect((await fetch(base+'/api/ready',{headers:{Authorization:'Bearer '+readinessToken}})).status).toBe(200);
    const [permissions]=await setup.$queryRaw<Array<{role:boolean;opening:boolean}>>`
      SELECT has_column_privilege('securebank_runtime','"User"','role','INSERT') AS role,
             has_column_privilege('securebank_runtime','"Account"','balance','INSERT') AS opening
    `;
    expect(permissions).toEqual({role:false,opening:false});
    const register=(name:string,inviteCode:string)=>request('/auth/register',{email:`${name}@example.invalid`,firstName:name,lastName:'Fixture',password,inviteCode});
    const invited=await register('alice',inviteAlice), duplicate=await register('alice',inviteAlice), uninvited=await register('guest',inviteAlice);
    for(const attempt of [invited,duplicate,uninvited]) {
      expect(attempt.status).toBe(202);
      expect(attempt.data).toEqual(invited.data);
      expect(attempt.session.cookie).toBe('');
    }
    expect(await setup.user.findUnique({where:{email:'guest@example.invalid'}})).toBeNull();
    expect((await register('bob',inviteBob)).status).toBe(202);
    const a=await request('/auth/login',{email:'alice@example.invalid',password});
    const b=await request('/auth/login',{email:'bob@example.invalid',password});
    expect([a.status,b.status]).toEqual([200,200]);
    expect((await request('/admin/overview',undefined,a.session)).status).toBe(403);
    const [aa,bb]=await Promise.all([request('/dashboard',undefined,a.session),request('/dashboard',undefined,b.session)]);
    const source=aa.data.accounts[0], destination=bb.data.accounts[0];
    expect(aa.data.accounts.map((v:{id:string})=>v.id)).not.toContain(destination.id);
    expect(bb.data.accounts.map((v:{id:string})=>v.id)).not.toContain(source.id);
    // Give the synthetic sender a controlled opening balance solely in the disposable fixture.
    const funded=await setup.account.create({data:{ownerId:a.data.user.id,accountNumber:'FIXTURE-FUNDED',balance:100n}});
    const data={sourceAccountId:funded.id,destinationAccountNumber:destination.accountNumber,amount:20};
    const key=randomBytes(18).toString('hex');
    const first=await request('/transfers',data,a.session,key);
    expect(first.status).toBe(201);
    const repeated=await request('/transfers',data,a.session,key);
    expect(repeated.data.id).toBe(first.data.id);
    expect((await setup.account.findUniqueOrThrow({where:{id:funded.id}})).balance).toBe(80n);
    expect((await setup.account.findUniqueOrThrow({where:{id:destination.id}})).balance).toBe(20n);
    const otherSession=await request('/auth/login',{email:'alice@example.invalid',password});
    expect(otherSession.status).toBe(200);
    expect((await request('/auth/logout-all',{},otherSession.session)).status).toBe(204);
    expect((await request('/dashboard',undefined,a.session)).status).toBe(401);
    expect((await request('/dashboard',undefined,otherSession.session)).status).toBe(401);

    // Hold a version update open so an already authenticated request reaches the row lock.
    const fresh=await request('/auth/login',{email:'alice@example.invalid',password});
    expect(fresh.status).toBe(200);
    let pending:ReturnType<typeof request>|undefined;
    await setup.$transaction(async tx=>{
      await tx.user.update({where:{id:a.data.user.id},data:{sessionVersion:{increment:1}}});
      pending=request('/transfers',{...data,amount:5},fresh.session,randomBytes(18).toString('hex'));
      let waiting=false;
      for(let i=0;i<100&&!waiting;i++){
        const [row]=await setup.$queryRaw<Array<{waiting:boolean}>>`
          SELECT EXISTS (
            SELECT 1 FROM pg_stat_activity
            WHERE usename='securebank_runtime' AND wait_event_type='Lock'
              AND query LIKE '%FOR UPDATE%'
          ) AS waiting
        `;
        waiting=row.waiting;
        if(!waiting)await new Promise(resolve=>setTimeout(resolve,15));
      }
      expect(waiting).toBe(true);
    });
    expect((await pending)?.status).toBe(401);
    expect((await setup.account.findUniqueOrThrow({where:{id:funded.id}})).balance).toBe(80n);
    expect(await setup.auditLog.count({where:{action:'ADMIN_OVERVIEW_ACCESS',result:'SUCCESS'}})).toBe(1);
    expect(await setup.auditLog.count({where:{action:'ADMIN_OVERVIEW_ACCESS',result:'DENIED'}})).toBe(1);
    for(let i=0;i<2;i++)expect((await request('/auth/login',{email:adminEmail,password})).status).toBe(401);
    expect((await request('/auth/login',{email:adminEmail,password})).status).toBe(429);
    expect((await request('/auth/login',{email:'bob@example.invalid',password})).status).toBe(200);
  },20_000);
});
