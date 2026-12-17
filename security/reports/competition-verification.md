# Contrôles de sécurité de la version concours

## Contrôles vérifiés
- La politique navigateur restreint les scripts/styles à la même origine, désactive les objets et bloque l’intégration en iframe. Les en-têtes Vercel annoncent HSTS et `nosniff`.
- Les routes de données client sont authentifiées. La session est lue côté serveur et le rôle est relu en base pour la supervision. Les opérations authentifiées qui modifient l’état demandent un jeton CSRF.
- Prisma lie les valeurs de requêtes; les requêtes SQL manuelles utilisent les gabarits paramétrés, pas de concaténation d’entrées utilisateur.
- Même opération dans le même onglet, même référence tant que son résultat n’est pas confirmé. Le serveur combine l’unicité par utilisateur, l’empreinte des données et une transaction sérialisable.
- PostgreSQL valide la paire de lignes du journal lors du commit. La modification, suppression et vidange du journal sont refusées; les soldes sont rapprochés au commit et une correction comptable doit être conçue comme une nouvelle opération.
- Une déconnexion réussie signifie que le magasin de sessions a confirmé la suppression. Aucun mot de passe de démonstration n’est automatiquement attribué et le seed refuse une base distante. Le port PostgreSQL local n’écoute que sur la boucle locale.

## Contrôles à faire au déploiement
1. Sauvegarder, isoler les bases et les secrets d’aperçu et de production, appliquer la migration avec le bon rôle, puis publier (voir DEPLOY_VERCEL.md).
2. Vérifier le retour du site en HTTPS et les nouveaux en-têtes, puis effectuer le parcours normal avec des comptes fictifs. Vérifier côté administration que le rôle runtime n’est pas propriétaire des tables.
3. Ne pas saisir de données réelles. Avant le déploiement, provisionner les secrets MFA individuels et raccorder le signal d’alerte à la surveillance. Le MFA et la révocation globale sont déjà exercés dans le parcours HTTP local. Les tests embarqués ne remplacent pas la vérification de l’infrastructure ni un audit complet.
