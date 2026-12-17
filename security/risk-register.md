# Registre de risques initial

| Risque | Niveau | Réduction actuelle | Travail restant |
|---|---|---|---|
| Rejeu ou double débit d’un virement | Élevé | Transaction SQL atomique, débit conditionnel, idempotence et isolation sérialisable | Tester le scénario concurrent sur PostgreSQL réel |
| Accès inter-client | Élevé | Filtrage par propriétaire sur les routes, rôle résolu depuis la base | Tests API d’autorisation avec plusieurs clients |
| Vol de mot de passe | Élevé | Hachage Argon2id et limitation de connexion | MFA, récupération sécurisée et surveillance d’attaques |
| Requête intersite authentifiée | Moyen | Cookie SameSite=Lax, CORS d’origine exacte et jeton CSRF pour mutations | Vérifier la configuration finale du domaine et proxy |
| Compromission d’un compte privilégié | Élevé | Rôle fixé côté serveur, routes d’administration limitées | MFA admin, permissions granulaires, alertes et audit indépendant |
| Altération directe du journal comptable par accès DB | Élevé | Pas de route de modification des entrées comptabilisées; audit associé | Contraintes/triggers d’immutabilité, équilibre et rôles SQL restreints |
| Régression d’une dépendance transitive | Moyen | Surcharges de versions corrigées pour `tar`, `deepmerge-ts` et `effect`; audit npm relancé | Maintenir ces surcharges et revalider à chaque mise à jour Prisma |
| Indisponibilité ou perte de données | Moyen | PostgreSQL persistant | Sauvegardes testées, restauration, surveillance et plan de reprise |

Ces niveaux sont une évaluation initiale qualitative, pas un calcul formel de risque.
