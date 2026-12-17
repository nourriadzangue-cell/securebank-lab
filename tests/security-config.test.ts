import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read=(name:string)=>readFileSync(name,'utf8');
describe('secure release defaults',()=>{
  it('uses a strict browser policy and advertises HTTPS',()=>{
    const policy=JSON.parse(read('vercel.json')).headers[0].headers;
    const headers=new Map<string,string>(policy.map(({key,value}:{key:string;value:string})=>[key,value]));
    expect(headers.get('Strict-Transport-Security')).toContain('max-age=');
    expect(headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    expect(headers.get('Content-Security-Policy')).not.toContain('unsafe-inline');
  });
  it('does not run database migrations in the build',()=>{
    const {scripts}=JSON.parse(read('package.json'));
    expect(scripts['vercel-build']).not.toContain('migrate');
    expect(scripts['db:migrate:release']).toBe('prisma migrate deploy');
  });
  it('binds the demo database to loopback',()=>{
    expect(read('docker-compose.yml')).toContain('127.0.0.1:5432:5432');
  });
});
