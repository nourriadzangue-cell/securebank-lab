# Seconde revue de sécurité : remédiations et limites

| Constat | Changement |
|---|---|
| Insertion de rôles par le compte de service | Droits par colonne. L’inscription utilise des valeurs paramétrées et les défauts PostgreSQL. |
| Solde initial arbitraire en SQL | Pas de permission d’insérer le solde pour le runtime ; les nouveaux comptes utilisateurs commencent à zéro. |
| Révocation pendant un virement | Verrou de ligne et nouvel examen du statut, du rôle et de la version de session dans la transaction ; la révocation et le virement sont ordonnés. |
| TLS PostgreSQL | Configuration stricte obligatoire en production et vérification explicitement activée côté magasin de sessions. |
| Adresse non vérifiée | Invitation manuelle réservée à une adresse, dont seule l’empreinte est configurée sur le serveur. Pas d’envoi de mail automatique. |
| Énumération à l’inscription | Réponse 202 avec le même texte et sans cookie pour une invitation valide, invalide ou déjà utilisée, à données de formulaire valides. |
| Limitation par IP seulement | Limites d’inscription et de connexion séparées, avec deux fenêtres supplémentaires par adresse pseudonymisée. |
| Durée de session non imposée par l’API | Contrôle serveur de l’âge depuis la connexion : 30 min pour les rôles privilégiés, 8 h pour les clients. |
| Trop de trafic atteignant PostgreSQL | Plafond local par instance, liveness sans base, readiness privée. La limite Vercel en amont reste à configurer. |
| Consultations admin non tracées | Décisions pour les comptes authentifiés tracées avec acteur et référence, sans données saisies. |

Les tests locaux ne prouvent pas la configuration du domaine ni des ressources hébergées. Avant tout redéploiement, valider les droits effectifs, le certificat accepté par les deux clients, l’isolation de l’aperçu et le pare-feu. Utiliser exclusivement des comptes fictifs.

## Vérification locale
- 31 tests avec PostgreSQL 16.16, dont le parcours HTTP sous le rôle limité. La révocation coincée avec un virement a été testée sous verrou, sans nouveau débit.
- Les deux clients PostgreSQL ont négocié TLS avec une autorité de test approuvée et refusé le certificat lorsque cette autorité n'était pas approuvée.
- Compilation de la version Vercel et audit npm réussis. Aucune modification du dépôt amont ni du déploiement.
