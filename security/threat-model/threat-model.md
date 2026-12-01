# Modèle de Menaces — SecureBank Lab (Phase 02)

> **Cadre méthodologique :** Ce document s'appuie sur la méthode **STRIDE** et utilise comme bases de conception et de vérification l'**OWASP Top 10**, l'**OWASP ASVS**, l'**OWASP API Security Top 10** et le **NIST Cybersecurity Framework (CSF)**. Ces référentiels servent de guides d'ingénierie et d'audit interne ; SecureBank Lab ne prétend à aucune certification formelle vis-à-vis de ces standards.

---

## 1. Actifs sensibles à protéger

| ID | Actif | Nature | Impact si compromis |
| :--- | :--- | :--- | :--- |
| **A1** | Identifiants et empreintes de mots de passe (`User.passwordHash`) | Données d'authentification (Argon2id) | Usurpation de compte client ou administrateur |
| **A2** | Jetons de session (`Session.sessionHash`) et de réinitialisation (`PasswordReset.tokenHash`) | Secrets de session et de récupération | Détournement de session, réinitialisation illégitime |
| **A3** | Soldes et écritures comptables (`Account.balance`, `Account.availableBalance`, `LedgerEntry`) | Intégrité financière (en centimes `BigInt`) | Fraude financière, double dépense, déséquilibre comptable |
| **A4** | Transactions et clés d'idempotence (`Transaction`, `idempotencyKey`) | Historique et unicité des virements | Rejeu de virement, double débit, altération d'historique |
| **A5** | Données personnelles (`User.email`, `phone`, `firstName`, `lastName`) | Données personnelles (PII simulées) | Fuite de confidentialité, violation BOLA/IDOR |
| **A6** | Rôles et permissions (`Role`, `Permission`, `UserRole`) | Contrôle d'accès (RBAC) | Élévation de privilèges vers l'espace administrateur |
| **A7** | Journaux d'audit et événements de sécurité (`AuditLog`, `SecurityEvent`) | Preuves et télémétrie de surveillance | Effacement de traces, impossibilité d'investigation |
| **A8** | Secrets applicatifs (`DATABASE_URL`, `SESSION_SECRET`, `COOKIE_SECRET`) | Clés et chaînes de connexion | Compromission totale de la base et des cookies signés |

---

## 2. Acteurs et niveaux de confiance

| Acteur | Niveau de confiance | Périmètre autorisé |
| :--- | :--- | :--- |
| **Visiteur anonyme** | Non authentifié (non fiable) | Pages publiques, contact (anti-spam), inscription, connexion, récupération |
| **Client (`CUSTOMER`)** | Authentifié (fiable uniquement sur ses propres ressources) | Ses comptes, ses bénéficiaires, ses virements, ses notifications, son profil et ses sessions |
| **Support (`SUPPORT`)** | Authentifié privilégié (lecture limitée) | Consultation des profils/comptes/transactions clients pour assistance (aucune mutation financière ou RBAC) |
| **Analyste sécurité (`SECURITY_ANALYST`)** | Authentifié privilégié (surveillance) | Consultation des `SecurityEvent`, `AuditLog`, `LoginAttempt` et alertes |
| **Administrateur (`ADMIN`)** | Authentifié hautement privilégié | Supervision, gestion du statut utilisateur/compte (gel/suspension audités), sans modification arbitraire des soldes ni gestion `SUPER_ADMIN` |
| **Super Administrateur (`SUPER_ADMIN`)** | Privilège maximal (actions critiques tracées) | Gestion des rôles/permissions et supervision complète (sans modification directe des écritures `LedgerEntry` immuables) |

---

## 3. Surfaces d'attaque et frontières de confiance

```text
[ Navigateur / Mobile (Zone non fiable) ]
        │  HTTPS / TLS (Cookies HttpOnly, SameSite, CSRF token/Origin, CSP)
        ▼
=== Frontière de confiance 1 : Périmètre API Express ===
  - Helmet (CSP, HSTS, X-Frame-Options)
  - CORS restrictif (liste blanche CLIENT_URL)
  - Rate Limiting (global + strict sur auth/transferts)
  - Validation Zod & Content-Type application/json strict
        │
        ▼
=== Frontière de confiance 2 : Authentification, RBAC & Propriété ===
  - Vérification de session serveur (hash SHA-256 du cookie en base)
  - Vérification statut utilisateur ACTIVE
  - RBAC granulaire (moindre privilège) + vérification propriétaire (ownerId === session.userId)
        │
        ▼
=== Frontière de confiance 3 : Moteur transactionnel & PostgreSQL ===
  - Transactions SQL atomiques + verrouillage de lignes (concurrence)
  - Montants entiers BigInt (centimes) + Ledger immuable à partie double
  - Journalisation AuditLog & SecurityEvent sans fuite de secrets
```

