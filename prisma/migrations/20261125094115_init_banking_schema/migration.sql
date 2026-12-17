-- Compteurs de limitation de débit partagés entre instances.
-- ATTENTION : si l'assistant a déjà créé une table équivalente (migration
-- 20261215010000_shared_rate_limit), ne rejouez pas celle-ci : adaptez plutôt
-- rateLimitStore.ts au nom de table existant.
CREATE TABLE "RateLimitHit" (
    "key" TEXT NOT NULL,
    "hits" INTEGER NOT NULL,
    "resetAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "RateLimitHit_pkey" PRIMARY KEY ("key")
);

CREATE INDEX "RateLimitHit_resetAt_idx" ON "RateLimitHit"("resetAt");
