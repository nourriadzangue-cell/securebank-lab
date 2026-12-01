import { Request, Response, NextFunction } from 'express';
import { SeverityLevel } from '@prisma/client';
import { env } from '../config/environment.js';
import { ForbiddenError } from '../utils/errors.js';
import { recordSecurityEvent } from '../modules/security/security.service.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function getAllowedOrigins(): string[] {
  return [env.CLIENT_URL, 'http://localhost:3000', 'http://127.0.0.1:3000'];
}

function extractOrigin(urlValue: string): string | null {
  try {
    return new URL(urlValue).origin;
  } catch {
    return null;
  }
}

/**
 * Protects cookie-authenticated state-changing endpoints against CSRF by validating
 * Origin/Referer against the trusted origin whitelist.
 */
export function csrfOriginProtection(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const hasSessionCookie = Boolean(req.cookies?.[env.SESSION_COOKIE_NAME]);
  if (!hasSessionCookie) {
    next();
    return;
  }

  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');
  const requestOrigin = originHeader
    ? extractOrigin(originHeader)
    : refererHeader
      ? extractOrigin(refererHeader)
      : null;

  const allowedOrigins = getAllowedOrigins();

  if (!requestOrigin || !allowedOrigins.includes(requestOrigin)) {
    void recordSecurityEvent({
      userId: req.auth?.userId ?? null,
      eventType: 'CSRF_ORIGIN_REJECTED',
      severity: SeverityLevel.HIGH,
      description: `Requête mutante bloquée par protection CSRF (${req.method} ${req.path})`,
      ipAddress: req.ip ?? null,
      metadata: {
        origin: originHeader ?? null,
        referer: refererHeader ?? null,
        path: req.path,
      },
    });
    next(new ForbiddenError('Requête rejetée par la protection CSRF'));
    return;
  }

  next();
}
