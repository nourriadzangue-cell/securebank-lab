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

MFA TOTP et révocation globale implémentés; les alertes de pics sont visibles et émises dans les logs. Pas de récupération de compte, de catalogue détaillé de sessions, de permissions granulaires, de verrouillage progressif par compte ni de rotation automatique des clés. Les journaux et limites opérationnelles sont encore minimaux. La connexion doit être HTTPS en déploiement. Le journal des virements confirmés est immuable et ses paires débit/crédit sont contrôlées au commit par PostgreSQL. Les soldes sont rapprochés au commit à partir d’un solde d’ouverture. L’historique pré-migration et le rôle runtime non propriétaire doivent être vérifiés séparément. Aucun audit externe/certification n’a été effectué.

## Vérifications avant ouverture
- OWASP : vérifier les autorisations côté serveur, les sessions, les en-têtes navigateur et les requêtes paramétrées; une liste de contrôle n’est pas une certification.
- Garder les règles métier et secrets côté serveur. L’API utilise Prisma et du SQL paramétré. Ne pas interpoler de texte utilisateur dans les requêtes.
- Le navigateur garde la référence d’une opération non confirmée dans le même onglet, y compris après rechargement. Ne pas retenter l’opération depuis un autre onglet tant que son état n’est pas connu.
- Pas de données réelles pour le lab. Avant toute ouverture, configurer les clés MFA privilégiées, le canal d’alerte et les permissions de base; ne pas traiter ce lab comme une banque.
