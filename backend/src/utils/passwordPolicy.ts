import { z } from 'zod';

const COMMON = new Set([
  'password', 'motdepasse', 'azerty', 'qwerty', 'welcome', 'admin', 'letmein',
  'securebank', 'demosecure', 'iloveyou', 'abc',
]);

// 8 comme demandé ; 12 est préférable pour une banque (changer cette seule constante).
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Au moins ${PASSWORD_MIN} caractères`)
  .max(PASSWORD_MAX, `Au plus ${PASSWORD_MAX} caractères`)
  .refine((p) => /\p{Ll}/u.test(p), 'Au moins une lettre minuscule')
  .refine((p) => /\p{Lu}/u.test(p), 'Au moins une lettre majuscule')
  .refine((p) => /\d/.test(p), 'Au moins un chiffre')
  .refine((p) => /[^\p{L}\d\s]/u.test(p), 'Au moins un caractère spécial (ex. ! ? # @ $ %)')
  .refine(
    (p) => !/\s/.test(p) || p.length >= 12,
    'Les espaces ne sont autorisés que dans une phrase de 12 caractères ou plus'
  )
  .refine((p) => !COMMON.has(p.toLowerCase().replace(/[^a-z]/g, '')), 'Mot de passe trop courant')
  .refine((p) => !/(.)\1{3,}/.test(p), 'Trop de caractères identiques à la suite');

// À utiliser pour l'inscription et le changement de mot de passe, PAS pour la connexion.
export function passwordContainsIdentity(password: string, email: string, name: string): boolean {
  const p = password.toLowerCase();
  const local = email.split('@')[0]?.toLowerCase() ?? '';
  const parts = name.toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
  return (local.length >= 3 && p.includes(local)) || parts.some((w) => p.includes(w));
}
