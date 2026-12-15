# API serveur (fonctions RPC)

Appel depuis l'app : `supabase.rpc('<nom>', { ...paramètres })`. Toutes exigent un utilisateur connecté et vérifient ses droits dans PostgreSQL.

| Fonction | Paramètres | Droit requis | Résultat |
| --- | --- | --- | --- |
| `create_household` | `p_name` | être connecté | id du foyer ; l'appelant devient propriétaire |
| `create_invitation` | `p_household`, `p_email`, `p_role` | `members.manage` et rôle invité < rôle de l'appelant | jeton à transmettre (affiché une seule fois) |
| `accept_invitation` | `p_token` | e-mail du compte = e-mail invité | id du foyer |
| `change_member_role` | `p_household`, `p_user`, `p_role` | `members.manage`, cible et nouveau rôle < rôle de l'appelant | — |
| `remove_member` | `p_household`, `p_user` | soi-même (sauf propriétaire), ou `members.manage` et cible de rang inférieur | — |
| `transfer_ownership` | `p_household`, `p_new_owner` | propriétaire | l'ancien propriétaire devient admin |
| `save_item` | `p_household`, `p_id` (null = création), `p_name`, `p_category`, `p_location`, `p_unit`, `p_quantity`, `p_min_quantity`, `p_expires_on`, `p_notes` | `inventory.write` | id du produit ; la quantité n'est prise en compte qu'à la création |
| `adjust_stock` | `p_item`, `p_delta`, `p_reason`, `p_client_id` | `inventory.write` | nouvelle quantité (jamais sous zéro) ; idempotent par `p_client_id` |
| `delete_item` | `p_item` | `inventory.delete` | — (journalisé) |
| `add_shopping_item` | `p_household`, `p_name`, `p_quantity`, `p_unit`, `p_item` | `shopping.write` | id de l'article |
| `set_shopping_checked` | `p_id`, `p_checked`, `p_add_to_stock`, `p_client_id` | `shopping.write` | — ; si `p_add_to_stock` est fourni, ajoute au stock du produit lié (motif « courses ») |
| `delete_shopping_item` | `p_id` | `shopping.write` | — |
| `clear_checked_shopping` | `p_household` | `shopping.write` | nombre d'articles retirés |
| `add_low_stock_to_shopping` | `p_household` | `shopping.write` et `inventory.read` | nombre d'articles ajoutés |
| `start_inventory` | `p_household` | `sessions.manage` | id de la session ; photographie les quantités ; une seule session ouverte par foyer (23505 sinon) |
| `set_inventory_count` | `p_session`, `p_item`, `p_counted` (null = effacer) | `inventory.write`, session ouverte | — ; ajoute le produit s'il a été créé après le début |
| `validate_inventory` | `p_session` | `sessions.manage` | nombre de corrections ; chaque produit compté prend la quantité comptée (motif « inventaire ») |
| `cancel_inventory` | `p_session` | `sessions.manage` | — |
| `set_inventory_frequency` | `p_household`, `p_days` (1 à 365, null = pas de rappel) | `sessions.manage` | — (`households.settings.inventory_every_days`) |
| `household_stats` | `p_household`, `p_days` (1 à 366) | `inventory.read` | JSON : mouvements par motif, top consommés, pertes, par catégorie, par semaine, achats, état du stock |
| `delete_my_account` | — | être connecté | — ; transfère ou supprime ses foyers puis supprime le compte |

## Codes d'erreur

| Code SQL | Sens |
| --- | --- |
| `42501` | Non autorisé (message volontairement générique) |
| `22023` | Paramètre invalide |
| `23505` | Doublon (déjà membre) |
| `P0002` | Élément introuvable |

Les lectures se font directement sur les tables (`select`), filtrées par la RLS.
