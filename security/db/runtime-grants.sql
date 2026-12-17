-- Run on the intended database after the migrations, using the migration owner.
-- Provision securebank_runtime as a dedicated LOGIN (not owner/admin) first.
-- Do not run this against a shared schema or pass a password in SQL/CI logs.
BEGIN;
GRANT USAGE ON SCHEMA public TO securebank_runtime;
REVOKE ALL ON TABLE
  public."User", public."Account", public."Transaction", public."LedgerEntry",
  public."AuditLog", public."Notification", public."LoginAttempt",
  public."RateLimitCounter", public."session", public."SecurityEvent", public."AccountOpeningBalance",
  public."PersonFolder", public."FolderDocument", public."Beneficiary"
FROM securebank_runtime;
GRANT SELECT ON TABLE public."User", public."Account" TO securebank_runtime;
GRANT INSERT ("id","firstName","lastName","email","passwordHash") ON TABLE public."User" TO securebank_runtime;
GRANT INSERT ("id","ownerId","accountNumber") ON TABLE public."Account" TO securebank_runtime;
GRANT SELECT, INSERT ON TABLE
  public."Transaction", public."LedgerEntry",
  public."AuditLog", public."Notification", public."LoginAttempt", public."SecurityEvent", public."AccountOpeningBalance"
TO securebank_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."PersonFolder", public."FolderDocument" TO securebank_runtime;
GRANT UPDATE ("passwordHash", "sessionVersion", "lastMfaStep") ON TABLE public."User" TO securebank_runtime;
GRANT UPDATE ("balance") ON TABLE public."Account" TO securebank_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."RateLimitCounter", public."session"
TO securebank_runtime;
COMMIT;
