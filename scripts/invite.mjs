import { createHash, randomBytes } from 'node:crypto';
const email=process.argv[2]?.trim().toLowerCase();
if (!email || !email.includes('@')) throw new Error('Usage: node scripts/invite.mjs email');
const code=randomBytes(24).toString('base64url');
console.log('Invitation à remettre uniquement à cette adresse : '+code);
console.log('Entrée JSON pour SECUREBANK_INVITE_HASHES : '+JSON.stringify({[email]:createHash('sha256').update(code).digest('hex')}));
