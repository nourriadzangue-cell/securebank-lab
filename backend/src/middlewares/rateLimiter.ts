import rateLimit from 'express-rate-limit';
import { env } from '../config/environment.js';

function rateLimitResponse(message: string) {
  return {
    success: false,
    error: {
      message,
      statusCode: 429,
    },
  };
}

export const globalApiLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  message: rateLimitResponse('Trop de requêtes, veuillez réessayer ultérieurement'),
});

export const authRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.LOGIN_RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: rateLimitResponse(
    'Trop de tentatives d\'authentification. Veuillez patienter avant de réessayer.'
  ),
});

export const sensitiveOperationLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: rateLimitResponse(
    'Trop d\'opérations sensibles en un temps court. Veuillez patienter.'
  ),
});
