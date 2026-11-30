# Base de données

Toutes les modifications du schéma passent par `supabase/migrations/`. Ne jamais modifier le schéma à la main en production.

## Migration `20261130094403_core_households` — foyers et droits

Appliquée en production le 30 novembre 2026.

| Table | Rôle | Contraintes principales |
| --- | --- | --- |
| `profiles` | Nom affiché de l'utilisateur | Créé automatiquement à l'inscription ; 1 à 80 caractères |
| `roles` | owner (100), admin (50), member (20), viewer (10) | Référentiel fixe |
| `permissions` | Liste des permissions (`inventory.write`, `members.manage`…) | Référentiel fixe |
| `role_permissions` | Permissions de chaque rôle | Clé composée |
| `households` | Foyers | Nom 1 à 80 caractères ; `settings` est un objet JSON |
| `household_members` | Appartenance | Unique (foyer, utilisateur) ; un seul propriétaire actif par foyer ; retrait = `status = 'removed'` (historique conservé) |
| `household_invitations` | Invitations par e-mail | Jeton stocké haché (SHA-256), expire après 7 jours, usage unique, jamais pour le rôle owner |
| `audit_logs` | Journal des actions sensibles | Ajout seul, protégé par trigger même contre le propriétaire de la base |

## Rang des rôles

Un utilisateur ne peut attribuer, modifier ou retirer qu'un rôle **strictement inférieur** au sien. Personne ne modifie son propre rôle. La propriété ne change que par `transfer_ownership`.

## À venir

Produits, lots (`inventory_items`), mouvements de stock (ajout seul), consommations, listes de courses, sessions d'inventaire, notifications : voir le schéma cible dans le document d'architecture validé.
