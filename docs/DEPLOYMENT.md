# Déploiement privé

## 1. Supabase

1. Créer le projet `household-inventory` en région **eu-west-3 (Paris)**.
2. Appliquer les migrations de `supabase/migrations/` dans l'ordre.
3. Auth : activer la confirmation d'e-mail ; durée de vie du jeton d'accès 1 h.
4. Récupérer l'URL et la clé **publishable** (jamais la clé secrète) pour l'app.

## 2. Version web (iPhone) — Vercel

1. Importer le dépôt dans Vercel (la configuration est dans `vercel.json`).
2. Variables d'environnement : `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Chaque push sur `main` redéploie.

### Installer sur l'iPhone 16

1. Ouvrir l'adresse du site dans **Safari** (pas Chrome).
2. Bouton Partager → **Sur l'écran d'accueil** → Ajouter.
3. Toujours ouvrir l'app depuis cette icône : c'est la condition pour recevoir les notifications et garder la session.

## 3. Android — EAS Build

```bash
npx eas-cli@latest login
npx eas-cli@latest init                 # lie le projet à ton compte Expo
npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value ...
npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value ...
npx eas-cli@latest build -p android --profile preview
```

### Installer sur le Samsung Galaxy A34

1. Ouvrir le lien du build EAS sur le téléphone et télécharger l'APK.
2. Autoriser l'installation depuis cette source quand Android le demande.
3. Ouvrir l'APK et installer. Les mises à jour suivantes s'installent par-dessus.

Profils EAS : `development` (client de développement), `preview` (tests), `production` (usage quotidien). Tous produisent un APK en distribution interne.
