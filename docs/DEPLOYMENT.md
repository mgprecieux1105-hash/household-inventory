# Déploiement privé

## 1. Supabase

Projet de production : `household-inventory`, réf. `bbioidwljyflnkygcaxt`, région **eu-west-3 (Paris)**, plan gratuit.
URL de l'API : `https://bbioidwljyflnkygcaxt.supabase.co`.

### Appliquer une migration

- **Méthode habituelle** : Claude l'applique via le connecteur Supabase (`apply_migration`), puis renomme le fichier local avec la version enregistrée par Supabase (`supabase_migrations.schema_migrations`), pour que l'historique local et distant restent identiques.
- **Secours** : workflow GitHub « Déployer les migrations Supabase » (lancement manuel), avec les secrets `SUPABASE_ACCESS_TOKEN` (compte propriétaire du projet) et `SUPABASE_DB_PASSWORD`.

Après chaque migration : vérifier les alertes de sécurité (Advisors).

### Réglages Auth à faire dans le tableau de bord

Authentication → **URL Configuration** :
- Site URL : `https://household-inventory-one.vercel.app`
- Redirect URLs : `https://household-inventory-one.vercel.app/**` et `https://household-inventory-*-precieux-s-projects.vercel.app/**` (aperçus Vercel)

Authentication → **Sign In / Providers → Email** :
- Confirm email : activé (par défaut).
- Minimum password length : 10 (aligné sur l'app).

Les liens reçus par e-mail (confirmation, mot de passe oublié) ouvrent toujours la version web, y compris depuis Android : on se connecte ensuite normalement dans l'app.
Le service d'e-mail intégré de Supabase est limité à quelques envois par heure : suffisant pour 2 utilisateurs, à remplacer par un SMTP (ex. Brevo, gratuit) si besoin.

## 2. Version web (iPhone) — Vercel

1. Importer le dépôt dans Vercel (la configuration est dans `vercel.json`).
2. Variables d'environnement (déjà configurées) : `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
   Adresse de production : https://household-inventory-one.vercel.app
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
