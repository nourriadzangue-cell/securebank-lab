# Base de données

PostgreSQL est le stockage applicatif. Le schéma relationnel Prisma et la migration initiale sont dans `prisma/`. Les soldes et écritures sont des entiers `BIGINT` en unités XAF; les calculs de transfert utilisent `BigInt` dans le backend. Les réponses exposées au frontend sont plafonnées à la limite de représentation sûre JavaScript.

La migration doit être appliquée sur une base de démonstration vide avant le seed. Les comptes de seed sont réservés au développement et peuvent être recréés ou réinitialisés par le seed. Ne l’exécutez jamais en production.
