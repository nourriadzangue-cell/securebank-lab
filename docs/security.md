# Décisions de sécurité

- Mots de passe Argon2id; les erreurs de connexion ne distinguent pas utilisateur inconnu et mauvais secret.
- Sessions côté serveur dans PostgreSQL, régénérées à l’authentification, cookie HttpOnly/SameSite et Secure sous HTTPS.
- Protection contre les soumissions abusives par limite de débit d’authentification partagée entre instances via PostgreSQL, clés pseudonymisées par HMAC et taille de corps limitée.
- Validation des champs côté serveur avec Zod, rôle lu depuis la base, contrôle de propriété du compte source.
- Virements atomiques, débit soumis à un contrôle de solde en base, montant entier, devise cohérente, clé d’idempotence et journal comptable.
- Helmet, CSP de base et origine CORS explicitement configurée.
- Logs d’erreurs sans corps de requête ni mot de passe.
- Les données de seed ne sont disponibles qu’en développement; un secret administrateur est nécessaire.
- Surcharges npm pour utiliser les versions corrigées de `tar`, `deepmerge-ts` et `effect` demandées par les outils de génération/migration Prisma; contrôler leur compatibilité lors des mises à jour.

## Limites connues

Pas de MFA, de récupération de mot de passe, de gestion/révocation visible des sessions utilisateur, de système de permissions granulaires, de verrouillage progressif par compte, d’alertes ni de rotation de clés. Les journaux et limites opérationnelles sont encore minimaux. La connexion doit être HTTPS en déploiement. Le journal comptable requiert des garanties supplémentaires au niveau PostgreSQL (équilibre vérifié, immutabilité par triggers ou permissions DB) avant tout usage sérieux. Aucun audit externe/certification n’a été effectué.
