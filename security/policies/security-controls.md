# Politiques et Contrôles de Cybersécurité — SecureBank Lab

Ce document définit les règles de sécurité applicables à l'ensemble des modules de **SecureBank Lab** (Phase 02).

---

## 1. Contrôle d'accès basé sur les rôles (RBAC) et moindre privilège

### 1.1 Rôles canoniques
1. **`CUSTOMER`** : client bancaire standard. Accède uniquement à ses propres ressources (`ownerId === userId`).
2. **`SUPPORT`** : agent d'assistance client. Lecture limitée des profils, comptes et transactions pour le support. Ne peut ni exécuter de virement, ni geler un compte, ni modifier les rôles.
3. **`SECURITY_ANALYST`** : analyste cybersécurité. Lecture des `SecurityEvent`, `AuditLog` et tentatives de connexion pour la surveillance et l'investigation.
4. **`ADMIN`** : administrateur opérationnel. Gère les utilisateurs (suspension/réactivation), les comptes (gel/dégel audité) et la supervision des transactions. Ne peut pas attribuer ou modifier le rôle `SUPER_ADMIN`, ni modifier des `LedgerEntry`.
5. **`SUPER_ADMIN`** : administrateur principal. Gère les rôles et permissions en plus des droits d'administration, sous journalisation stricte. Les écritures comptables validées restent immuables même pour `SUPER_ADMIN`.

### 1.2 Permissions granulaires
- **Client (`:own`) :** `accounts:read:own`, `accounts:create:own`, `transfers:create:own`, `transactions:read:own`, `beneficiaries:manage:own`, `notifications:read:own`, `profile:read:own`, `profile:update:own`, `sessions:manage:own`
- **Support & Supervision (`:any`) :** `admin:dashboard:read`, `admin:users:read`, `admin:accounts:read`, `admin:transactions:read`
- **Administration opérationnelle :** `admin:users:manage`, `admin:accounts:manage`
- **Sécurité & Audit :** `admin:security:read`, `admin:audit:read`, `admin:security:manage`
- **Gouvernance RBAC :** `admin:roles:manage` (réservé à `SUPER_ADMIN`)

### 1.3 Règles de vérification
- Le rôle et les permissions sont **toujours** résolus côté serveur depuis PostgreSQL à partir de la session valide, jamais depuis le corps ou les en-têtes fournis par le client.
- Toute route portant sur une ressource privée impose une double barrière : permission RBAC + vérification de propriété (`assertResourceOwnership`).

---

## 2. Sécurité des sessions et des secrets

### 2.1 Mots de passe et jetons
- **Mots de passe :** hachés exclusivement avec **Argon2id** (`memoryCost >= 65536`, `timeCost >= 3`, `parallelism = 1`). Aucun mot de passe en clair ni en journal.
- **Sessions :** générées par CSPRNG (32 octets aléatoires), stockées en base sous forme d'empreinte **SHA-256** (`Session.sessionHash`). Le jeton brut transite uniquement dans un cookie `HttpOnly`, `SameSite=Lax` (ou `Strict`), `Secure` en production. Interdiction de stocker des jetons sensibles dans `localStorage`.
- **Réinitialisation de mot de passe :** jeton aléatoire à usage unique (`usedAt`), expiration courte, invalidation immédiate des sessions actives après changement.

### 2.2 Protection et rotation des secrets
- Aucun secret en dur dans le code source ni dans Git (`.gitignore` bloque `.env`, `*.pem`, `*.key`).
- Validation stricte au démarrage (`environment.ts`) : longueur minimale de 32 caractères pour `SESSION_SECRET` et `COOKIE_SECRET`.
- En production (`NODE_ENV=production`) : rejet automatique des valeurs d'exemple/développement (`dev_`, `change_me`) via `validateProductionSecurityConfig`.
- **Rotation :** `SESSION_SECRET` et `COOKIE_SECRET` doivent être renouvelés périodiquement ou immédiatement en cas de suspicion d'exposition ; la rotation des clés de session invalide proprement les cookies signés ou anciens jetons.

---

## 3. Sécurité des API

- **Validation des entrées :** schémas Zod obligatoires (`validateRequest`) sur `body`, `query` et `params`.
- **Type de contenu strict :** `enforceJsonContentType` impose `application/json` sur les requêtes `POST`, `PUT`, `PATCH` contenant un corps.
- **Protection CORS :** liste blanche explicite basée sur `CLIENT_URL` avec `credentials: true`.
- **Protection CSRF :** vérification d'origine (`Origin` / `Referer`) et/ou jeton anti-CSRF sur les requêtes mutantes authentifiées par cookie (`csrfProtection`).
- **En-têtes HTTP & CSP :** gérés par `helmet` (`defaultSrc 'self'`, `objectSrc 'none'`, `frameSrc 'none'`), `X-Powered-By` désactivé.
- **Limitation du débit :** limiteur global `/api/` + limiteurs renforcés sur `/api/auth/*` et `/api/transfers/*`.
- **Gestion des erreurs :** réponses normalisées sans pile d'exécution ni détail interne en production (`errorHandler.ts`).

---

## 4. Surveillance, journalisation et alertes

- **Logs applicatifs (`Logger`) :** format JSON structuré avec masquage automatique (`[REDACTED]`) de toutes les clés sensibles (`password`, `passwordHash`, `token`, `secret`, `cookie`, `authorization`, `sessionHash`, etc.).
- **Journal d'audit (`AuditLog`) :** enregistre chaque action sensible (connexion, déconnexion, virement, modification de profil, gel de compte, changement de rôle, accès refusé) avec acteur, ressource, résultat, IP et User-Agent.
- **Événements de sécurité (`SecurityEvent`) :** enregistre les tentatives d'accès non autorisées (`ACCESS_DENIED`), violations de propriété (`IDOR_ATTEMPT`), anomalies CSRF, échecs répétés de connexion (`BRUTE_FORCE_SUSPECTED`) avec niveau de sévérité (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`).
