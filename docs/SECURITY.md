# Sécurité

## Principes

1. **La base fait foi.** Chaque table du schéma `public` a la RLS activée (un test échoue sinon). L'app ne contient aucun secret.
2. **Pas d'écriture directe sur les tables sensibles.** Les privilèges `insert/update/delete` sont retirés ; les changements passent par des fonctions `SECURITY DEFINER` avec `search_path` vide, qui vérifient l'appelant.
3. **Isolation par foyer.** Les politiques s'appuient sur `private.is_member` et `private.has_permission`, dans un schéma non exposé par l'API.
4. **Pas d'auto-promotion.** Rang strictement inférieur exigé, modification de son propre rôle interdite, propriété transférée uniquement par le propriétaire.
5. **Traçabilité.** Les actions sensibles écrivent dans `audit_logs`, non modifiable.

## Secrets

| Secret | Où il vit | Jamais |
| --- | --- | --- |
| URL + clé publishable Supabase | Variables `EXPO_PUBLIC_*` (publiques par nature) | — |
| Clé secrète / service_role | Edge Functions et CI uniquement | Dans l'app, le dépôt, ou une variable `EXPO_PUBLIC_*` (l'app refuse de démarrer avec une clé `sb_secret_`) |
| Jetons d'invitation | Transmis une fois à l'invité ; stockés hachés | En clair en base |

## Sessions

- Android : jetons chiffrés par le Keystore (`expo-secure-store`).
- Web : stockage du navigateur, protégé par une CSP stricte (aucun script tiers ni inline non haché), `frame-ancestors 'none'`, HSTS.

## Alertes Supabase acceptées

| Alerte | Décision |
| --- | --- |
| `authenticated_security_definer_function_executable` sur les 6 RPC publiques | Voulu : ce sont les points d'entrée métier. Chacune vérifie `auth.uid()` et les droits avant toute action ; les 18 tests de sécurité le prouvent. |

## Super-administrateur

Pas encore implémenté. Prévu : accès temporaire (24 h max), justifié, approuvé, journalisé et visible du foyer ; aucun accès permanent.

## Signaler une faille

Projet privé : contacter directement la propriétaire du dépôt.
