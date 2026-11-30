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

## Codes d'erreur

| Code SQL | Sens |
| --- | --- |
| `42501` | Non autorisé (message volontairement générique) |
| `22023` | Paramètre invalide |
| `23505` | Doublon (déjà membre) |
| `P0002` | Élément introuvable |

Les lectures se font directement sur les tables (`select`), filtrées par la RLS.
