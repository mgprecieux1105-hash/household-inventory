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

> Variante native : installer l'app sur iPhone avec Xcode et un identifiant Apple gratuit, voir [IPHONE_XCODE.md](IPHONE_XCODE.md).

1. Importer le dépôt dans Vercel (la configuration est dans `vercel.json`).
2. Variables d'environnement (déjà configurées) : `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
   Adresse de production : https://household-inventory-one.vercel.app
3. Chaque push sur `main` redéploie.

### Installer sur l'iPhone 16

1. Ouvrir l'adresse du site dans **Safari** (pas Chrome).
2. Bouton Partager → **Sur l'écran d'accueil** → Ajouter.
3. Toujours ouvrir l'app depuis cette icône : c'est la condition pour garder la session et le mode hors ligne. (Les rappels sur l'écran verrouillé n'existent que sur Android pour l'instant.)

## 3. Android — EAS Build

Projet Expo : `@mgprecieux/household-inventory` (champ `owner` de `app.json`), relié au dépôt GitHub. Les builds se lancent depuis expo.dev (ou le connecteur Expo de Claude) sur la branche `main`, profil `preview` ou `production`.

L'URL Supabase et la clé publishable sont écrites dans `eas.json` (champ `env` des profils) : elles sont publiques par nature et déjà présentes dans chaque app livrée. La clé secrète n'est jamais dans le dépôt.

En ligne de commande, si besoin :

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

### Installer sur le Samsung Galaxy A34

1. Ouvrir le lien du build EAS sur le téléphone et télécharger l'APK.
2. Autoriser l'installation depuis cette source quand Android le demande.
3. Ouvrir l'APK et installer. Les mises à jour suivantes s'installent par-dessus.

Profils EAS : `development` (client de développement), `preview` (tests), `production` (usage quotidien). Tous produisent un APK en distribution interne.
