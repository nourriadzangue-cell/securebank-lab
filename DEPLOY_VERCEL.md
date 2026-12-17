# Mettre SecureBank Lab en ligne avec GitHub et Vercel

Le site comprend une interface, une API Express et une base PostgreSQL. La configuration Vercel sert le site et l'API ; il faut aussi relier une base PostgreSQL distante avant le premier déploiement.

## 1. Créer un dépôt GitHub pour ce projet

1. Sur GitHub, crée un dépôt **privé** nommé `securebank-lab` (sans README, licence ni `.gitignore` précréés).
2. Dans un terminal ouvert dans le dossier du projet, initialise le dépôt et prépare le premier commit :

   ```powershell
   git init
   git add .
   git status
   ```

3. Vérifie que `.env` n'apparaît pas dans les fichiers à ajouter, puis valide le commit :

   ```powershell
   git commit -m "Prepare SecureBank Lab for Vercel"
   git branch -M main
   git remote add origin https://github.com/TON-COMPTE/securebank-lab.git
   git push -u origin main
   ```

   Remplace `TON-COMPTE` par ton nom de compte GitHub. Ne publie jamais `.env` ni les mots de passe.

## 2. Ajouter une base PostgreSQL

1. Dans l'import Vercel, ajoute **Prisma Postgres** à l'espace projet, ou connecte-le ensuite depuis l'onglet **Storage**.
2. L'intégration configure `DATABASE_URL` (connexion directe, utilisée pour appliquer les migrations) et `DATABASE_URL_POOLED` (connexion poolée, utilisée par l'application en serverless).
3. Génère `SESSION_SECRET` avec 48 octets aléatoires encodés en base64url, puis ajoute-le dans **Environment Variables**. Utilise une valeur distincte de celle du développement local.
4. Les aperçus ne doivent jamais partager la base ou le secret de session de production. Utilise une base ou une branche distincte et des secrets distincts, ou garde l’API d’aperçu désactivée (le réglage par défaut). Active `SECUREBANK_ENABLE_PREVIEW_API=1` uniquement pour un aperçu dont la base et le secret sont isolés.

## 3. Importer le dépôt dans Vercel

1. Dans Vercel, choisis **Add New → Project**.
2. Connecte GitHub si nécessaire, puis sélectionne `securebank-lab` et clique **Import**.
3. Garde le dossier racine du projet. Vercel lit `vercel.json` : le build compile le site et génère Prisma. Il n’applique plus de migrations.
4. Avant de redéployer, sauvegarde la base concernée, teste la migration sur une copie et exécute `npm run db:migrate:release` une seule fois, depuis un terminal ou un job de release autorisé. Dans ce job uniquement, `DATABASE_URL` doit être la connexion directe du rôle de migration. La migration crée notamment la table de sessions du serveur ainsi que les contraintes de virement. Si elle détecte un ancien journal incohérent, corrige les données après rapprochement; ne désactive pas les contraintes.
   - Configure ensuite le rôle applicatif dédié, non propriétaire et sans héritage de droits d’administration. L’exemple `security/db/runtime-grants.sql` précise les permissions minimales. Chez un fournisseur managé, vérifie séparément la permission de connexion du rôle et l’absence de droits d’écriture hérités.
   - Sur Vercel, `DATABASE_URL_POOLED` doit être la connexion du rôle applicatif, et `DATABASE_URL`, si nécessaire, une connexion directe **de ce même rôle**, jamais la clé de migration. Configure aussi un `SESSION_SECRET` aléatoire par environnement.
5. Clique **Deploy**. Vercel donne ensuite une adresse publique en `vercel.app`. Chaque nouveau push sur `main` déclenchera un nouveau déploiement.

## 4. Après le déploiement

- Ouvre `/api/health` et vérifie `"status":"ok"`. Vérifie la base séparément avec `/api/ready` (voir ci-dessous).
- Crée un compte de démonstration sur le site à l’aide d’une invitation privée. Le seed fourni dans le projet est réservé au développement et refuse la production.
- Le projet est un prototype bancaire fictif : ne saisis pas de données réelles et n'y connecte pas de fonds.

