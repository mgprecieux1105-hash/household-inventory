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

## Codes d'erreur

| Code SQL | Sens |
| --- | --- |
| `42501` | Non autorisé (message volontairement générique) |
| `22023` | Paramètre invalide |
| `23505` | Doublon (déjà membre) |
| `P0002` | Élément introuvable |

Les lectures se font directement sur les tables (`select`), filtrées par la RLS.
