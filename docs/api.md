# API de démonstration

Toutes les routes sont sous `/api`. Les réponses JSON emploient des messages d’erreur génériques. Les routes authentifiées utilisent une session cookie; les requêtes d’écriture authentifiées requièrent `X-CSRF-Token` renvoyé par `/auth/me`.

| Méthode | Route | Accès | Usage |
|---|---|---|---|
| GET | `/health` | Public | Vérifier la connexion à PostgreSQL |
| GET | `/auth/me` | Public/session | Utilisateur courant et jeton CSRF de session |
| POST | `/auth/register` | Public, limité | Créer un client et son compte fictif |
| POST | `/auth/login` | Public, limité | Ouvrir une session |
| POST | `/auth/logout` | Session + CSRF | Détruire la session |
| GET | `/dashboard` | Client | Comptes appartenant au client et 10 dernières opérations |
| POST | `/transfers` | Client + CSRF | Exécuter un virement idempotent; fournir `Idempotency-Key` |
| GET | `/admin/overview` | ADMIN, SUPER_ADMIN, SECURITY_ANALYST | Compteurs de supervision |

Les montants d’API sont des nombres entiers XAF. Les numéros de compte complets ne sont renvoyés qu’au propriétaire du compte via le dashboard. Les détails des opérations sont affichés dans l’historique client; les filtres sont actuellement côté navigateur.
