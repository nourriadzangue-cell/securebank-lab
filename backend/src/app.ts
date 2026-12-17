import crypto from 'node:crypto';
import express, { Express, Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/environment.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { globalApiLimiter } from './middlewares/rateLimiter.js';
import { enforceJsonContentType } from './middlewares/contentType.js';
import { csrfOriginProtection } from './middlewares/csrf.js';
import { NotFoundError } from './utils/errors.js';
import { logger } from './utils/logger.js';
import { contactRouter } from './modules/public/contact.routes.js';

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');

  // 0. Identifiant unique de requête pour la traçabilité
  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId = crypto.randomUUID();
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    next();
  });

  // 1. En-têtes HTTP de sécurité stricts (OWASP)
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", env.CLIENT_URL],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );

  // 2. Configuration CORS restrictive
  const allowedOrigins = [env.CLIENT_URL, 'http://localhost:3000', 'http://127.0.0.1:3000'];
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (e.g. mobile apps or curl in dev)
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          logger.warn(`[CORS] Requête bloquée depuis une origine non autorisée: ${origin}`);
          callback(new Error('Non autorisé par la politique CORS'));
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Idempotency-Key'],
    })
  );

  // 3. Limitation du débit globale (DDoS & Brute Force protection)
  app.use('/api/', globalApiLimiter);

  // 4. Contrôle strict du type de contenu, parsers sécurisés et protection CSRF
  app.use(enforceJsonContentType);
  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: true, limit: '10kb' }));
  app.use(cookieParser(env.COOKIE_SECRET));
  app.use(csrfOriginProtection);

  // 5. Journalisation des requêtes API
  app.use((req: Request, _res: Response, next: NextFunction) => {
    logger.debug(`[HTTP] ${req.method} ${req.path}`, {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
    });
    next();
  });

  // 6. Endpoint de santé / diagnostic technique et routes publiques
  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'UP',
      service: 'SecureBank Lab API',
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
    });
  });
  app.use('/api/contact', contactRouter);

  // 7. Gestion des routes inexistantes (404)
  app.use((req: Request, _res: Response, next: NextFunction) => {
    next(new NotFoundError(`Route ${req.method} ${req.path} introuvable`));
  });

  // 8. Gestionnaire d'erreurs centralisé
  app.use(errorHandler);

  return app;
}