Les plans gratuits des hébergeurs et bases de données ont des limites et peuvent changer. Vérifie leurs conditions dans les tableaux de bord avant de choisir un plan payant.

## Comptes privilégiés, alertes et démo du jury

- Pour chaque compte privilégié, génère une clé TOTP distincte dans un terminal privé avec `node scripts/mfa-secret.mjs adresse@example.invalid`. Ajoute-la comme clé TOTP dans l’application d’authentification du titulaire (6 chiffres, 30 secondes, SHA-1), puis configure l’objet JSON `SECUREBANK_MFA_SECRETS` côté serveur. Ne colle jamais la clé dans GitHub, un message ou une capture. Sans entrée correspondante, la connexion privilégiée est refusée. Un changement de clé invalide les sessions privilégiées existantes au prochain accès.
- La migration invalide les anciennes sessions : demander aux comptes de démonstration de se reconnecter. Le bouton « Déconnecter toutes mes sessions » bloque les autres sessions au prochain appel API.
- Configure une alerte dans l’outil de logs de l’hébergeur sur l’événement `AUTH_FAILURE_BURST`. L’application enregistre au plus un signal par fenêtre de 15 minutes et le montre dans l’espace privilégié; aucune notification externe n’est configurée par ce patch.
- Le rapprochement vérifie les mouvements à partir du solde d’ouverture. Pour les comptes déjà présents au moment de la migration, ce solde d’ouverture est calculé à partir d’un instantané; vérifie séparément l’historique antérieur.
- Dans un environnement de test isolé, confirme : séparation des comptes, refus de l’administration à un client, connexion admin avec code non réutilisable, révocation de deux sessions, et un seul débit lorsque le même virement est représenté. La CI crée une base locale jetable et exécute ce parcours avec le rôle applicatif, pas le rôle de migration.

## Contrôles de mise en service pour la compétition

1. **Rôle applicatif.** Réapplique `security/db/runtime-grants.sql` avec le propriétaire de la base après les migrations. Contrôle que le rôle applicatif ne possède pas les tables et qu'il n'hérite d'aucun droit d'écriture, notamment pas d'INSERT sur les colonnes de rôle ou de solde. La démo ne doit jamais utiliser le compte de migration comme compte runtime.
2. **TLS base.** En production, ajoute `sslmode=require&sslaccept=strict` aux paramètres de l’URL PostgreSQL utilisée par Prisma. Le magasin de sessions utilise la même adresse mais son propre contrôle TLS strict. Utilise un nom DNS et un certificat approuvé, sans exception de validation. Configure aussi l’URL du job de migration pour valider les certificats. Vérifie en préproduction le point de disponibilité **et** une connexion client de démonstration (les deux bibliothèques sont alors exercées). [Prisma](https://www.prisma.io/docs/orm/v6/overview/databases/postgresql) · [node-postgres](https://node-postgres.com/features/ssl)
3. **Inscriptions sur invitation.** Dans un terminal privé, génère une invitation avec `node scripts/invite.mjs adresse@example.invalid`. Remets le code uniquement à la boîte invitée et place l’entrée d’empreinte dans `SECUREBANK_INVITE_HASHES`. Un objet vide ferme toutes les inscriptions. Retire les entrées dès la fin de la démo. Cet échange manuel n’envoie pas de courriel : il convient à un concours fermé, pas à une inscription publique.
4. **Disponibilité et trafic.** `/api/health` vérifie uniquement qu’Express répond, sans accès PostgreSQL. Pour `/api/ready`, configure un `SECUREBANK_READINESS_TOKEN` de 64 chiffres hexadécimaux aléatoires et ajoute-le en Bearer dans le moniteur privé. Configure également une limite en amont dans le pare-feu Vercel pour protéger les instances avant qu’elles atteignent le compteur partagé. Le patch possède un plafond par instance ; il ne configure pas votre pare-feu.
5. **Accès admin.** Vérifie les décisions autorisées et refusées dans `AuditLog` avec les comptes fictifs. Les sessions privilégiées expirent après 30 minutes, et les sessions clientes après huit heures, même en cas d’activité.