### Surfaces d'attaque identifiées
1. **Endpoints publics et d'authentification** (`/api/auth/*`, `/api/contact`) : force brute, énumération d'e-mails, injection, spam.
2. **Cookies et navigateur client** : vol de session XSS, attaques CSRF sur requêtes mutantes.
3. **Endpoints client** (`/api/accounts/*`, `/api/transfers/*`, `/api/transactions/*`) : BOLA/IDOR, manipulation de montants (négatifs, flottants), course critique (race condition / double dépense), rejeu sans idempotence.
4. **Endpoints administratifs** (`/api/admin/*`) : accès direct non autorisé (BFLA), escalade de privilèges, altération silencieuse des journaux.
5. **Configuration et chaîne logistique** : fuite de `.env` dans Git, dépendances vulnérables (`npm audit`), secrets faibles en production.

---

## 4. Analyse des menaces selon STRIDE

| Catégorie STRIDE | Menace identifiée | Cible / Flux | Conséquence possible | Mesures de réduction des risques | Référentiel lié |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **S — Spoofing** (Usurpation d'identité) | Force brute / credential stuffing sur `/login`, vol de cookie de session, jeton de reset prévisible | `User`, `Session`, `PasswordReset` | Prise de contrôle de compte | Argon2id ; cookies `HttpOnly`, `Secure` (prod), `SameSite=Lax/Strict` ; stockage du hash SHA-256 de session ; rate limiting strict + journalisation `LoginAttempt` ; jetons CSPRNG à usage unique expirables | OWASP A07, ASVS V2/V3 |
| **T — Tampering** (Altération) | Modification de montant/rôle côté client, injection SQL, écriture comptable altérée, CSRF | `Transaction`, `Account`, `LedgerEntry`, `UserRole` | Fraude financière, déséquilibre du ledger, élévation de rôle | Validation Zod serveur stricte ; `BigInt` centimes uniquement ; requêtes paramétrées Prisma ; rôle toujours lu en base ; protection CSRF (`Origin` + jeton) ; `Content-Type: application/json` strict ; `LedgerEntry` immuable | OWASP A01/A03/A04, API8 |
| **R — Repudiation** (Répudiation) | Exécution de virement ou action admin niée faute de trace fiable | `Transaction`, `AuditLog`, `SecurityEvent` | Impossibilité d'audit ou de détection d'abus | Journalisation systématique dans `AuditLog` (acteur, action, ressource, résultat, IP, User-Agent) et `SecurityEvent` ; références uniques de transaction ; écritures comptables horodatées | NIST CSF (DE.AE / PR.PT), ASVS V7 |
| **I — Information Disclosure** (Divulgation d'information) | IDOR/BOLA sur comptes ou reçus, messages d'erreur verbeux, secrets dans les logs ou Git | `Account`, `Transaction`, `Logger`, `.env` | Fuite de soldes/PII, exposition de la BDD | Vérification systématique `ownerId === userId` ou permission admin ; erreurs génériques en production (`errorHandler.ts`) ; masquage automatique dans `Logger` (`[REDACTED]`) ; `.gitignore` strict | OWASP A01/A02/A09, API1/API3 |
| **D — Denial of Service** (Déni de service) | Inondation de requêtes, payloads JSON massifs, virements concurrents bloquants | API Express, PostgreSQL | Indisponibilité du service ou saturation mémoire | `express-rate-limit` global et par route sensible ; limite de payload `10kb` ; pagination obligatoire sur les listes ; timeouts et pool Prisma borné | OWASP API4 |
| **E — Elevation of Privilege** (Élévation de privilèges) | Accès d'un `CUSTOMER` aux routes `/api/admin`, auto-attribution de rôle, abus de `SUPPORT` | Routes admin, `UserRole`, `Permission` | Compromission de l'ensemble de la plateforme | RBAC granulaire vérifié côté serveur à chaque requête ; principe du moindre privilège ; séparation des rôles (`CUSTOMER`, `SUPPORT`, `SECURITY_ANALYST`, `ADMIN`, `SUPER_ADMIN`) ; MFA sur actions critiques | OWASP A01, API5, ASVS V4 |

---

## 5. Matrice de correspondance avec les référentiels

| Référentiel | Points clés appliqués dans SecureBank Lab |
| :--- | :--- |
| **OWASP Top 10 (2021)** | **A01** (Contrôle d'accès / BOLA via RBAC + propriété), **A02** (Argon2id, SHA-256 tokens, TLS, pas de secrets en clair), **A03** (Prisma ORM + Zod), **A04** (Invariants financiers + idempotence + verrouillage), **A05** (Helmet, CORS, `.env` validé), **A07** (Sessions serveur, rate limiting), **A09** (`AuditLog`, `SecurityEvent`, logger filtré) |
| **OWASP API Security Top 10** | **API1** (BOLA ownership guard), **API2** (Broken Auth guard), **API3** (DTO explicites, pas de fuite de `passwordHash`), **API4** (Rate limit & payload `10kb`), **API5** (BFLA via `requirePermission`), **API8** (Headers, CORS, Content-Type strict) |
| **OWASP ASVS (Niveaux 1–2 ciblés)** | V2 Authentification, V3 Gestion des sessions, V4 Contrôle d'accès, V5 Validation, V7 Journalisation, V13 Sécurité API |
| **NIST Cybersecurity Framework** | **Identify** (Inventaire actifs & STRIDE), **Protect** (RBAC, Argon2id, Zod, CSP), **Detect** (`SecurityEvent`, `LoginAttempt`, alertes), **Respond** (Révocation session, gel de compte/utilisateur audité) |
