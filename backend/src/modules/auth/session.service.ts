import crypto from 'node:crypto';
import type { Response } from 'express';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/environment.js';

const isProd = env.NODE_ENV === 'production';

// Le préfixe __Host- impose Secure, Path=/ et aucun Domain : il n'est utilisé qu'en HTTPS
export const COOKIE_NAME = isProd ? `__Host-${env.SESSION_COOKIE_NAME}` : env.SESSION_COOKIE_NAME;

const IDLE_MS = 30 * 60 * 1000; // inactivité maximale : 30 minutes
const TOUCH_MS = 5 * 60 * 1000; // mise à jour de lastSeenAt au plus toutes les 5 minutes

const cookieBase = {
  httpOnly: true,
  secure: isProd,
  sameSite: 'strict' as const,
  path: '/',
};

// Seul le HACHAGE du jeton est stocké : une fuite de la base ne donne pas de session utilisable
const hashToken = (token: string): string =>
  crypto.createHash('sha256').update(token).digest('hex');

export async function createSession(
  userId: string,
  res: Response,
  meta: { ip?: string | null; userAgent?: string | null }
): Promise<void> {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = new Date();
  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(now.getTime() + env.SESSION_MAX_AGE_MS),
      lastSeenAt: now,
      ipAddress: meta.ip ? meta.ip.slice(0, 64) : null,
      userAgent: meta.userAgent ? meta.userAgent.slice(0, 200) : null,
    },
  });
  res.cookie(COOKIE_NAME, token, { ...cookieBase, maxAge: env.SESSION_MAX_AGE_MS });
}

export async function findValidSession(token: string) {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, role: true } } },
  });
  if (!session) return null;

  const now = Date.now();
  const expired = session.expiresAt.getTime() <= now;
  const idle = now - session.lastSeenAt.getTime() > IDLE_MS;
  if (expired || idle) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  if (now - session.lastSeenAt.getTime() > TOUCH_MS) {
    await prisma.session
      .update({ where: { id: session.id }, data: { lastSeenAt: new Date() } })
      .catch(() => undefined);
  }
  return session;
}

export async function destroySession(sessionId: string, res: Response): Promise<void> {
  await prisma.session.delete({ where: { id: sessionId } }).catch(() => undefined);
  res.clearCookie(COOKIE_NAME, cookieBase);
}

// À appeler après un changement de mot de passe ou une suspicion de compromission
export async function revokeAllSessions(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
}
