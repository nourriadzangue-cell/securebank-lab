import { Router, Request, Response, NextFunction } from 'express';
import { SeverityLevel, Prisma } from '@prisma/client';
import { hash, verify } from '@node-rs/argon2';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import { authRateLimiters } from '../../middlewares/rateLimiter.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { passwordSchema, passwordContainsIdentity } from '../../utils/passwordPolicy.js';
import { recordAuditLog, recordSecurityEvent } from '../security/security.service.js';
import { createSession, destroySession } from './session.service.js';
import { logger } from '../../utils/logger.js';

const authRouter = Router();

// argon2id (OWASP : m=19 Mio, t=2, p=1 minimum). Adaptez au CPU/mémoire de la fonction Vercel.
const ARGON = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

const FORBIDDEN_CHARS = /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/;
const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(150)
  .email('Adresse e-mail invalide')
  .refine((v) => !FORBIDDEN_CHARS.test(v), 'Adresse e-mail invalide');

const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Nom trop court')
      .max(100, 'Nom trop long')
      .refine((v) => !FORBIDDEN_CHARS.test(v), 'Nom : caractères non autorisés'),
    email,
    password: passwordSchema,
  })
  .strict()
  .superRefine((v, ctx) => {
    if (passwordContainsIdentity(v.password, v.email, v.name)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['password'],
        message: 'Le mot de passe ne doit pas contenir votre nom ou votre e-mail',
      });
    }
  });

// Pas de règle de complexité à la connexion : on ne la révèle pas et on ne bloque pas d'anciens comptes
const loginSchema = z.object({ email, password: z.string().min(1).max(128) }).strict();

// Même réponse que le compte existe déjà ou non : pas d'énumération d'e-mails
const REGISTER_RESPONSE = {
  success: true,
  message: 'Demande reçue. Vous pouvez maintenant vous connecter avec votre e-mail et votre mot de passe.',
};

let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hash('mot-de-passe-factice-Zz9!', ARGON));

async function safeVerify(storedHash: string, password: string): Promise<boolean> {
  try {
    return await verify(storedHash, password);
  } catch {
    return false;
  }
}

const meta = (req: Request) => ({
  ipAddress: req.ip ?? null,
  userAgent: (req.get('User-Agent') ?? '').slice(0, 200) || null,
});

authRouter.post(
  '/register',
  ...authRateLimiters,
  validateRequest({ body: registerSchema }),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name, email: mail, password } = req.body as z.infer<typeof registerSchema>;
      const passwordHash = await hash(password, ARGON); // même coût dans les deux cas (timing)

      const existing = await prisma.user.findUnique({ where: { email: mail }, select: { id: true } });
      if (!existing) {
        try {
          // TODO : reprenez ici la création du compte bancaire par défaut que fait votre code actuel
          // (dans une transaction avec la création de l'utilisateur).
          const user = await prisma.user.create({ data: { name, email: mail, passwordHash } });
          await recordAuditLog({
            actorId: user.id, action: 'USER_REGISTERED', resourceType: 'USER',
            resourceId: user.id, result: 'SUCCESS', metadata: {}, ...meta(req),
          });
        } catch (error) {
          // Course entre deux inscriptions identiques : on traite comme un doublon
          if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
        }
      } else {
        recordSecurityEvent({
          eventType: 'REGISTER_DUPLICATE_EMAIL', severity: SeverityLevel.LOW,
          description: 'Inscription avec une adresse déjà utilisée', ipAddress: req.ip ?? null,
        }).catch((e: unknown) => logger.error('Événement non enregistré', { error: e instanceof Error ? e.name : 'inconnue' }));
      }
      res.status(201).json(REGISTER_RESPONSE);
    } catch (error) {
      next(error);
    }
  }
);

authRouter.post(
  '/login',
  ...authRateLimiters,
  validateRequest({ body: loginSchema }),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email: mail, password } = req.body as z.infer<typeof loginSchema>;
      const user = await prisma.user.findUnique({
        where: { email: mail },
        select: { id: true, name: true, email: true, role: true, passwordHash: true },
      });

      // Utilisateur inconnu : on vérifie quand même un hachage factice (temps de réponse identique)
      const ok = await safeVerify(user?.passwordHash ?? (await getDummyHash()), password);

      if (!user || !ok) {
        await recordAuditLog({
          actorId: user?.id ?? null, action: 'LOGIN', resourceType: 'USER',
          resourceId: user?.id ?? null, result: 'FAILURE', metadata: {}, ...meta(req),
        });
        res.status(401).json({ success: false, error: { message: 'Identifiants invalides', statusCode: 401 } });
        return;
      }

      // Nouvelle session à chaque connexion (jeton neuf : pas de fixation de session)
      await createSession(user.id, res, { ip: req.ip ?? null, userAgent: req.get('User-Agent') ?? null });
      await recordAuditLog({
        actorId: user.id, action: 'LOGIN', resourceType: 'USER',
        resourceId: user.id, result: 'SUCCESS', metadata: {}, ...meta(req),
      });
      res.status(200).json({
        success: true,
        data: { user: { id: user.id, name: user.name, email: user.email, role: user.role } },
      });
    } catch (error) {
      next(error);
    }
  }
);

authRouter.post('/logout', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await destroySession(req.auth!.sessionId, res);
    await recordAuditLog({
      actorId: req.auth!.userId, action: 'LOGOUT', resourceType: 'USER',
      resourceId: req.auth!.userId, result: 'SUCCESS', metadata: {}, ...meta(req),
    });
    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
});

authRouter.get('/me', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.userId },
      select: { id: true, name: true, email: true, role: true },
    });
    res.status(200).json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
});

export { authRouter };
