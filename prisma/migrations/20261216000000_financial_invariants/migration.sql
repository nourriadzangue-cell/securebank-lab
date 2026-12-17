BEGIN;

-- connect-pg-simple's real runtime table is lowercase, distinct from Prisma's "Session".
CREATE TABLE IF NOT EXISTS "session" (
  "sid" varchar PRIMARY KEY,
  "sess" json NOT NULL,
  "expire" timestamp(6) NOT NULL
);
CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");

ALTER TABLE "Account" ADD CONSTRAINT "Account_balance_range"
  CHECK ("balance" BETWEEN 0 AND 9007199254740991);
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_valid_amount_and_accounts"
  CHECK ("amount" BETWEEN 1 AND 1000000000 AND "sourceAccountId" <> "destinationAccountId");
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_positive_amount" CHECK ("amount" > 0);
CREATE UNIQUE INDEX "LedgerEntry_transactionId_entryType_key" ON "LedgerEntry" ("transactionId", "entryType");

CREATE FUNCTION "securebank_assert_journal"(transfer_id text) RETURNS void
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  transfer "Transaction"%ROWTYPE;
  source_currency text;
  destination_currency text;
  source_owner text;
  entry_count bigint;
  matching_entries bigint;
BEGIN
  SELECT * INTO STRICT transfer FROM "Transaction" WHERE "id" = transfer_id;
  SELECT "currency", "ownerId" INTO STRICT source_currency, source_owner FROM "Account" WHERE "id" = transfer."sourceAccountId";
  SELECT "currency" INTO STRICT destination_currency FROM "Account" WHERE "id" = transfer."destinationAccountId";
  SELECT count(*), count(*) FILTER (WHERE
    "amount" = transfer."amount" AND "currency" = transfer."currency"
    AND (("entryType" = 'DEBIT' AND "accountId" = transfer."sourceAccountId")
      OR ("entryType" = 'CREDIT' AND "accountId" = transfer."destinationAccountId")))
  INTO entry_count, matching_entries
  FROM "LedgerEntry" WHERE "transactionId" = transfer_id;
  IF transfer."status" = 'COMPLETED' THEN
    IF entry_count <> 2 OR matching_entries <> 2
      OR transfer."currency" <> source_currency OR transfer."currency" <> destination_currency
      OR transfer."initiatedById" <> source_owner THEN
      RAISE EXCEPTION 'Journal comptable non équilibré ou incohérent' USING ERRCODE = '23514';
    END IF;
  ELSIF entry_count <> 0 THEN
    RAISE EXCEPTION 'Journal associé à un virement non confirmé' USING ERRCODE = '23514';
  END IF;
END;
$$;

CREATE FUNCTION "securebank_check_journal_trigger"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF TG_TABLE_NAME = 'Transaction' THEN PERFORM "securebank_assert_journal"(NEW."id");
  ELSE PERFORM "securebank_assert_journal"(NEW."transactionId");
  END IF;
  RETURN NULL;
END;
$$;

CREATE FUNCTION "securebank_immutable_finances"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  RAISE EXCEPTION 'Journal ou virement confirmé immutable' USING ERRCODE = '23514';
END;
$$;

CREATE CONSTRAINT TRIGGER "Transaction_require_journal"
  AFTER INSERT OR UPDATE ON "Transaction" DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION "securebank_check_journal_trigger"();
CREATE CONSTRAINT TRIGGER "LedgerEntry_verify_transfer"
  AFTER INSERT ON "LedgerEntry" DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION "securebank_check_journal_trigger"();

CREATE TRIGGER "LedgerEntry_immutable"
  BEFORE UPDATE OR DELETE ON "LedgerEntry"
  FOR EACH ROW EXECUTE FUNCTION "securebank_immutable_finances"();
CREATE TRIGGER "Transaction_completed_immutable"
  BEFORE UPDATE OR DELETE ON "Transaction"
  FOR EACH ROW WHEN (OLD."status" = 'COMPLETED') EXECUTE FUNCTION "securebank_immutable_finances"();
CREATE TRIGGER "LedgerEntry_no_truncate" BEFORE TRUNCATE ON "LedgerEntry"
  FOR EACH STATEMENT EXECUTE FUNCTION "securebank_immutable_finances"();
CREATE TRIGGER "Transaction_no_truncate" BEFORE TRUNCATE ON "Transaction"
  FOR EACH STATEMENT EXECUTE FUNCTION "securebank_immutable_finances"();

-- Fail the release rather than silently accepting pre-existing inconsistencies.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT "id" FROM "Transaction" LOOP
    PERFORM "securebank_assert_journal"(t."id");
  END LOOP;
END;
$$;

COMMIT;
