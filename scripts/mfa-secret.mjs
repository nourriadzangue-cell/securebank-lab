import { randomBytes } from 'node:crypto';

const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const email=process.argv[2]?.trim().toLowerCase();
if (!email || !email.includes('@')) throw new Error('Usage: node scripts/mfa-secret.mjs email');
// Run interactively in a private terminal; the output is a secret, not CI output.
const secret=Array.from(randomBytes(32),n=>alphabet[n&31]).join('');
console.log(JSON.stringify({[email]:secret}));
