# Architecture

## Vue d'ensemble

```
App Expo (Android natif + web PWA pour iPhone)
   │  HTTPS, jeton JWT de l'utilisateur, clé publishable uniquement
   ▼
Supabase (région eu-west-3, Paris)
   ├─ Auth : comptes e-mail + mot de passe
   ├─ PostgREST : lectures filtrées par RLS, écritures via fonctions RPC
   ├─ PostgreSQL : tables métier, RLS, fonctions SECURITY DEFINER transactionnelles
   ├─ Storage : photos (bucket privé) — phase inventaire
   └─ pg_cron + Edge Functions : rappels et notifications — phase notifications
```

## Décisions

| Décision | Choix | Raison |
| --- | --- | --- |
| Clients | Une base Expo, Android natif + export web | Pas de compte Apple Developer : l'iPhone utilise la PWA |
| Backend | Supabase géré, UE | Auth, base, stockage, tâches planifiées fournis ; SQL standard, réversible |
| Sécurité | RLS sur toutes les tables, écritures par fonctions | L'isolation ne dépend pas de l'app |
| Données côté app | TanStack Query | Cache et invalidation simples |
| Validation | Zod côté app, contraintes et contrôles côté SQL | Le serveur fait foi |
| Hébergement web | Vercel (Hobby) | Gratuit pour un usage personnel, HTTPS, en-têtes de sécurité |
| Builds Android | EAS Build, APK `internal` | Installation directe, sans Play Store |

## Structure du dépôt

```
src/app/            écrans (Expo Router, une route par fichier)
src/lib/            client Supabase, configuration, stockage de session
src/providers/      fournisseurs React (requêtes)
src/constants/      jetons de design
supabase/migrations migrations SQL versionnées (seule source du schéma)
supabase/tests      tests de sécurité de la base
scripts/            outils (tests base, post-traitement PWA)
public/             fichiers web statiques (manifeste, icônes)
docs/               documentation
```

## Fichiers propres à une plateforme

`session-storage.ts` (natif, SecureStore) et `session-storage.web.ts` (navigateur) : Metro choisit automatiquement le bon fichier.
