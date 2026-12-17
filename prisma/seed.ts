import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { validatePasswordStrict } from '../shared/password.js';

const localDatabaseHosts = new Set(['localhost', '127.0.0.1', '[::1]', 'db']);
const databaseUrl = process.env.DATABASE_URL;
if (process.env.NODE_ENV === 'production' || process.env.VERCEL || !databaseUrl
    || !localDatabaseHosts.has(new URL(databaseUrl).hostname)) {
  throw new Error('Demo seed is restricted to a local development database.');
}
const prisma = new PrismaClient();
const demos = [
 {firstName:'Amina',lastName:'Njoya',email:process.env.DEMO_CUSTOMER_ONE_EMAIL||'amina@securebank.demo',password:process.env.DEMO_CUSTOMER_ONE_PASSWORD},
 {firstName:'David',lastName:'Tchana',email:process.env.DEMO_CUSTOMER_TWO_EMAIL||'david@securebank.demo',password:process.env.DEMO_CUSTOMER_TWO_PASSWORD},
 {firstName:'Admin',lastName:'SecureBank',email:process.env.DEMO_ADMIN_EMAIL||'admin@securebank.demo',password:process.env.DEMO_ADMIN_PASSWORD,role:'ADMIN' as const}
];
try {
 for (const [i,d] of demos.entries()) {
  if (!d.password) { console.log(`Skipping ${d.email}: set its DEMO_*_PASSWORD variable to create this account.`); continue; }
  const pwCheck = validatePasswordStrict(d.password, { email: d.email, firstName: d.firstName, lastName: d.lastName });
  if (!pwCheck.ok) throw new Error(`Weak seed password for ${d.email}: ${pwCheck.message}`);
  const passwordHash=await argon2.hash(d.password,{type:argon2.argon2id,memoryCost:19456,timeCost:2,parallelism:1});
  await prisma.user.upsert({where:{email:d.email.toLowerCase()},update:{firstName:d.firstName,lastName:d.lastName,passwordHash,role:d.role||'CUSTOMER',status:'ACTIVE'},create:{firstName:d.firstName,lastName:d.lastName,email:d.email.toLowerCase(),passwordHash,role:d.role||'CUSTOMER',accounts:{create:{accountNumber:`SBL${randomBytes(6).toString('hex').toUpperCase()}`,balance:i===0?250000n:i===1?120000n:0n}}}});
 }
 console.log('Development demo users seeded.');
} finally { await prisma.$disconnect(); }
