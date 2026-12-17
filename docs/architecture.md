# Architecture

SecureBank Lab est un monolithe modulaire de démonstration. Le frontend React/TypeScript est servi en développement par Vite. L’API Express expose les routes sous `/api`. Prisma accède à PostgreSQL.

## Flux d’authentification

Le serveur hache les mots de passe avec Argon2id. Après connexion, il renouvelle l’identifiant de session et ne conserve que l’identifiant utilisateur côté session serveur. Le cookie `sb.sid` est HttpOnly, SameSite=Lax et Secure en production. Les mutations utilisent JSON, une origine CORS configurée et des cookies SameSite; déployer le frontend et l’API sur le même site de confiance.

## Flux de virement

Le backend valide la requête et la clé d’idempotence. Dans une transaction PostgreSQL sérialisable, il vérifie la propriété et l’état des comptes, débite par une mise à jour conditionnée au solde, crédite le destinataire et écrit une transaction, deux entrées comptables, deux notifications et un audit. Un échec annule l’ensemble. Les montants sont des entiers en unités minimales XAF (francs CFA) dans les écritures.

## Données

Les tables principales sont User, Account, Transaction, LedgerEntry, Session, Beneficiary, Notification, AuditLog, SecurityEvent et LoginAttempt. Les utilisateurs sont désactivés plutôt que supprimés afin de conserver l’historique financier.
