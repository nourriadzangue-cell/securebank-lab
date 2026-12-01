import { SeverityLevel } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/environment.js';
import { hashIdentifier } from '../../utils/crypto.js';
import { logger, sanitizeData } from '../../utils/logger.js';

export interface AuditLogInput {
  actorId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  result: 'SUCCESS' | 'DENIED' | 'FAILURE';
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface SecurityEventInput {
  userId?: string | null;
  eventType: string;
  severity: SeverityLevel;
  description: string;
  ipAddress?: string | null;
  metadata?: Record<string, unknown>;
}

export interface LoginAttemptInput {
  identifier: string;
  ipAddress?: string | null;
  successful: boolean;
  failureReason?: string | null;
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  const cleanMetadata = input.metadata ? sanitizeData(input.metadata) : undefined;

  logger.info(`[AUDIT] ${input.action} on ${input.resourceType} -> ${input.result}`, {
    actorId: input.actorId ?? null,
    resourceId: input.resourceId ?? null,
    ipAddress: input.ipAddress ?? null,
  });

  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId ?? null,
        result: input.result,
        metadata: cleanMetadata,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      },
    });
  } catch (error: any) {
    logger.error('[AUDIT] Impossible d\'enregistrer le journal d\'audit en base', {
      action: input.action,
      error: error?.message,
    });
  }
}

export async function recordSecurityEvent(input: SecurityEventInput): Promise<void> {
  const cleanMetadata = input.metadata ? sanitizeData(input.metadata) : undefined;

  const logMethod =
    input.severity === SeverityLevel.CRITICAL || input.severity === SeverityLevel.HIGH
      ? logger.error.bind(logger)
      : logger.warn.bind(logger);

  logMethod(`[SECURITY_EVENT][${input.severity}] ${input.eventType}: ${input.description}`, {
    userId: input.userId ?? null,
    ipAddress: input.ipAddress ?? null,
    metadata: cleanMetadata,
  });

  try {
    await prisma.securityEvent.create({
      data: {
        userId: input.userId ?? null,
        eventType: input.eventType,
        severity: input.severity,
        description: input.description,
        ipAddress: input.ipAddress ?? null,
        metadata: cleanMetadata,
      },
    });
  } catch (error: any) {
    logger.error('[SECURITY_EVENT] Échec d\'enregistrement de l\'événement de sécurité', {
      eventType: input.eventType,
      error: error?.message,
    });
  }
}

export async function recordLoginAttempt(input: LoginAttemptInput): Promise<void> {
  const identifierHash = hashIdentifier(input.identifier, env.SESSION_SECRET);

  try {
    await prisma.loginAttempt.create({
      data: {
        identifierHash,
        ipAddress: input.ipAddress ?? null,
        successful: input.successful,
        failureReason: input.failureReason ?? null,
      },
    });

    if (!input.successful) {
      await detectSuspiciousLoginBurst(identifierHash, input.ipAddress ?? null);
    }
  } catch (error: any) {
    logger.error('[SURVEILLANCE] Échec d\'enregistrement de la tentative de connexion', {
      error: error?.message,
    });
  }
}

/**
 * Emits a HIGH severity SecurityEvent when repeated failed login attempts are detected.
 */
export async function detectSuspiciousLoginBurst(
  identifierHash: string,
  ipAddress: string | null,
  windowMinutes: number = 15,
  threshold: number = 5
): Promise<boolean> {
  const since = new Date(Date.now() - windowMinutes * 60 * 1000);
  const failedCount = await prisma.loginAttempt.count({
    where: {
      identifierHash,
      successful: false,
      createdAt: { gte: since },
    },
  });

  if (failedCount >= threshold) {
    await recordSecurityEvent({
      eventType: 'BRUTE_FORCE_SUSPECTED',
      severity: SeverityLevel.HIGH,
      description: `${failedCount} tentatives de connexion échouées détectées en ${windowMinutes} minutes`,
      ipAddress,
      metadata: { identifierHash, failedCount, windowMinutes },
    });
    return true;
  }

  return false;
}
