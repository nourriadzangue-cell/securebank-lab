BEGIN;
ALTER TABLE "User" ADD COLUMN "sessionVersion" integer NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "lastMfaStep" integer NOT NULL DEFAULT -1;
CREATE INDEX "LoginAttempt_successful_createdAt_idx" ON "LoginAttempt" ("successful","createdAt");
CREATE INDEX "SecurityEvent_createdAt_idx" ON "SecurityEvent" ("createdAt");

CREATE TABLE "AccountOpeningBalance" (
  "accountId" text PRIMARY KEY REFERENCES "Account"("id") ON DELETE RESTRICT,
  "amount" numeric NOT NULL CHECK ("amount" >= 0)
);

-- Anchor existing demo accounts to their current snapshot minus their recorded movement.
-- Verify historical balances independently; this cannot reconstruct old opening balances.
INSERT INTO "AccountOpeningBalance"("accountId","amount")
SELECT a."id",a."balance"-COALESCE(sum(CASE WHEN l."entryType"='CREDIT' THEN l."amount" ELSE -l."amount" END),0)
FROM "Account" a LEFT JOIN "LedgerEntry" l ON l."accountId"=a."id" GROUP BY a."id";

CREATE FUNCTION "securebank_record_opening_balance"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog,public AS $$
BEGIN
  INSERT INTO "AccountOpeningBalance"("accountId","amount") VALUES (NEW."id",NEW."balance");
  RETURN NEW;
END;
$$;
CREATE TRIGGER "Account_opening_balance" AFTER INSERT ON "Account"
FOR EACH ROW EXECUTE FUNCTION "securebank_record_opening_balance"();

CREATE TRIGGER "AccountOpeningBalance_immutable" BEFORE UPDATE OR DELETE ON "AccountOpeningBalance"
FOR EACH ROW EXECUTE FUNCTION "securebank_immutable_finances"();
CREATE TRIGGER "AccountOpeningBalance_no_truncate" BEFORE TRUNCATE ON "AccountOpeningBalance"
FOR EACH STATEMENT EXECUTE FUNCTION "securebank_immutable_finances"();

CREATE FUNCTION "securebank_reconcile_account"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog,public AS $$
DECLARE
  account_id text;
  actual numeric;
  expected numeric;
BEGIN
  IF TG_TABLE_NAME='LedgerEntry' THEN account_id:=NEW."accountId";
  ELSE account_id:=NEW."id";
  END IF;
  SELECT a."balance",o."amount"+COALESCE((
    SELECT sum(CASE WHEN l."entryType"='CREDIT' THEN l."amount" ELSE -l."amount" END)
    FROM "LedgerEntry" l WHERE l."accountId"=account_id),0)
  INTO STRICT actual,expected
  FROM "Account" a JOIN "AccountOpeningBalance" o ON o."accountId"=a."id"
  WHERE a."id"=account_id;
  IF actual<>expected THEN
    RAISE EXCEPTION 'Solde incompatible avec le journal' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "Account_reconcile" AFTER UPDATE OF "balance" ON "Account"
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "securebank_reconcile_account"();
CREATE CONSTRAINT TRIGGER "Ledger_reconcile" AFTER INSERT ON "LedgerEntry"
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "securebank_reconcile_account"();

COMMIT;
