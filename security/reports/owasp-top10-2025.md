# Revue des protections de base — OWASP Top 10:2025

Référence : https://top10.owasp.org/2025/. Le Top 10 sert à cadrer une revue; ce document n’est pas une certification. Les validations du déploiement restent à faire par le mainteneur.

| Catégorie | Contrôle dans ce patch ou déjà en place | Limite à vérifier |
|---|---|---|
| A01 · Contrôles d’accès | Session serveur et statut relu en base; contrôle de propriété sur le compte source; rôle requis pour la supervision; jeton CSRF à comparaison de temps constant. | Scénarios HTTP avec comptes séparés passés en local; reconfirmer sur l’aperçu isolé. |
| A02 · Configuration | CSP sans styles inline, HSTS, cache des API désactivé, aperçu interactif désactivé par défaut, PostgreSQL de démo sur loopback. | Contrôler les origines, les bases et les en-têtes du futur déploiement. |
| A03 · Chaîne logicielle | Lockfile, installation figée, actions épinglées par SHA, audit des dépendances et tests en CI. | Activer la protection de branche et la mise à jour surveillée des dépendances dans GitHub. |
| A04 · Cryptographie | Argon2id, cookies HttpOnly/SameSite/Secure en production, secrets de session factices refusés, identifiants des nouvelles tentatives pseudonymisés avec HMAC. | Garantir des secrets aléatoires distincts par environnement, leur rotation et le chiffrement configuré chez le fournisseur de base. |
| A05 · Injection | Appels Prisma et requêtes SQL paramétrées; validation Zod et taille de requête bornée; JSON exigé pour les écritures. | Préserver les paramètres liés dans les prochaines requêtes; le test vérifie le compteur SQL, pas chaque entrée de l’application. |
| A06 · Conception | Une référence par intention de virement; incertitude réseau distinguée d’un échec; transaction et contrôle de solde. | Rapprochement obligatoire au commit; historique antérieur à vérifier séparément. La reprise depuis un autre navigateur n’est pas couverte. |
| A07 · Authentification | Limitation des tentatives partagée en PostgreSQL, calcul Argon2 effectué aussi pour un identifiant inexistant, rotation de session à la connexion et révocation confirmée à la sortie. | MFA TOTP obligatoire pour les comptes privilégiés; réutilisation refusée et révocation globale disponible. Reste la récupération de compte. Pas d’OAuth dans ce dépôt. |
| A08 · Intégrité | Paires comptables validées au commit, journal immuable, migrations séparées du build et permissions SQL minimales proposées. | Appliquer et contrôler les droits réels du rôle migrateur et du rôle applicatif. |
| A09 · Journaux et alertes | Échecs de connexion et erreurs internes structurés, corrélés par référence de requête, sans mot de passe ni corps de requête. | Signal interne en cas de pic et compteur privilégié. Configurer le canal d’alerte externe et la rétention. Les anciennes empreintes de connexion ne sont pas réécrites. |
| A10 · Cas exceptionnels | Erreurs internes génériques, référence de requête, indisponibilité temporaire signalée, refus si la révocation n’a pas abouti. | Tester récupération après indisponibilité de la base et vérifier les procédures de release. |

Ne pas saisir de données réelles. L’activation de l’API dans un aperçu est distincte du déploiement de production et exige une base et un secret séparés.
