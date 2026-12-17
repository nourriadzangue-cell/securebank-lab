import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';

if (process.env.NODE_ENV === 'production') throw new Error('Demo seed is disabled in production.');
const prisma = new PrismaClient();
const demos = [
 {firstName:'Amina',lastName:'Njoya',email:process.env.DEMO_CUSTOMER_ONE_EMAIL||'amina@securebank.demo',password:process.env.DEMO_CUSTOMER_ONE_PASSWORD},
 {firstName:'David',lastName:'Tchana',email:process.env.DEMO_CUSTOMER_TWO_EMAIL||'david@securebank.demo',password:process.env.DEMO_CUSTOMER_TWO_PASSWORD},
 {firstName:'Admin',lastName:'SecureBank',email:process.env.DEMO_ADMIN_EMAIL||'admin@securebank.demo',password:process.env.DEMO_ADMIN_PASSWORD,role:'ADMIN' as const}
];
try {
 for (const [i,d] of demos.entries()) {
  if (!d.password) { console.log(`Skipping ${d.email}: set DEMO_ADMIN_PASSWORD to create this account.`); continue; }
  const passwordHash=await argon2.hash(d.password,{type:argon2.argon2id,memoryCost:19456,timeCost:2,parallelism:1});
  await prisma.user.upsert({where:{email:d.email.toLowerCase()},update:{firstName:d.firstName,lastName:d.lastName,passwordHash,role:d.role||'CUSTOMER',status:'ACTIVE'},create:{firstName:d.firstName,lastName:d.lastName,email:d.email.toLowerCase(),passwordHash,role:d.role||'CUSTOMER',accounts:{create:{accountNumber:`SBL${randomBytes(6).toString('hex').toUpperCase()}`,balance:i===0?250000n:i===1?120000n:0n}}}});
 }
 console.log('Development demo users seeded.');
} finally { await prisma.$disconnect(); }
