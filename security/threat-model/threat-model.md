# Modèle de menaces initial (STRIDE)

## Actifs et frontières

Actifs : identifiants, sessions, profils, numéros de compte de démonstration, soldes fictifs, virements et journaux d’audit. Frontières : navigateur non fiable, API, session PostgreSQL et base de données applicative. Les actions privilégiées proviennent de rôles persistés côté serveur.

| Menace | Scénario | Réduction implémentée | Risque résiduel |
|---|---|---|---|
| Usurpation | Vol ou devinette de mot de passe | Argon2id, cookie HttpOnly, limite de tentatives | MFA et récupération sécurisée absentes |
| Altération | Client modifie un montant ou compte source | Validation serveur, contrôle de propriété, écriture atomique | Tests de sécurité et contraintes DB supplémentaires requis |
| Répudiation | Contestation d’un virement | Référence, audit et écritures persistantes | Journal non exporté vers un stockage immuable |
| Divulgation | Lecture d’un autre compte | Filtrage par propriétaire, messages d’erreur génériques, HTTPS attendu | Audit d’autorisation indépendant requis |
| Déni de service | Requêtes lourdes ou essais de connexion répétés | Corps limité, rate limit d’authentification | Pas de WAF ni limites globales adaptatives |
| Élévation de privilèges | Client force un rôle admin | Le rôle d’inscription est fixé côté serveur; endpoints admin vérifient le rôle DB | Permissions granulaires et MFA admin manquants |

Cette analyse initiale ne représente ni certification ni revue complète de sécurité.
