import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors.js';

export class UnsupportedMediaTypeError extends AppError {
  readonly statusCode = 415;
  constructor(message: string = 'Content-Type application/json requis') {
    super(message);
  }
}

const METHODS_REQUIRING_JSON = new Set(['POST', 'PUT', 'PATCH']);

/**
 * Enforces application/json on state-changing requests that carry a body.
 */
export function enforceJsonContentType(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!METHODS_REQUIRING_JSON.has(req.method)) {
    next();
    return;
  }

  const contentLengthHeader = req.get('content-length');
  const contentLength = contentLengthHeader ? Number(contentLengthHeader) : 0;
  const hasTransferEncoding = Boolean(req.get('transfer-encoding'));

  if (contentLength === 0 && !hasTransferEncoding && !req.get('content-type')) {
    next();
    return;
  }

  if (!req.is('application/json')) {
    next(new UnsupportedMediaTypeError('Le type de contenu doit être application/json'));
    return;
  }

  next();
}
