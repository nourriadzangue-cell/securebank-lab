import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import session from 'express-session';
import PgSession from 'connect-pg-simple';
import { Pool } from 'pg';
import { rateLimit } from 'express-rate-limit';
import { PrismaClient, Prisma } from '@prisma/client';
import argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { parseWholeAmount } from '../../shared/money.js';
import { PgRateLimitStore } from './pg-rate-limit-store.js';

const required = ['DATABASE_URL', 'SESSION_SECRET'] as const;
for (const key of required) if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
if (process.env.NODE_ENV === 'production' && !process.env.CLIENT_ORIGIN && !process.env.VERCEL_PROJECT_PRODUCTION_URL) throw new Error('CLIENT_ORIGIN is required in production');
if (process.env.SESSION_SECRET!.length < 32) throw new Error('SESSION_SECRET must contain at least 32 characters');
const runtimeDatabaseUrl = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL!;
const prisma = new PrismaClient({ datasources: { db: { url: runtimeDatabaseUrl } } });
const app = express();
const prod = process.env.NODE_ENV === 'production';
const pool = new Pool({ connectionString: runtimeDatabaseUrl });
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"], baseUri: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"], objectSrc: ["'none'"],
  scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:'], fontSrc: ["'self'", 'data:'], connectSrc: ["'self'"], upgradeInsecureRequests: prod ? [] : null,
} } }));
const configuredOrigins = (process.env.CLIENT_ORIGIN || '').split(',').map((origin) => origin.trim()).filter(Boolean);
const vercelOrigins = [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL].filter((origin): origin is string => Boolean(origin)).map((origin) => `https://${origin}`);
const allowedOrigins = new Set([...configuredOrigins, ...vercelOrigins, ...(!prod ? ['http://localhost:5173'] : [])]);
for (const origin of allowedOrigins) {
  let parsed: URL;
  try { parsed = new URL(origin); } catch { throw new Error('CORS origins must be valid absolute URLs'); }
  if (parsed.origin !== origin || (prod && parsed.protocol !== 'https:')) throw new Error('Production CORS origins must be exact HTTPS origins');
}
app.use(cors({ origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)), credentials: true }));
app.use('/api', (req, res, next) => {
  const origin = req.get('Origin');
  if (origin && !allowedOrigins.has(origin)) return res.status(403).json({ error: 'Origine de requête refusée.' });
  next();
});
app.use('/api', (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
app.use(express.json({ limit: '20kb', type: 'application/json' }));
const PgStore = PgSession(session);
app.use(session({ name: 'sb.sid', store: new PgStore({ pool, createTableIfMissing: true }), secret: process.env.SESSION_SECRET!, resave: false, saveUninitialized: false, cookie: { httpOnly: true, secure: prod, sameSite: 'lax', path: '/', maxAge: 8 * 60 * 60 * 1000 } }));
const apiLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false, store: new PgRateLimitStore(prisma, 'api') });
const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false, store: new PgRateLimitStore(prisma, 'auth') });
const transferLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, store: new PgRateLimitStore(prisma, 'transfers') });
const folderUploadLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 15, standardHeaders: 'draft-8', legacyHeaders: false, store: new PgRateLimitStore(prisma, 'folder_uploads') });
app.use('/api', apiLimit);
type SafeUser = { id: string; firstName: string; lastName: string; email: string; role: string };
declare module 'express-session' { interface SessionData { userId?: string; csrfToken?: string } }
const asyncRoute = (fn: (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<unknown>) => (req: express.Request, res: express.Response, next: express.NextFunction) => Promise.resolve(fn(req,res,next)).catch(next);
async function signedIn(req: express.Request): Promise<SafeUser | null> {
  if (!req.session.userId) return null;
  const user = await prisma.user.findUnique({ where: { id: req.session.userId } });
  if (!user || user.status !== 'ACTIVE') return null;
  return { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, role: user.role };
}
const units = (x: bigint) => Number(x);
const cleanText = (min: number, max: number) => z.string().trim().min(min).max(max).refine((value) => !/[\u0000-\u001f\u007f]/.test(value), 'Caractères de contrôle interdits.');
const auth = asyncRoute(async (req,res,next) => {
 const user = await signedIn(req); if (!user) return res.status(401).json({ error: 'Veuillez vous connecter.' });
 if (req.method !== 'GET' && req.method !== 'HEAD') {
  const token=req.get('X-CSRF-Token'); if (!token || !req.session.csrfToken || token!==req.session.csrfToken) return res.status(403).json({error:'Session de sécurité expirée. Rechargez la page.'});
 }
 (req as any).user = user; res.locals.user = user; next();
});
app.get('/api/health', asyncRoute(async (_req,res) => { await prisma.$queryRaw`SELECT 1`; res.json({ status:'ok', database:'connected' }); }));
app.get('/api/auth/me', asyncRoute(async (req,res) => { const user=await signedIn(req); if(user&&!req.session.csrfToken)req.session.csrfToken=randomBytes(32).toString('hex'); res.json({ user, csrfToken:user?req.session.csrfToken:null }); }));
app.post('/api/auth/register', authLimit, asyncRoute(async (req,res) => {
 const input=z.object({firstName:cleanText(1,60),lastName:cleanText(1,60),email:z.email().max(254).transform((email)=>email.trim().toLowerCase()),password:z.string().min(12).max(128)}).parse(req.body);
 const email=input.email.toLowerCase(); const passwordHash=await argon2.hash(input.password,{type:argon2.argon2id,memoryCost:19456,timeCost:2,parallelism:1});
 try { const user=await prisma.user.create({data:{firstName:input.firstName,lastName:input.lastName,email,passwordHash,accounts:{create:{accountNumber:randomBytes(8).toString('hex').toUpperCase(),balance:0n}}}}); await new Promise<void>((resolve,reject)=>req.session.regenerate(e=>e?reject(e):resolve())); req.session.userId=user.id; req.session.csrfToken=randomBytes(32).toString('hex'); res.status(201).json({user:{id:user.id,firstName:user.firstName,lastName:user.lastName,email:user.email,role:user.role},csrfToken:req.session.csrfToken}); }
 catch (e) { if(e instanceof Prisma.PrismaClientKnownRequestError && e.code==='P2002') return res.status(409).json({error:'Impossible de créer ce compte avec ces informations.'}); throw e; }
}));
app.post('/api/auth/login', authLimit, asyncRoute(async (req,res) => {
 const input=z.object({email:z.email().max(254).transform((email)=>email.trim().toLowerCase()),password:z.string().min(1).max(128)}).parse(req.body); const email=input.email; const user=await prisma.user.findUnique({where:{email}});
 const valid=user ? await argon2.verify(user.passwordHash,input.password).catch(()=>false) : false;
 await prisma.loginAttempt.create({data:{identifierHash:createHash('sha256').update(email).digest('hex'),successful:!!valid}});
 if(!user || !valid || user.status!=='ACTIVE') return res.status(401).json({error:'Adresse e-mail ou mot de passe incorrect.'});
 await new Promise<void>((resolve,reject)=>req.session.regenerate(e=>e?reject(e):resolve())); req.session.userId=user.id; req.session.csrfToken=randomBytes(32).toString('hex');
 res.json({user:{id:user.id,firstName:user.firstName,lastName:user.lastName,email:user.email,role:user.role},csrfToken:req.session.csrfToken});
}));
app.post('/api/auth/logout', auth, asyncRoute(async (req,res) => { await new Promise<void>(resolve=>req.session.destroy(()=>resolve())); res.clearCookie('sb.sid'); res.status(204).end(); }));
app.get('/api/dashboard', auth, asyncRoute(async (req,res) => {
 const user=(req as any).user as SafeUser;
 const accounts=await prisma.account.findMany({where:{ownerId:user.id},select:{id:true,accountNumber:true,accountType:true,currency:true,balance:true,status:true}});
 const ids=accounts.map(a=>a.id); const tx=await prisma.transaction.findMany({where:{OR:[{sourceAccountId:{in:ids}},{destinationAccountId:{in:ids}}],status:'COMPLETED'},include:{sourceAccount:{include:{owner:true}},destinationAccount:{include:{owner:true}}},orderBy:{createdAt:'desc'},take:10});
 res.json({user,accounts:accounts.map(a=>({...a,accountNumber:a.accountNumber,balance:units(a.balance),maskedNumber:`•••• ${a.accountNumber.slice(-4)}`})),transactions:tx.map(t=>({id:t.id,reference:t.reference,amount:units(t.amount),currency:t.currency,description:t.description,createdAt:t.createdAt.toISOString(),type:ids.includes(t.sourceAccountId)?'SENT':'RECEIVED',counterparty:ids.includes(t.sourceAccountId)?`${t.destinationAccount.owner.firstName} ${t.destinationAccount.owner.lastName}`:`${t.sourceAccount.owner.firstName} ${t.sourceAccount.owner.lastName}`}))});
}));
const folderInput = z.object({ name: cleanText(2, 80), email: z.union([z.email().max(254), z.literal('')]).optional() });
const safeDocumentName = (input: string) => {
 const name = input.normalize('NFKC').replace(/[\\/\r\n\u0000-\u001f\u007f]/g, '').trim().slice(0, 100);
 return name && /\.(pdf|png|jpe?g)$/i.test(name) ? name : null;
};
app.get('/api/folders', auth, asyncRoute(async (req,res) => {
 const user=(req as any).user as SafeUser;
 const folders=await prisma.personFolder.findMany({where:{ownerId:user.id},orderBy:{updatedAt:'desc'},select:{id:true,name:true,email:true,createdAt:true,documents:{orderBy:{uploadedAt:'desc'},select:{id:true,fileName:true,contentType:true,size:true,uploadedAt:true}}}});
 res.json({folders});
}));
app.post('/api/folders', auth, asyncRoute(async (req,res) => {
 const user=(req as any).user as SafeUser; const input=folderInput.parse(req.body);
 const count=await prisma.personFolder.count({where:{ownerId:user.id}}); if(count>=100)return res.status(409).json({error:'La limite de dossiers de démonstration est atteinte.'});
 const folder=await prisma.personFolder.create({data:{ownerId:user.id,name:input.name,email:input.email||null},select:{id:true,name:true,email:true,createdAt:true}});
 res.status(201).json({folder});
}));
app.post('/api/folders/:folderId/documents', folderUploadLimit, auth, express.raw({type:'application/octet-stream',limit:'1mb'}), asyncRoute(async (req,res) => {
 const user=(req as any).user as SafeUser; const folderParam=req.params.folderId; const folderId=z.string().min(1).max(40).parse(Array.isArray(folderParam)?folderParam[0]:folderParam);
 const folder=await prisma.personFolder.findFirst({where:{id:folderId,ownerId:user.id},select:{id:true}}); if(!folder)return res.status(404).json({error:'Dossier introuvable.'});
 const body=Buffer.isBuffer(req.body)?req.body:Buffer.alloc(0); if(body.length<8)return res.status(400).json({error:'Fichier vide ou invalide.'});
 const contentType=req.get('X-File-Type')||''; let suppliedName=req.get('X-File-Name')||''; try{suppliedName=decodeURIComponent(suppliedName)}catch{return res.status(400).json({error:'Nom de fichier invalide.'})} const fileName=safeDocumentName(suppliedName);
 const validPdf=contentType==='application/pdf'&&body.subarray(0,5).toString()==='%PDF-';
 const validPng=contentType==='image/png'&&body.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 const validJpeg=contentType==='image/jpeg'&&body[0]===255&&body[1]===216&&body[2]===255;
 if(!fileName||!(validPdf||validPng||validJpeg))return res.status(400).json({error:'Seuls les PDF, PNG et JPEG valides sont acceptés.'});
 const [count,total]=await Promise.all([prisma.folderDocument.count({where:{folder:{ownerId:user.id}}}),prisma.folderDocument.aggregate({where:{folder:{ownerId:user.id}},_sum:{size:true}})]);
 if(count>=20)return res.status(409).json({error:'Ce dossier a atteint sa limite de fichiers.'});
 if((total._sum.size||0)+body.length>25*1024*1024)return res.status(413).json({error:'Le quota de stockage de démonstration de votre compte est atteint.'});
 const document=await prisma.folderDocument.create({data:{folderId,fileName,contentType,size:body.length,data:new Uint8Array(body)},select:{id:true,fileName:true,contentType:true,size:true,uploadedAt:true}});
 res.status(201).json({document});
}));
app.get('/api/folders/:folderId/documents/:documentId', auth, asyncRoute(async (req,res) => {
 const user=(req as any).user as SafeUser; const folderId=Array.isArray(req.params.folderId)?req.params.folderId[0]:req.params.folderId; const documentId=Array.isArray(req.params.documentId)?req.params.documentId[0]:req.params.documentId;
 const document=await prisma.folderDocument.findFirst({where:{id:documentId,folderId,folder:{ownerId:user.id}}}); if(!document)return res.status(404).json({error:'Fichier introuvable.'});
 res.setHeader('Content-Type',document.contentType); res.setHeader('Content-Length',String(document.size)); res.setHeader('Content-Disposition',`attachment; filename="${document.fileName.replace(/[^\w. -]/g,'_')}"`); res.setHeader('X-Content-Type-Options','nosniff'); res.setHeader('Cache-Control','private, no-store'); res.end(document.data);
}));
app.post('/api/transfers', transferLimit, auth, asyncRoute(async(req,res)=>{
 const user=(req as any).user as SafeUser; const body=z.object({sourceAccountId:cleanText(1,80),destinationAccountNumber:cleanText(4,40).transform((accountNumber)=>accountNumber.toUpperCase()),amount:z.number().int().positive().max(1000000000),description:cleanText(0,140).optional()}).parse(req.body);
 const idem=req.header('Idempotency-Key'); if(!idem || idem.length<16 || idem.length>100) return res.status(400).json({error:'Clé de requête manquante. Réessayez.'});
 const amount=parseWholeAmount(body.amount); const requestHash=createHash('sha256').update(JSON.stringify({...body,amount:amount.toString()})).digest('hex');
 try {
 const result=await prisma.$transaction(async tx=>{
  const existing=await tx.transaction.findUnique({where:{initiatedById_idempotencyKey:{initiatedById:user.id,idempotencyKey:idem}}});
  if(existing){if(existing.requestHash!==requestHash) throw new Error('IDEMPOTENCY_CONFLICT'); return existing;}
  const source=await tx.account.findFirst({where:{id:body.sourceAccountId,ownerId:user.id,status:'ACTIVE'}});
  const destination=await tx.account.findFirst({where:{accountNumber:body.destinationAccountNumber,status:'ACTIVE'}});
  if(!source || !destination) throw new Error('ACCOUNT_INVALID'); if(source.id===destination.id) throw new Error('ACCOUNT_INVALID'); if(source.currency!==destination.currency) throw new Error('CURRENCY_INVALID');
  if(destination.balance+amount>BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('BALANCE_LIMIT');
  const debit=await tx.account.updateMany({where:{id:source.id,ownerId:user.id,status:'ACTIVE',balance:{gte:amount}},data:{balance:{decrement:amount}}}); if(debit.count!==1) throw new Error('INSUFFICIENT_FUNDS');
  await tx.account.update({where:{id:destination.id},data:{balance:{increment:amount}}});
  const transaction=await tx.transaction.create({data:{reference:`SBL-${randomBytes(6).toString('hex').toUpperCase()}`,sourceAccountId:source.id,destinationAccountId:destination.id,initiatedById:user.id,amount,currency:source.currency,status:'COMPLETED',description:body.description,idempotencyKey:idem,requestHash,completedAt:new Date(),entries:{create:[{accountId:source.id,entryType:'DEBIT',amount,currency:source.currency},{accountId:destination.id,entryType:'CREDIT',amount,currency:source.currency}]}}});
  await tx.auditLog.create({data:{actorId:user.id,action:'TRANSFER_COMPLETED',resourceType:'Transaction',resourceId:transaction.id,result:'SUCCESS',metadata:{amount:amount.toString(),currency:source.currency}}});
  await tx.notification.createMany({data:[{userId:user.id,title:'Virement effectué',message:`Votre virement de ${body.amount.toLocaleString('fr-FR')} ${source.currency} a été effectué.`},{userId:destination.ownerId,title:'Virement reçu',message:`Vous avez reçu un virement de ${body.amount.toLocaleString('fr-FR')} ${source.currency}.`}]}); return transaction;
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 res.status(201).json({id:result.id,reference:result.reference,status:result.status});
 } catch(e){const message=e instanceof Error?e.message:''; if(message==='IDEMPOTENCY_CONFLICT')return res.status(409).json({error:'Cette requête a déjà été utilisée avec des données différentes.'}); if(message==='ACCOUNT_INVALID'||message==='CURRENCY_INVALID')return res.status(400).json({error:'Les informations du virement ne sont pas valides.'}); if(message==='INSUFFICIENT_FUNDS')return res.status(400).json({error:'Solde insuffisant pour effectuer ce virement.'}); if(message==='BALANCE_LIMIT')return res.status(400).json({error:'Le solde du compte destinataire dépasse la limite de démonstration.'}); if(e instanceof Prisma.PrismaClientKnownRequestError && e.code==='P2002')return res.status(409).json({error:'Virement déjà traité.'}); throw e; }
}));
const requireRole = (...roles: SafeUser['role'][]) => (_req: express.Request, res: express.Response, next: express.NextFunction) => {
 const user = res.locals.user as SafeUser | undefined;
 if (!user || !roles.includes(user.role)) return res.status(403).json({ error: 'Accès réservé.' });
 next();
};
app.get('/api/admin/overview', auth, requireRole('ADMIN','SUPER_ADMIN','SECURITY_ANALYST'), asyncRoute(async(_req,res)=>{const [users,accounts,transfers]=await Promise.all([prisma.user.count(),prisma.account.count(),prisma.transaction.count()]);res.json({users,accounts,transfers});}));
app.use((req:express.Request,res:express.Response)=>{res.status(404).json({error:'Ressource introuvable.'});});
app.use((err:unknown,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{
 if(err instanceof z.ZodError)return res.status(400).json({error:'Veuillez vérifier les informations saisies.'});
 const parserError = err as { type?: string; status?: number };
 if (parserError?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Corps de requête JSON invalide.' });
 if (parserError?.type === 'entity.too.large') return res.status(413).json({ error: 'Corps de requête trop volumineux.' });
 console.error('request_error',err instanceof Prisma.PrismaClientKnownRequestError?err.code:'internal');
 res.status(500).json({error:'Une erreur est survenue. Réessayez plus tard.'});
});
export default app;
if (!process.env.VERCEL) {
 const port=Number(process.env.PORT||4000);app.listen(port,()=>console.log(`SecureBank API listening on ${port}`));
}
