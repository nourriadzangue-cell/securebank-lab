import type { Request, Response, NextFunction } from 'express';
import { findValidSession, COOKIE_NAME } from '../modules/auth/session.service.js';
// À ajouter dans utils/errors.ts si absent :
//   export class UnauthorizedError extends AppError { constructor(message = 'Authentification requise') { super(message, 401); } }
// (adaptez à la signature réelle de votre AppError)
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token: unknown = req.cookies?.[COOKIE_NAME];
    if (typeof token !== 'string' || token.length < 20 || token.length > 100) {
      throw new UnauthorizedError();
    }
    const session = await findValidSession(token);
    if (!session) throw new UnauthorizedError();

    req.auth = { userId: session.user.id, sessionId: session.id, role: String(session.user.role) };
    next();
  } catch (error) {
    next(error);
  }
}

// Le rôle est relu en base à chaque requête : jamais pris dans le navigateur
export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      next(new ForbiddenError('Accès refusé'));
      return;
    }
    next();
  };
}
