import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';
import { validateProductionSecurityConfig } from '../utils/crypto.js';

// Load .env from root or backend
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(5000),
  CLIENT_URL: z.string().url().default('http://localhost:3000'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL est requise'),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET doit contenir au moins 32 caractères'),
  COOKIE_SECRET: z.string().min(32, 'COOKIE_SECRET doit contenir au moins 32 caractères'),
  SESSION_COOKIE_NAME: z.string().default('sb_session'),
  SESSION_MAX_AGE_MS: z.coerce.number().default(86400000), // 24 hours
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(900000), // 15 mins
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(100),
  LOGIN_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(5),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

const parsed = environmentSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ [FATAL] Erreur de validation de la configuration environnementale :');
  parsed.error.issues.forEach((issue) => {
    console.error(`   - ${issue.path.join('.')}: ${issue.message}`);
  });
  process.exit(1);
}

const prodIssues = validateProductionSecurityConfig(parsed.data);
if (prodIssues.length > 0) {
  console.error('❌ [FATAL] Configuration de sécurité invalide pour la production :');
  prodIssues.forEach((msg) => console.error(`   - ${msg}`));
  process.exit(1);
}

export const env = parsed.data;
