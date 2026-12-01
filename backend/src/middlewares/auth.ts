import { Request, Response, NextFunction } from 'express';
import { SeverityLevel } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { env } from '../config/environment.js';
import { hashToken } from '../utils/crypto.js';
import { AuthenticationError, ForbiddenError } from '../utils/errors.js';
import {
  PermissionKey,
  RoleName,
  hasAllPermissions,
  hasAnyPermission,
  resolvePermissions,
} from '../modules/security/rbac.js';
import {
  recordAuditLog,
  recordSecurityEvent,
} from '../modules/security/security.service.js';

/**
 * Authenticates the request using the server-side session stored in PostgreSQL.
 * Never trusts client-supplied roles or user identifiers.
 */
export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawToken = req.cookies?.[env.SESSION_COOKIE_NAME];
    if (!rawToken || typeof rawToken !== 'string') {
      next(new AuthenticationError('Authentification requise'));
      return;
    }

    const sessionHash = hashToken(rawToken);
    const session = await prisma.session.findUnique({
      where: { sessionHash },
      include: {
        user: {
          include: {
            roles: {
              include: {
                role: {
                  include: {
                    permissions: {
                      include: { permission: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!session || session.revokedAt !== null || session.expiresAt <= new Date()) {
      next(new AuthenticationError('Session invalide ou expirée'));
      return;
    }

    if (session.user.status !== 'ACTIVE') {
      await recordSecurityEvent({
        userId: session.user.id,
        eventType: 'INACTIVE_ACCOUNT_ACCESS_ATTEMPT',
        severity: SeverityLevel.MEDIUM,
        description: `Tentative d'accès avec un compte au statut ${session.user.status}`,
        ipAddress: req.ip ?? null,
        metadata: { path: req.path, method: req.method },
      });
      next(new ForbiddenError('Compte inactif ou suspendu'));
      return;
    }

    const roleNames = session.user.roles.map((ur) => ur.role.name);
    const explicitPermissions = session.user.roles.flatMap((ur) =>
      ur.role.permissions.map((rp) => rp.permission.key)
    );

    req.auth = {
      userId: session.user.id,
      sessionId: session.id,
      email: session.user.email,
      firstName: session.user.firstName,
      lastName: session.user.lastName,
      status: session.user.status,
      roles: roleNames,
      permissions: resolvePermissions(roleNames, explicitPermissions),
    };

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Enforces that the authenticated user holds ALL required granular permissions.
 */
export function requirePermission(...required: PermissionKey[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      next(new AuthenticationError('Authentification requise'));
      return;
    }

    if (!hasAllPermissions(req.auth.permissions, required)) {
      await Promise.all([
        recordAuditLog({
          actorId: req.auth.userId,
          action: 'ACCESS_DENIED',
          resourceType: 'ROUTE',
          resourceId: `${req.method} ${req.path}`,
          result: 'DENIED',
          metadata: { requiredPermissions: required },
          ipAddress: req.ip ?? null,
          userAgent: req.get('User-Agent') ?? null,
        }),
        recordSecurityEvent({
          userId: req.auth.userId,
          eventType: 'PERMISSION_DENIED',
          severity: SeverityLevel.MEDIUM,
          description: `Accès refusé sur ${req.method} ${req.path} (permissions manquantes)`,
          ipAddress: req.ip ?? null,
          metadata: { requiredPermissions: required },
        }),
      ]);

      next(new ForbiddenError('Accès refusé : permissions insuffisantes'));
      return;
    }

    next();
  };
}

/**
 * Enforces that the authenticated user holds AT LEAST ONE of the required permissions.
 */
export function requireAnyPermission(...required: PermissionKey[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      next(new AuthenticationError('Authentification requise'));
      return;
    }

    if (!hasAnyPermission(req.auth.permissions, required)) {
      await recordSecurityEvent({
        userId: req.auth.userId,
        eventType: 'PERMISSION_DENIED',
        severity: SeverityLevel.MEDIUM,
        description: `Accès refusé sur ${req.method} ${req.path}`,
        ipAddress: req.ip ?? null,
        metadata: { requiredAnyPermissions: required },
      });
      next(new ForbiddenError('Accès refusé : permissions insuffisantes'));
      return;
    }

    next();
  };
}

/**
 * Enforces that the authenticated user possesses at least one of the listed roles.
 */
export function requireRole(...allowedRoles: RoleName[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      next(new AuthenticationError('Authentification requise'));
      return;
    }

    const matches = req.auth.roles.some((role) =>
      allowedRoles.includes(role as RoleName)
    );

    if (!matches) {
      await recordSecurityEvent({
        userId: req.auth.userId,
        eventType: 'ROLE_ACCESS_DENIED',
        severity: SeverityLevel.HIGH,
        description: `Tentative d'accès à une route réservée (${allowedRoles.join(', ')})`,
        ipAddress: req.ip ?? null,
        metadata: { path: req.path, userRoles: req.auth.roles },
      });
      next(new ForbiddenError('Accès refusé : rôle insuffisant'));
      return;
    }

    next();
  };
}

/**
 * Verifies resource ownership (anti-BOLA/IDOR guard).
 * Allows access only if the authenticated user owns the resource or holds the optional bypass permission.
 */
export async function assertResourceOwnership(
  req: Request,
  resourceOwnerId: string,
  adminBypassPermission?: PermissionKey
): Promise<void> {
  if (!req.auth) {
    throw new AuthenticationError('Authentification requise');
  }

  if (req.auth.userId === resourceOwnerId) {
    return;
  }

  if (adminBypassPermission && req.auth.permissions.has(adminBypassPermission)) {
    return;
  }

  await recordSecurityEvent({
    userId: req.auth.userId,
    eventType: 'IDOR_ATTEMPT',
    severity: SeverityLevel.HIGH,
    description: `Tentative d'accès à une ressource appartenant à un autre utilisateur`,
    ipAddress: req.ip ?? null,
    metadata: {
      path: req.path,
      method: req.method,
      targetOwnerId: resourceOwnerId,
    },
  });

  throw new ForbiddenError('Accès refusé : vous n\'êtes pas autorisé à accéder à cette ressource');
}
