import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { SeverityLevel } from '@prisma/client';
import { z } from 'zod';
import { validateRequest } from '../../middlewares/validateRequest.js';
import { ValidationError } from '../../utils/errors.js';
import {
  recordAuditLog,
  recordSecurityEvent,
} from '../security/security.service.js';

const contactRouter = Router();

const contactRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      message: 'Trop de messages envoyés. Veuillez patienter avant de réessayer.',
      statusCode: 429,
    },
  },
});

const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Le nom doit contenir au moins 2 caractères')
    .max(100, 'Le nom ne peut pas dépasser 100 caractères'),
  email: z
    .string()
    .trim()
    .email('Adresse e-mail invalide')
    .max(150, 'Adresse e-mail trop longue'),
  subject: z
    .string()
    .trim()
    .min(3, 'L\'objet doit contenir au moins 3 caractères')
    .max(120, 'L\'objet ne peut pas dépasser 120 caractères'),
  message: z
    .string()
    .trim()
    .min(10, 'Le message doit contenir au moins 10 caractères')
    .max(1500, 'Le message ne peut pas dépasser 1500 caractères'),
  website: z.string().optional().default(''),
});

contactRouter.post(
  '/',
  contactRateLimiter,
  validateRequest({ body: contactSchema }),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name, subject, message, website } = req.body as z.infer<
        typeof contactSchema
      >;

      // Anti-spam honeypot check
      if (website && website.trim().length > 0) {
        await recordSecurityEvent({
          eventType: 'CONTACT_SPAM_BLOCKED',
          severity: SeverityLevel.LOW,
          description: 'Soumission de formulaire de contact bloquée par le champ anti-spam',
          ipAddress: req.ip ?? null,
        });
        next(new ValidationError('Soumission rejetée par le filtre anti-spam'));
        return;
      }

      await recordAuditLog({
        actorId: null,
        action: 'CONTACT_MESSAGE_RECEIVED',
        resourceType: 'CONTACT',
        resourceId: null,
        result: 'SUCCESS',
        metadata: {
          senderName: name,
          subject,
          messageLength: message.length,
        },
        ipAddress: req.ip ?? null,
        userAgent: req.get('User-Agent') ?? null,
      });

      res.status(201).json({
        success: true,
        message:
          'Votre message a bien été reçu. L\'équipe de démonstration SecureBank Lab vous répondra dans les meilleurs délais.',
      });
    } catch (error) {
      next(error);
    }
  }
);

export { contactRouter };
