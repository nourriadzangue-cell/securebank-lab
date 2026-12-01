export abstract class AppError extends Error {
  abstract readonly statusCode: number;
  readonly isOperational: boolean = true;

  constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends AppError {
  readonly statusCode = 400;
  constructor(message: string, public readonly details?: any) {
    super(message);
  }
}

export class AuthenticationError extends AppError {
  readonly statusCode = 401;
  constructor(message: string = 'Authentification requise') {
    super(message);
  }
}

export class ForbiddenError extends AppError {
  readonly statusCode = 403;
  constructor(message: string = 'Accès refusé : permissions insuffisantes') {
    super(message);
  }
}

export class NotFoundError extends AppError {
  readonly statusCode = 404;
  constructor(message: string = 'Ressource non trouvée') {
    super(message);
  }
}

export class ConflictError extends AppError {
  readonly statusCode = 409;
  constructor(message: string = 'Conflit avec l\'état actuel de la ressource') {
    super(message);
  }
}

export class InsufficientFundsError extends AppError {
  readonly statusCode = 422;
  constructor(message: string = 'Solde disponible insuffisant pour réaliser cette opération') {
    super(message);
  }
}

export class RateLimitError extends AppError {
  readonly statusCode = 429;
  constructor(message: string = 'Trop de requêtes, veuillez réessayer ultérieurement') {
    super(message);
  }
}
