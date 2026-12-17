declare module 'pg' {
  export class Pool {
    constructor(options?: { connectionString?: string; ssl?: {rejectUnauthorized: boolean} });
    query(sql: string): Promise<unknown>;
    end(): Promise<void>;
  }
}

declare module 'connect-pg-simple' {
  import type { Store } from 'express-session';
  import type { Pool } from 'pg';
  interface Options { pool: Pool; createTableIfMissing?: boolean }
  function connectPgSimple(session: typeof import('express-session')): new (options: Options) => Store;
  export default connectPgSimple;
}
