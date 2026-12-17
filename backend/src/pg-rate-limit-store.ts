import { createHmac } from 'node:crypto';
import type { Options, Store } from 'express-rate-limit';
import type { PrismaClient } from '@prisma/client';

type CounterRow = { hits: number; resetTime: Date };

let lastCleanupAt = 0;

export class PgRateLimitStore implements Store {
  localKeys = false;
  get prefix() { return this.namespace + ':'; }
  private windowMs = 15 * 60 * 1000;

  constructor(private readonly prisma: PrismaClient, private readonly namespace: string) {}

  init(options: Options) {
    this.windowMs = options.windowMs;
  }

  private keyFor(key: string) {
    return createHmac('sha256', process.env.SESSION_SECRET!).update(`${this.namespace}:${key}`).digest('hex');
  }

  private async pruneExpiredCounters() {
    const now = Date.now();
    if (now - lastCleanupAt < 60 * 60 * 1000) return;
    lastCleanupAt = now;
    await this.prisma.$executeRaw`
      DELETE FROM "RateLimitCounter"
      WHERE "resetTime" < CURRENT_TIMESTAMP - INTERVAL '24 hours'
    `;
  }

  async increment(key: string) {
    await this.pruneExpiredCounters();
    const hashedKey = this.keyFor(key);
    const rows = await this.prisma.$queryRaw<CounterRow[]>`
      INSERT INTO "RateLimitCounter" ("key", "hits", "resetTime")
      VALUES (${hashedKey}, 1, CURRENT_TIMESTAMP + (${this.windowMs} * INTERVAL '1 millisecond'))
      ON CONFLICT ("key") DO UPDATE SET
        "hits" = CASE
          WHEN "RateLimitCounter"."resetTime" <= CURRENT_TIMESTAMP THEN 1
          ELSE "RateLimitCounter"."hits" + 1
        END,
        "resetTime" = CASE
          WHEN "RateLimitCounter"."resetTime" <= CURRENT_TIMESTAMP
            THEN CURRENT_TIMESTAMP + (${this.windowMs} * INTERVAL '1 millisecond')
          ELSE "RateLimitCounter"."resetTime"
        END
      RETURNING "hits", "resetTime" AS "resetTime"
    `;
    return { totalHits: rows[0].hits, resetTime: rows[0].resetTime };
  }

  async decrement(key: string) {
    await this.prisma.$executeRaw`
      UPDATE "RateLimitCounter"
      SET "hits" = GREATEST("hits" - 1, 0)
      WHERE "key" = ${this.keyFor(key)}
    `;
  }

  async resetKey(key: string) {
    await this.prisma.$executeRaw`
      DELETE FROM "RateLimitCounter" WHERE "key" = ${this.keyFor(key)}
    `;
  }
}
