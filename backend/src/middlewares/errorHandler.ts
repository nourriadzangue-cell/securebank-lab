import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/environment.js';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof AppError) {
    logger.warn(`[API] Erreur opérationnelle ${err.statusCode}: ${err.message}`, {
      path: req.path,
      method: req.method,
      ip: req.ip,
      statusCode: err.statusCode,
      details: (err as any).details,
    });

    return res.status(err.statusCode).json({
      success: false,
      error: {
        message: err.message,
        statusCode: err.statusCode,
        details: (err as any).details || null,
      },
    });
  }

  // Programmer or unknown unexpected error
  logger.error(`[API] Erreur interne inattendue: ${err.message}`, {
    path: req.path,
    method: req.method,
    ip: req.ip,
    stack: env.NODE_ENV === 'development' ? err.stack : undefined,
  });

  return res.status(500).json({
    success: false,
    error: {
      message: env.NODE_ENV === 'production' 
        ? 'Une erreur interne est survenue sur le serveur' 
        : err.message,
      statusCode: 500,
    },
  });
}
