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

## Migration `20261130140000_inventory_shopping` — stock et courses

Appliquée en production le 30 novembre 2026, collée dans l'éditeur SQL de Supabase (elle n'apparaît donc pas dans l'historique des migrations du projet ; vérifier avec la liste des tables).

| Table | Rôle | Contraintes principales |
| --- | --- | --- |
| `items` | Produits du stock d'un foyer | Nom 1 à 120 caractères ; catégorie, emplacement et unité dans une liste fixe ; quantité ≥ 0 ; seuil minimal et date de péremption facultatifs ; notes ≤ 500 caractères |
| `stock_movements` | Historique de chaque variation de stock | Jamais modifié ; motif `creation`, `ajout`, `consommation`, `correction`, `perte` ou `courses` ; `client_id` unique (un même geste rejoué ne compte qu'une fois) ; garde le nom du produit même après sa suppression |
| `shopping_items` | Liste de courses du foyer | Lien facultatif vers un produit ; un produit n'apparaît qu'une fois parmi les articles non cochés |

Lecture : `inventory.read` pour `items` et `stock_movements`, `shopping.read` pour `shopping_items`. Aucune écriture directe : tout passe par les fonctions de [API.md](API.md).

## Migration `20261215090000_inventory_sessions_stats_account` — inventaire périodique, statistiques, suppression de compte

| Table | Rôle | Contraintes principales |
| --- | --- | --- |
| `inventory_sessions` | Inventaires d'un foyer | Statut `open`, `validated` ou `cancelled` ; une seule session ouverte par foyer ; nombre de corrections à la validation |
| `inventory_counts` | Une ligne par produit et par session | Quantité prévue (photo au lancement) et quantité comptée (≥ 0, facultative) |

Lecture : `inventory.read`. Écriture : fonctions de [API.md](API.md). Nouveau motif de mouvement `inventaire`. `household_stats` s'exécute avec les droits de l'appelant (RLS). `delete_my_account` est la seule fonction qui supprime une ligne de `auth.users`. Le déclencheur du journal d'audit laisse passer les actions en cascade des clés étrangères (suppression d'un foyer, anonymisation `actor_id`) mais refuse toujours toute modification directe.

## À venir

Export des données, purge des invitations expirées : voir le schéma cible dans le document d'architecture validé.
