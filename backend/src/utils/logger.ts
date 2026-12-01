type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'newpassword',
  'currentpassword',
  'confirmpassword',
  'token',
  'tokenhash',
  'sessionhash',
  'sessionid',
  'secret',
  'session_secret',
  'cookie_secret',
  'database_url',
  'authorization',
  'cookie',
  'set-cookie',
  'x-csrf-token',
  'csrftoken',
  'privatekey',
  'apikey',
]);

export function sanitizeData(data: any): any {
  if (data === null || data === undefined) return data;
  if (typeof data !== 'object') return data;

  if (Array.isArray(data)) {
    return data.map(sanitizeData);
  }

  const sanitized: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeData(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export class Logger {
  private level: LogLevel = 'info';

  constructor(level: LogLevel = 'info') {
    this.level = level;
  }

  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ['debug', 'info', 'warn', 'error'];
    return levels.indexOf(level) >= levels.indexOf(this.level);
  }

  private format(level: LogLevel, message: string, context?: any) {
    const timestamp = new Date().toISOString();
    const cleanContext = context ? sanitizeData(context) : undefined;
    return {
      timestamp,
      level: level.toUpperCase(),
      message,
      ...(cleanContext ? { context: cleanContext } : {}),
    };
  }

  debug(message: string, context?: any) {
    if (this.shouldLog('debug')) {
      console.debug(JSON.stringify(this.format('debug', message, context)));
    }
  }

  info(message: string, context?: any) {
    if (this.shouldLog('info')) {
      console.info(JSON.stringify(this.format('info', message, context)));
    }
  }

  warn(message: string, context?: any) {
    if (this.shouldLog('warn')) {
      console.warn(JSON.stringify(this.format('warn', message, context)));
    }
  }

  error(message: string, context?: any) {
    if (this.shouldLog('error')) {
      console.error(JSON.stringify(this.format('error', message, context)));
    }
  }
}

export const logger = new Logger(
  (process.env.LOG_LEVEL as LogLevel) || 'info'
);
