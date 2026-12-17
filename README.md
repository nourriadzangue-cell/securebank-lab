# SecureBank Lab

SecureBank Lab est une plateforme web de démonstration bancaire fictive. Elle associe une interface React responsive à une API Express/TypeScript, PostgreSQL et Prisma. Aucun fonds ni service bancaire réel n’est connecté.

## Démarrage local

Prérequis : Node.js 22+, npm et PostgreSQL 14+ (ou Docker Compose pour lancer la base locale fournie).

1. Copier `.env.example` vers `.env`, remplacer `SESSION_SECRET` par une valeur créée avec `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`, puis vérifier `DATABASE_URL`.
2. Lancer `docker compose up -d db` pour la base PostgreSQL locale fournie, ou créer vous-même la base `securebank_lab`.
3. Installer les dépendances : `npm install`.
4. Générer le client et créer le schéma : `npm run db:generate` puis `npm run db:migrate`.
5. (Optionnel) Créer les comptes de démonstration : `npm run db:seed`. Le mot de passe administrateur doit être défini via `DEMO_ADMIN_PASSWORD`. Le seed refuse de s’exécuter en production.
6. Démarrer l’API et le frontend : `npm run dev`.

Avec le Compose local, utilisez `DATABASE_URL=postgresql://securebank:securebank-local-only@localhost:5432/securebank_lab?schema=public`. L’interface est disponible sur `http://localhost:5173`, l’API sur `http://localhost:4000`. L’adresse `/api/health` indique l’état de la connexion PostgreSQL.

Comptes de démonstration locaux créés par défaut par le seed : `amina@securebank.demo` / `DemoSecure!2026-A` et `david@securebank.demo` / `DemoSecure!2026-B`. Définir les variables `DEMO_CUSTOMER_ONE_PASSWORD` et `DEMO_CUSTOMER_TWO_PASSWORD` avant le seed pour les remplacer. Ces comptes et mots de passe sont réservés à un environnement local jetable.

## Fonctionnalités de cette version

- Site public responsive et espaces d’inscription/connexion.
- Mots de passe hachés avec Argon2id, sessions serveur dans PostgreSQL et cookies HttpOnly.
- Consultation des comptes et transactions associés au client authentifié.
- Virements fictifs entre clients, exécutés dans une transaction PostgreSQL avec débit conditionnel, crédits, deux écritures de journal, notifications et trace d’audit.
- Clé d’idempotence obligatoire, associée à une empreinte de la requête.
- Endpoints de supervision limités aux rôles autorisés.
- Validation serveur, limitation de débit sur les tentatives d’authentification, Helmet, CORS à origine configurée et gestion centralisée des erreurs.

## Scripts

- `npm run dev` : frontend et API.
- `npm run build` : vérification TypeScript et compilation du frontend.
- `npm run db:generate` : client Prisma.
- `npm run db:migrate` : migration locale.
- `npm run db:seed` : comptes de démonstration (développement uniquement).

## Limites et déploiement

Cette version constitue une fondation fonctionnelle de démonstration, pas une plateforme bancaire prête à être exposée publiquement. Il reste à compléter notamment la récupération de compte, MFA, gestion visible des sessions, écrans administratifs détaillés, historique paginé, tests automatisés et audit indépendant. N’utilisez aucune donnée ou aucun mot de passe réel. Pour publier le projet avec GitHub et Vercel, suivez [DEPLOY_VERCEL.md](./DEPLOY_VERCEL.md).

Voir `docs/security.md`, `docs/architecture.md` et `security/threat-model/threat-model.md` pour les choix et limites de sécurité.
