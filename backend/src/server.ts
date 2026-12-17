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
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { parseWholeAmount } from '../../shared/money.js';
import { PASSWORD_MAX_LENGTH, validatePasswordStrict } from '../../shared/password.js';
import { PgRateLimitStore } from './pg-rate-limit-store.js';
import { revokeSession } from './session-revocation.js';
import { databaseTransport, inviteHashes, inviteMatches, sessionAgeAllowed } from './release-basics.js';
import { matchTotpStep, mfaSecrets, requiresMfa, sessionStillValid } from './privileged-auth.js';
import { assertSessionSecret, checkPassword, classifyApiMethod, csrfMatches, identifierDigest } from './security-policy.js';

const required = ['DATABASE_URL', 'SESSION_SECRET'] as const;
for (const key of required) if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
if (process.env.NODE_ENV === 'production' && !process.env.CLIENT_ORIGIN && !process.env.VERCEL_PROJECT_PRODUCTION_URL) throw new Error('CLIENT_ORIGIN is required in production');
const sessionSecret = (() => { const secret=process.env.SESSION_SECRET; assertSessionSecret(secret); return secret; })();
const privilegedSecrets = mfaSecrets(process.env.SECUREBANK_MFA_SECRETS);
const prod = process.env.NODE_ENV === 'production';
const connection=databaseTransport(process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL!,prod);
const invitations=inviteHashes(process.env.SECUREBANK_INVITE_HASHES);
const prisma = new PrismaClient({ datasources: { db: { url: connection.prismaUrl } } });
const app = express();
const pool = new Pool(connection.pool);
app.set('trust proxy', process.env.VERCEL === '1' ? 1 : false);
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"], baseUri: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"], objectSrc: ["'none'"],
  scriptSrc: ["'self'"], styleSrc: ["'self'"], imgSrc: ["'self'", 'data:'], fontSrc: ["'self'", 'data:'], connectSrc: ["'self'"], upgradeInsecureRequests: prod ? [] : null,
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
app.use('/api', (req, res, next) => {
  const requestId = randomUUID();
  res.locals.requestId = requestId;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('X-Request-Id', requestId);
  const isFolderUpload = req.method === 'POST'
    && /^\/folders\/[A-Za-z0-9_-]{1,40}\/documents$/.test(req.path)
    && Boolean(req.is('application/octet-stream'));
  if (classifyApiMethod(req.method, Boolean(req.is('application/json')), isFolderUpload) === 'reject') {
    return res.status(415).json({ error: 'Un corps JSON est requis.' });
  }
  next();
});
app.get('/api/health', (_req,res)=>{res.json({status:'ok'});});
const edgeBudget=rateLimit({windowMs:60_000,limit:120,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Veuillez réessayer dans un instant.'}});
app.use('/api',edgeBudget);
app.get('/api/ready', asyncRoute(async(req,res)=>{
  const value=req.get('Authorization');
  const token=value?.startsWith('Bearer ')?value.slice(7):undefined;
  if(!csrfMatches(token, process.env.SECUREBANK_READINESS_TOKEN))return res.sendStatus(404);
  await prisma.$queryRaw`SELECT 1`;
  res.json({status:'ready'});
}));
app.use(express.json({ limit: '20kb', type: 'application/json' }));
const PgStore = PgSession(session);
const cookieOptions = { httpOnly: true, secure: prod, sameSite: 'lax' as const, path: '/' };
app.use(session({ name: 'sb.sid', store: new PgStore({ pool, createTableIfMissing: false }), secret: sessionSecret, resave: false, saveUninitialized: false, cookie: { ...cookieOptions, maxAge: 8 * 60 * 60 * 1000 } }));
const apiLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false, store: new PgRateLimitStore(prisma, 'api') });
const registerLimit=rateLimit({windowMs:15*60_000,limit:20,standardHeaders:'draft-8',legacyHeaders:false,store:new PgRateLimitStore(prisma,'register-ip'),message:{error:'Réessayez plus tard.'}});
const loginLimit=rateLimit({windowMs:15*60_000,limit:60,standardHeaders:'draft-8',legacyHeaders:false,store:new PgRateLimitStore(prisma,'login-ip'),message:{error:'Réessayez plus tard.'}});
const accountLoginKey=(req:express.Request)=>identifierDigest(req.body.email,sessionSecret);
const accountShortLimit=rateLimit({windowMs:2*60_000,limit:5,standardHeaders:'draft-8',legacyHeaders:false,keyGenerator:accountLoginKey,store:new PgRateLimitStore(prisma,'login-account-short'),message:{error:'Réessayez plus tard.'}});
const accountLongLimit=rateLimit({windowMs:15*60_000,limit:12,standardHeaders:'draft-8',legacyHeaders:false,keyGenerator:accountLoginKey,store:new PgRateLimitStore(prisma,'login-account-long'),message:{error:'Réessayez plus tard.'}});
const transferLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, store: new PgRateLimitStore(prisma, 'transfers') });
const folderUploadLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 15, standardHeaders: 'draft-8', legacyHeaders: false, store: new PgRateLimitStore(prisma, 'folder_uploads') });
app.use('/api', apiLimit);
type SafeUser = { id: string; firstName: string; lastName: string; email: string; role: string };
declare module 'express-session' { interface SessionData { userId?: string; csrfToken?: string; sessionVersion?: number; mfaBinding?: string; issuedAt?: number } }
function asyncRoute(fn: (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<unknown>) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => Promise.resolve(fn(req,res,next)).catch(next);
}
async function signedIn(req: express.Request): Promise<SafeUser | null> {
  if (!req.session.userId) return null;
  const user = await prisma.user.findUnique({ where: { id: req.session.userId }, select:{id:true,firstName:true,lastName:true,email:true,role:true,status:true,sessionVersion:true} });
  if (!user || user.status !== 'ACTIVE') return null;
  const currentMfaKey=privilegedSecrets.get(user.email);
  const verifiedMfa=Boolean(currentMfaKey && req.session.mfaBinding === identifierDigest('mfa-binding:'+currentMfaKey,sessionSecret));
  if(!sessionStillValid(req.session.sessionVersion,user.sessionVersion,user.role,verifiedMfa) || !sessionAgeAllowed(req.session.issuedAt,user.role))return null;
  return { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, role: user.role };
}
const units = (x: bigint) => Number(x);
const cleanText = (min: number, max: number) => z.string().trim().min(min).max(max).refine((value) => !/[\u0000-\u001f\u007f]/.test(value), 'Caractères de contrôle interdits.');
const auth = asyncRoute(async (req,res,next) => {
 const user = await signedIn(req); if (!user) return res.status(401).json({ error: 'Veuillez vous connecter.' });
 if (req.method !== 'GET' && req.method !== 'HEAD') {
  const token=req.get('X-CSRF-Token'); if (!csrfMatches(token, req.session.csrfToken)) return res.status(403).json({error:'Session de sécurité expirée. Rechargez la page.'});
 }
 (req as any).user = user; res.locals.user = user; next();
});
app.get('/api/auth/me', asyncRoute(async (req,res) => { const user=await signedIn(req); if(user&&!req.session.csrfToken)req.session.csrfToken=randomBytes(32).toString('hex'); res.json({ user, csrfToken:user?req.session.csrfToken:null }); }));
const registerSchema = z.object({
  firstName: cleanText(1, 60),
  lastName: cleanText(1, 60),
  email: z.email().max(254).transform(email => email.trim().toLowerCase()),
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
  inviteCode: z.string().max(128).default(''),
});
app.post('/api/auth/register', registerLimit, asyncRoute(async(req,res)=>{
  const parsed=registerSchema.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Veuillez vérifier les informations saisies.'});
  const input=parsed.data;
  const passwordCheck=validatePasswordStrict(input.password,{email:input.email,firstName:input.firstName,lastName:input.lastName});
  if(!passwordCheck.ok)return res.status(400).json({error:passwordCheck.message});
  if(inviteMatches(invitations,input.email,input.inviteCode)) {
    const passwordHash=await argon2.hash(input.password,{type:argon2.argon2id,memoryCost:19456,timeCost:2,parallelism:1});
    await prisma.$transaction(async tx=>{
      // Let PostgreSQL supply role, status and balances; the runtime role cannot insert those columns.
      const [user]=await tx.$queryRaw<Array<{id:string}>>`
        INSERT INTO "User" ("id","firstName","lastName","email","passwordHash")
        VALUES (${randomUUID()},${input.firstName},${input.lastName},${input.email},${passwordHash})
        ON CONFLICT ("email") DO NOTHING RETURNING "id"
      `;
      if(user)await tx.$executeRaw`
        INSERT INTO "Account" ("id","ownerId","accountNumber")
        VALUES (${randomUUID()},${user.id},${randomBytes(8).toString('hex').toUpperCase()})
      `;
    });
  }
  res.status(202).json({message:'Si votre invitation est valide, vous pouvez maintenant vous connecter.'});
}));
const loginSchema=z.object({email:z.email().max(254).transform(email=>email.trim().toLowerCase()),password:z.string().min(1).max(128),mfaCode:z.string().max(12).optional()});
app.post('/api/auth/login', loginLimit, (req,res,next)=>{
  const parsed=loginSchema.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Veuillez vérifier les informations saisies.'});
  req.body=parsed.data;next();
}, accountShortLimit, accountLongLimit, asyncRoute(async(req,res)=>{
 const input=req.body as z.infer<typeof loginSchema>; const email=input.email; const user=await prisma.user.findUnique({where:{email}});
 const valid=await checkPassword(argon2.verify,user?.passwordHash,input.password);
 let authorized=Boolean(user && valid && user.status==='ACTIVE');
 let mfa=false;
 if(user && authorized && requiresMfa(user.role)) {
   const step=matchTotpStep(privilegedSecrets.get(email),input.mfaCode);
   const accepted=step===null?null:await prisma.user.updateMany({
     where:{id:user.id,sessionVersion:user.sessionVersion,status:'ACTIVE',lastMfaStep:{lt:step}},
     data:{lastMfaStep:step},
   });
   mfa=accepted?.count===1;
   authorized=mfa;
 }
 await prisma.loginAttempt.create({data:{identifierHash:identifierDigest(email,sessionSecret),successful:authorized}});
 if(!user || !authorized) {
   console.warn(JSON.stringify({event:'login_denied',requestId:res.locals.requestId}));
   await recordAuthAlert().catch(()=>console.error(JSON.stringify({event:'alert_store_failed',requestId:res.locals.requestId})));
   return res.status(401).json({error:'Adresse e-mail ou mot de passe incorrect.'});
 }
 await new Promise<void>((resolve,reject)=>req.session.regenerate(e=>e?reject(e):resolve())); req.session.userId=user.id; req.session.sessionVersion=user.sessionVersion; req.session.issuedAt=Date.now(); if(mfa)req.session.mfaBinding=identifierDigest('mfa-binding:'+privilegedSecrets.get(email),sessionSecret); req.session.csrfToken=randomBytes(32).toString('hex');
 res.json({user:{id:user.id,firstName:user.firstName,lastName:user.lastName,email:user.email,role:user.role},csrfToken:req.session.csrfToken});
}));
const alertWindow=15*60_000;
async function recordAuthAlert(now=Date.now()){
  const bucket=Math.floor(now/alertWindow);
  const failures=await prisma.loginAttempt.count({where:{successful:false,createdAt:{gte:new Date(bucket*alertWindow)}}});
  if(failures<5)return;
  const result=await prisma.securityEvent.createMany({data:[{
    id:`auth-failures:${bucket}`,eventType:'AUTH_FAILURE_BURST',severity:'WARNING',
    description:'Au moins cinq connexions refusées au cours de la même fenêtre de 15 minutes.',
  }],skipDuplicates:true});
  if(result.count)console.warn(JSON.stringify({event:'AUTH_FAILURE_BURST',bucket,failures}));
}
app.post('/api/auth/logout', auth, asyncRoute(async (req,res) => { await revokeSession(req.session); res.clearCookie('sb.sid',cookieOptions); res.status(204).end(); }));
app.post('/api/auth/logout-all', auth, asyncRoute(async(req,res)=>{
  const user=res.locals.user as SafeUser;
  await prisma.user.update({where:{id:user.id},data:{sessionVersion:{increment:1}}});
  await revokeSession(req.session).catch(()=>console.error(JSON.stringify({event:'session_cleanup_failed',requestId:res.locals.requestId})));
  res.clearCookie('sb.sid',cookieOptions);
  res.sendStatus(204);
}));
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH),
  newPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH),
  mfaCode: z.string().max(12).optional(),
});
app.post('/api/auth/password', loginLimit, auth, asyncRoute(async (req, res) => {
  const sessionUser = res.locals.user as SafeUser;
  const input = changePasswordSchema.parse(req.body);
  if (input.newPassword === input.currentPassword) {
    return res.status(400).json({ error: 'Le nouveau mot de passe doit être différent de l’actuel.' });
  }
  const pwCheck = validatePasswordStrict(input.newPassword, {
    email: sessionUser.email,
    firstName: sessionUser.firstName,
    lastName: sessionUser.lastName,
  });
  if (!pwCheck.ok) return res.status(400).json({ error: pwCheck.message });
  const dbUser = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: { id: true, email: true, role: true, status: true, sessionVersion: true, passwordHash: true },
  });
  if (!dbUser || dbUser.status !== 'ACTIVE') return res.status(401).json({ error: 'Veuillez vous connecter.' });
  const validCurrent = await checkPassword(argon2.verify, dbUser.passwordHash, input.currentPassword);
  if (!validCurrent) return res.status(401).json({ error: 'Mot de passe actuel incorrect.' });
  let verifiedMfaBinding: string | undefined;
  if (requiresMfa(dbUser.role)) {
    const step = matchTotpStep(privilegedSecrets.get(dbUser.email), input.mfaCode);
    const accepted = step === null ? null : await prisma.user.updateMany({
      where: { id: dbUser.id, sessionVersion: dbUser.sessionVersion, status: 'ACTIVE', lastMfaStep: { lt: step } },
      data: { lastMfaStep: step },
    });
    if (accepted?.count !== 1) return res.status(401).json({ error: 'Code de sécurité (MFA) invalide ou déjà utilisé.' });
    verifiedMfaBinding = identifierDigest('mfa-binding:' + privilegedSecrets.get(dbUser.email), sessionSecret);
  }
  const newHash = await argon2.hash(input.newPassword, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.user.update({
      where: { id: dbUser.id },
      data: { passwordHash: newHash, sessionVersion: { increment: 1 } },
      select: { sessionVersion: true },
    });
    await tx.auditLog.create({
      data: {
        actorId: dbUser.id,
        action: 'PASSWORD_CHANGED',
        resourceType: 'User',
        resourceId: dbUser.id,
        result: 'SUCCESS',
        metadata: { requestId: res.locals.requestId },
      },
    });
    return next;
  });
  await new Promise<void>((resolve, reject) => req.session.regenerate(e => e ? reject(e) : resolve()));
  req.session.userId = dbUser.id;
  req.session.sessionVersion = updated.sessionVersion;
  req.session.issuedAt = Date.now();
  if (verifiedMfaBinding) req.session.mfaBinding = verifiedMfaBinding;
  req.session.csrfToken = randomBytes(32).toString('hex');
  res.json({
    csrfToken: req.session.csrfToken,
    message: 'Mot de passe mis à jour. Toutes vos autres sessions ont été déconnectées.',
  });
}));
app.get('/api/dashboard', auth, asyncRoute(async (req,res) => {
 const user=(req as any).user as SafeUser;
 const accounts=await prisma.account.findMany({where:{ownerId:user.id},select:{id:true,accountNumber:true,accountType:true,currency:true,balance:true,status:true}});
 const ids=accounts.map(a=>a.id); const tx=await prisma.transaction.findMany({where:{OR:[{sourceAccountId:{in:ids}},{destinationAccountId:{in:ids}}],status:'COMPLETED'},select:{id:true,reference:true,amount:true,currency:true,description:true,createdAt:true,sourceAccountId:true,sourceAccount:{select:{owner:{select:{firstName:true,lastName:true}}}},destinationAccount:{select:{owner:{select:{firstName:true,lastName:true}}}}},orderBy:{createdAt:'desc'},take:50});
 res.json({user,accounts:accounts.map(a=>({...a,accountNumber:a.accountNumber,balance:units(a.balance),maskedNumber:`•••• ${a.accountNumber.slice(-4)}`})),transactions:tx.map(t=>({id:t.id,reference:t.reference,amount:units(t.amount),currency:t.currency,description:t.description,createdAt:t.createdAt.toISOString(),type:ids.includes(t.sourceAccountId)?'SENT':'RECEIVED',counterparty:ids.includes(t.sourceAccountId)?`${t.destinationAccount.owner.firstName} ${t.destinationAccount.owner.lastName}`:`${t.sourceAccount.owner.firstName} ${t.sourceAccount.owner.lastName}`}))});
}));
const safeResourceId = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);
const folderInput = z.object({ name: cleanText(2, 80), email: z.union([z.email().max(254), z.literal('')]).optional() });
const ALLOWED_MIME_EXTENSIONS: Record<string, RegExp> = {
  'application/pdf': /\.pdf$/i,
  'image/png': /\.png$/i,
  'image/jpeg': /\.jpe?g$/i,
};
const safeDocumentName = (input: string, contentType: string) => {
  const name = input.normalize('NFKC').replace(/[\\/\r\n\u0000-\u001f\u007f]/g, '').trim().replace(/^\.+/, '').slice(0, 100);
  const pattern = ALLOWED_MIME_EXTENSIONS[contentType];
  return name && pattern && pattern.test(name) ? name : null;
};
app.get('/api/folders', auth, asyncRoute(async (req,res) => {
 const user=(req as any).user as SafeUser;
 const folders=await prisma.personFolder.findMany({where:{ownerId:user.id},orderBy:{updatedAt:'desc'},select:{id:true,name:true,email:true,createdAt:true,documents:{orderBy:{uploadedAt:'desc'},select:{id:true,fileName:true,contentType:true,size:true,uploadedAt:true}}}});
 res.json({folders});
}));
app.post('/api/folders', auth, asyncRoute(async (req,res) => {
 const user=(req as any).user as SafeUser; const input=folderInput.parse(req.body);
 const folder = await prisma.$transaction(async (tx) => {
   await tx.$executeRaw`SELECT "id" FROM "User" WHERE "id"=${user.id} FOR UPDATE`;
   const count = await tx.personFolder.count({ where: { ownerId: user.id } });
   if (count >= 100) throw new Error('FOLDER_LIMIT');
   const created = await tx.personFolder.create({
     data: { ownerId: user.id, name: input.name, email: input.email || null },
     select: { id: true, name: true, email: true, createdAt: true },
   });
   await tx.auditLog.create({
     data: { actorId: user.id, action: 'FOLDER_CREATED', resourceType: 'PersonFolder', resourceId: created.id, result: 'SUCCESS', metadata: { requestId: res.locals.requestId } },
   });
   return created;
 }).catch((err) => {
   if (err instanceof Error && err.message === 'FOLDER_LIMIT') return null;
   throw err;
 });
 if (!folder) return res.status(409).json({ error: 'La limite de dossiers de démonstration est atteinte.' });
 res.status(201).json({folder});
}));
app.delete('/api/folders/:folderId', auth, asyncRoute(async (req, res) => {
 const user = (req as any).user as SafeUser;
 const folderId = safeResourceId.parse(Array.isArray(req.params.folderId) ? req.params.folderId[0] : req.params.folderId);
 const deleted = await prisma.$transaction(async (tx) => {
   const folder = await tx.personFolder.findFirst({ where: { id: folderId, ownerId: user.id }, select: { id: true } });
   if (!folder) return false;
   await tx.personFolder.delete({ where: { id: folder.id } });
   await tx.auditLog.create({
     data: { actorId: user.id, action: 'FOLDER_DELETED', resourceType: 'PersonFolder', resourceId: folder.id, result: 'SUCCESS', metadata: { requestId: res.locals.requestId } },
   });
   return true;
 });
 if (!deleted) return res.status(404).json({ error: 'Dossier introuvable.' });
 res.sendStatus(204);
}));
app.post('/api/folders/:folderId/documents', folderUploadLimit, auth, express.raw({type:'application/octet-stream',limit:'1mb'}), asyncRoute(async (req,res) => {
 const user=(req as any).user as SafeUser; const folderParam=req.params.folderId; const folderId=safeResourceId.parse(Array.isArray(folderParam)?folderParam[0]:folderParam);
 const body=Buffer.isBuffer(req.body)?req.body:Buffer.alloc(0); if(body.length<8)return res.status(400).json({error:'Fichier vide ou invalide.'});
 const contentType=req.get('X-File-Type')||''; let suppliedName=req.get('X-File-Name')||''; try{suppliedName=decodeURIComponent(suppliedName)}catch{return res.status(400).json({error:'Nom de fichier invalide.'})} const fileName=safeDocumentName(suppliedName, contentType);
 const validPdf=contentType==='application/pdf'&&body.subarray(0,5).toString()==='%PDF-';
 const validPng=contentType==='image/png'&&body.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 const validJpeg=contentType==='image/jpeg'&&body[0]===255&&body[1]===216&&body[2]===255;
 if(!fileName||!(validPdf||validPng||validJpeg))return res.status(400).json({error:'Seuls les PDF, PNG et JPEG valides dont l’extension correspond au format sont acceptés.'});
 const outcome = await prisma.$transaction(async (tx) => {
   await tx.$executeRaw`SELECT "id" FROM "User" WHERE "id"=${user.id} FOR UPDATE`;
   const folder = await tx.personFolder.findFirst({ where: { id: folderId, ownerId: user.id }, select: { id: true } });
   if (!folder) return { status: 404 as const, error: 'Dossier introuvable.' };
   const [folderCount, totalCount, total] = await Promise.all([
     tx.folderDocument.count({ where: { folderId } }),
     tx.folderDocument.count({ where: { folder: { ownerId: user.id } } }),
     tx.folderDocument.aggregate({ where: { folder: { ownerId: user.id } }, _sum: { size: true } }),
   ]);
   if (folderCount >= 20 || totalCount >= 200) return { status: 409 as const, error: 'Ce dossier a atteint sa limite de fichiers.' };
   if ((total._sum.size || 0) + body.length > 25 * 1024 * 1024) return { status: 413 as const, error: 'Le quota de stockage de démonstration de votre compte est atteint.' };
   const document = await tx.folderDocument.create({
     data: { folderId, fileName, contentType, size: body.length, data: new Uint8Array(body) },
     select: { id: true, fileName: true, contentType: true, size: true, uploadedAt: true },
   });
   await tx.personFolder.update({ where: { id: folderId }, data: { updatedAt: new Date() } });
   await tx.auditLog.create({
     data: { actorId: user.id, action: 'DOCUMENT_UPLOADED', resourceType: 'FolderDocument', resourceId: document.id, result: 'SUCCESS', metadata: { folderId, size: body.length, contentType } },
   });
   return { status: 201 as const, document };
 });
 if (outcome.status !== 201) return res.status(outcome.status).json({ error: outcome.error });
 res.status(201).json({document: outcome.document});
}));
app.get('/api/folders/:folderId/documents/:documentId', auth, asyncRoute(async (req,res) => {
 const user=(req as any).user as SafeUser;
 const folderId=safeResourceId.parse(Array.isArray(req.params.folderId)?req.params.folderId[0]:req.params.folderId);
 const documentId=safeResourceId.parse(Array.isArray(req.params.documentId)?req.params.documentId[0]:req.params.documentId);
 const document=await prisma.folderDocument.findFirst({where:{id:documentId,folderId,folder:{ownerId:user.id}}}); if(!document)return res.status(404).json({error:'Fichier introuvable.'});
 await prisma.auditLog.create({data:{actorId:user.id,action:'DOCUMENT_DOWNLOADED',resourceType:'FolderDocument',resourceId:document.id,result:'SUCCESS',metadata:{folderId}}});
 const fallbackName = document.fileName.replace(/[^\w. -]/g, '_');
 res.setHeader('Content-Type',document.contentType);
 res.setHeader('Content-Length',String(document.size));
 res.setHeader('Content-Disposition',`attachment; filename="${fallbackName}"; filename*=UTF-8''${encodeURIComponent(document.fileName)}`);
 res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");
 res.setHeader('Cross-Origin-Resource-Policy','same-origin');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','private, no-store');
 res.end(document.data);
}));
app.delete('/api/folders/:folderId/documents/:documentId', auth, asyncRoute(async (req, res) => {
 const user = (req as any).user as SafeUser;
 const folderId = safeResourceId.parse(Array.isArray(req.params.folderId) ? req.params.folderId[0] : req.params.folderId);
 const documentId = safeResourceId.parse(Array.isArray(req.params.documentId) ? req.params.documentId[0] : req.params.documentId);
 const deleted = await prisma.$transaction(async (tx) => {
   const document = await tx.folderDocument.findFirst({ where: { id: documentId, folderId, folder: { ownerId: user.id } }, select: { id: true } });
   if (!document) return false;
   await tx.folderDocument.delete({ where: { id: document.id } });
   await tx.personFolder.update({ where: { id: folderId }, data: { updatedAt: new Date() } });
   await tx.auditLog.create({
     data: { actorId: user.id, action: 'DOCUMENT_DELETED', resourceType: 'FolderDocument', resourceId: document.id, result: 'SUCCESS', metadata: { folderId, requestId: res.locals.requestId } },
   });
   return true;
 });
 if (!deleted) return res.status(404).json({ error: 'Fichier introuvable.' });
 res.sendStatus(204);
}));
app.post('/api/transfers', transferLimit, auth, asyncRoute(async(req,res)=>{
 const user=(req as any).user as SafeUser; const body=z.object({sourceAccountId:cleanText(1,80),destinationAccountNumber:cleanText(4,40).transform((accountNumber)=>accountNumber.toUpperCase()),amount:z.number().int().positive().max(1000000000),description:cleanText(0,140).optional()}).parse(req.body);
 const idem=req.header('Idempotency-Key'); if(!idem || idem.length<16 || idem.length>100) return res.status(400).json({error:'Clé de requête manquante. Réessayez.'});
 const amount=parseWholeAmount(body.amount); const requestHash=createHash('sha256').update(JSON.stringify({...body,amount:amount.toString()})).digest('hex');
 try {
 const result=await prisma.$transaction(async tx=>{
  // Serialize transfers with account suspension and global logout.
  const [actor]=await tx.$queryRaw<Array<{sessionVersion:number;status:string;role:string}>>`
    SELECT "sessionVersion","status","role" FROM "User" WHERE "id"=${user.id} FOR UPDATE
  `;
  if(!actor || actor.status!=='ACTIVE' || actor.sessionVersion!==req.session.sessionVersion ||
     actor.role!==user.role || !sessionAgeAllowed(req.session.issuedAt,actor.role))throw new Error('SESSION_REVOKED');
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
 } catch(e){const message=e instanceof Error?e.message:''; if(message==='SESSION_REVOKED')return res.status(401).json({error:'Reconnectez-vous avant de continuer.'}); if(message==='IDEMPOTENCY_CONFLICT')return res.status(409).json({error:'Cette requête a déjà été utilisée avec des données différentes.'}); if(message==='ACCOUNT_INVALID'||message==='CURRENCY_INVALID')return res.status(400).json({error:'Les informations du virement ne sont pas valides.'}); if(message==='INSUFFICIENT_FUNDS')return res.status(400).json({error:'Solde insuffisant pour effectuer ce virement.'}); if(message==='BALANCE_LIMIT')return res.status(400).json({error:'Le solde du compte destinataire dépasse la limite de démonstration.'}); if(e instanceof Prisma.PrismaClientKnownRequestError && (['P2002','P2034'].includes(e.code) || (e.code==='P2010' && ['40001','40P01'].includes(String(e.meta?.code))))){
     if(!await signedIn(req))return res.status(401).json({error:'Reconnectez-vous avant de continuer.'});
     const existing=await prisma.transaction.findUnique({where:{initiatedById_idempotencyKey:{initiatedById:user.id,idempotencyKey:idem}}});
     if(existing && existing.requestHash===requestHash)return res.status(200).json({id:existing.id,reference:existing.reference,status:existing.status});
     if(existing)return res.status(409).json({error:'Cette requête a déjà été utilisée avec des données différentes.'});
     return res.status(409).json({error:'Virement non confirmé. Réessayez la même opération.'});
   } throw e; }
}));
const auditOverview=asyncRoute(async(_req,res,next)=>{
  const user=res.locals.user as SafeUser;
  const allowed=['ADMIN','SUPER_ADMIN','SECURITY_ANALYST'].includes(user.role);
  await prisma.auditLog.create({data:{
    actorId:user.id,action:'ADMIN_OVERVIEW_ACCESS',resourceType:'AdminOverview',
    result:allowed?'SUCCESS':'DENIED',metadata:{requestId:res.locals.requestId},
  }});
  if(!allowed)return res.status(403).json({error:'Accès réservé.'});
  next();
});
app.get('/api/admin/overview',auth,auditOverview,asyncRoute(async(_req,res)=>{
  const [users,accounts,transfers,securityAlerts]=await Promise.all([
    prisma.user.count(),prisma.account.count(),prisma.transaction.count(),
    prisma.securityEvent.count({where:{eventType:'AUTH_FAILURE_BURST',createdAt:{gte:new Date(Date.now()-86400_000)}}}),
  ]);
  res.json({users,accounts,transfers,securityAlerts});
}));
app.use((req:express.Request,res:express.Response)=>{res.status(404).json({error:'Ressource introuvable.'});});
app.use((err:unknown,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{
 if(err instanceof z.ZodError)return res.status(400).json({error:'Veuillez vérifier les informations saisies.'});
 const parserError = err as { type?: string; status?: number };
 if (parserError?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Corps de requête JSON invalide.' });
 if (parserError?.type === 'entity.too.large') return res.status(413).json({ error: 'Corps de requête trop volumineux.' });
 const code = err instanceof Prisma.PrismaClientKnownRequestError || err instanceof Prisma.PrismaClientInitializationError
   ? ('code' in err ? err.code : err.errorCode) : undefined;
 console.error(JSON.stringify({event:'request_error',requestId:res.locals.requestId,code:code ?? 'internal'}));
 if(res.headersSent)return _next(err);
 if(code && ['P1001','P1002','P1017','P2024'].includes(code))return res.status(503).json({error:'Service temporairement indisponible.',reference:res.locals.requestId});
 res.status(500).json({error:'Une erreur est survenue. Réessayez plus tard.',reference:res.locals.requestId});
});
export default app;
export async function closeApiConnections() { await Promise.all([prisma.$disconnect(),pool.end()]); }
if (!process.env.VERCEL && process.env.SECUREBANK_NO_LISTEN!=='1') {
 const port=Number(process.env.PORT||4000);app.listen(port,()=>console.log(`SecureBank API listening on ${port}`));
}
