export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordContext = {
  email?: string;
  firstName?: string;
  lastName?: string;
};

export type PasswordChecks = {
  minLength: boolean;
  maxLength: boolean;
  hasLetter: boolean;
  hasDigit: boolean;
  hasSpecial: boolean;
  noControlOrEdges: boolean;
  notOnlyDigits: boolean;
  diverse: boolean;
  noPersonalInfo: boolean;
};

export type PasswordEvaluation = {
  valid: boolean;
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Très faible' | 'Faible' | 'Moyen' | 'Fort' | 'Excellent';
  checks: PasswordChecks;
  errorMessage: string | null;
};

const WEAK_TERMS = ['password', 'motdepasse', 'securebank', '12345678', 'azertyui', 'qwertyui'];

function containsPersonalOrWeakTerm(password: string, context?: PasswordContext): boolean {
  const lower = password.toLowerCase();
  for (const term of WEAK_TERMS) {
    if (lower.includes(term)) return true;
  }
  const emailLocal = context?.email?.trim().toLowerCase().split('@')[0];
  if (emailLocal && emailLocal.length >= 4 && lower.includes(emailLocal)) return true;
  const first = context?.firstName?.trim().toLowerCase();
  if (first && first.length >= 3 && lower.includes(first)) return true;
  const last = context?.lastName?.trim().toLowerCase();
  if (last && last.length >= 3 && lower.includes(last)) return true;
  return false;
}

/**
 * Evaluates a password against the SecureBank Lab policy:
 * minimum 8 characters, letters, at least one digit, at least one special character,
 * and protection against numeric-only, trivial, or personal-info passwords.
 */
export function evaluatePassword(password: string, context?: PasswordContext): PasswordEvaluation {
  const minLength = password.length >= PASSWORD_MIN_LENGTH;
  const maxLength = password.length <= PASSWORD_MAX_LENGTH;
  const hasLetter = /\p{L}/u.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[^\p{L}\p{N}\s]/u.test(password);
  const noControlOrEdges = !/[\u0000-\u001f\u007f]/.test(password) && password === password.trim();
  const notOnlyDigits = !/^\d+$/.test(password);
  const diverse = new Set(password).size >= 5 && !/(.)\1{3,}/.test(password);
  const noPersonalInfo = !containsPersonalOrWeakTerm(password, context);

  const checks: PasswordChecks = {
    minLength,
    maxLength,
    hasLetter,
    hasDigit,
    hasSpecial,
    noControlOrEdges,
    notOnlyDigits,
    diverse,
    noPersonalInfo,
  };

  let errorMessage: string | null = null;
  if (!noControlOrEdges) {
    errorMessage = 'Le mot de passe ne doit pas contenir d’espaces en bordure ni de caractères de contrôle.';
  } else if (!minLength || !maxLength) {
    errorMessage = `Le mot de passe doit contenir entre ${PASSWORD_MIN_LENGTH} et ${PASSWORD_MAX_LENGTH} caractères.`;
  } else if (!notOnlyDigits || !hasLetter) {
    errorMessage = 'Le mot de passe ne peut pas contenir uniquement des chiffres : ajoutez au moins une lettre.';
  } else if (!hasDigit) {
    errorMessage = 'Le mot de passe doit contenir au moins un chiffre.';
  } else if (!hasSpecial) {
    errorMessage = 'Le mot de passe doit contenir au moins un caractère spécial (ex. ! @ # ? - _).';
  } else if (!diverse) {
    errorMessage = 'Le mot de passe doit utiliser au moins 5 caractères différents sans longue répétition.';
  } else if (!noPersonalInfo) {
    errorMessage = 'Évitez d’inclure votre nom, votre e-mail ou un mot trop prévisible dans le mot de passe.';
  }

  const valid = errorMessage === null;

  let points = 0;
  if (minLength) points += 1;
  if (hasLetter && hasDigit) points += 1;
  if (hasSpecial) points += 1;
  if (password.length >= 12 && /[A-Z]/.test(password) && /[a-z]/.test(password)) points += 1;
  if (!valid) points = Math.min(points, 2);

  const score = (password.length === 0 ? 0 : Math.min(4, Math.max(1, points))) as 0 | 1 | 2 | 3 | 4;
  const labels: Record<0 | 1 | 2 | 3 | 4, PasswordEvaluation['label']> = {
    0: 'Très faible',
    1: 'Faible',
    2: 'Moyen',
    3: 'Fort',
    4: 'Excellent',
  };

  return { valid, score, label: labels[score], checks, errorMessage };
}

export function validatePasswordStrict(
  password: string,
  context?: PasswordContext,
): { ok: true } | { ok: false; message: string } {
  const result = evaluatePassword(password, context);
  return result.valid ? { ok: true } : { ok: false, message: result.errorMessage! };
}
