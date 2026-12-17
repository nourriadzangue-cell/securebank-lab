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
3. Crée `SESSION_SECRET` dans **Environment Variables** avec au moins 32 caractères aléatoires. Utilise une valeur distincte de celle du développement local.
4. Pour les aperçus, utilise de préférence une base ou une branche de base distincte de la production.

## 3. Importer le dépôt dans Vercel

1. Dans Vercel, choisis **Add New → Project**.
2. Connecte GitHub si nécessaire, puis sélectionne `securebank-lab` et clique **Import**.
3. Garde le dossier racine du projet. Vercel lit `vercel.json` : le build compile le site, génère Prisma et applique les migrations PostgreSQL.
4. Avant de lancer le déploiement, vérifie que `DATABASE_URL`, `DATABASE_URL_POOLED` et `SESSION_SECRET` sont présents dans **Environment Variables**. Prisma utilise la connexion directe pour les migrations ; l'API et les sessions utilisent la connexion poolée. Ne réutilise pas le secret local.
5. Clique **Deploy**. Vercel donne ensuite une adresse publique en `vercel.app`. Chaque nouveau push sur `main` déclenchera un nouveau déploiement.

## 4. Après le déploiement

- Ouvre `/api/health` sur le domaine Vercel et vérifie que la réponse indique `"status":"ok"` et `"database":"connected"`.
- Crée un compte de démonstration sur le site. Le seed fourni dans le projet est réservé au développement et refuse la production.
- Le projet est un prototype bancaire fictif : ne saisis pas de données réelles et n'y connecte pas de fonds.

Les plans gratuits des hébergeurs et bases de données ont des limites et peuvent changer. Vérifie leurs conditions dans les tableaux de bord avant de choisir un plan payant.
