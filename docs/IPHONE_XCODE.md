# Installer l'app sur iPhone avec Xcode (compte Apple gratuit)

Ce guide installe la vraie application (pas la version web) sur votre iPhone,
depuis un Mac, avec un **identifiant Apple gratuit**. Aucun abonnement Apple
Developer n'est nécessaire.

## Ce qu'il faut savoir avant de commencer

| | Compte Apple gratuit |
|---|---|
| Prix | 0 € |
| Durée de validité de l'app | **7 jours**, puis il faut la réinstaller depuis le Mac (étape 8) |
| Nombre d'apps | 3 apps maximum installées ainsi sur un même iPhone |
| Qui peut l'installer | Uniquement vos propres iPhone branchés au Mac (pas d'envoi à quelqu'un d'autre) |
| Rappels (péremption, courses, inventaire) | ✅ Fonctionnent : ils sont programmés sur le téléphone |
| Notifications envoyées par un serveur (push) | ❌ Impossibles, et l'app n'en utilise pas |

Vos données ne sont pas perdues quand l'app expire : tout est enregistré dans
Supabase. Après réinstallation, il suffit de se reconnecter.

La version web (PWA) reste disponible et n'expire jamais :
https://household-inventory-one.vercel.app

## 1. Installer les outils sur le Mac (une seule fois)

1. **Xcode** : ouvrez l'App Store du Mac, cherchez « Xcode », installez la
   dernière version (plusieurs Go, comptez 30 min à 1 h). Ouvrez-le une fois,
   acceptez la licence, et laissez-le installer les composants iOS proposés.
2. **Outils en ligne de commande** : ouvrez l'app **Terminal** et tapez :
   ```bash
   xcode-select --install
   ```
   (si le message dit qu'ils sont déjà installés, c'est bon).
3. **Homebrew** (gestionnaire d'outils) : suivez la commande affichée sur
   https://brew.sh, puis les deux lignes « Next steps » qu'il affiche à la fin.
4. **Node.js** (version 24 LTS) et **CocoaPods** :
   ```bash
   brew install node@24 cocoapods
   brew link --overwrite node@24
   node -v      # doit afficher v24.x
   pod --version
   ```
5. **Git** est fourni avec les outils Xcode.

## 2. Récupérer le code

Dans Terminal :

```bash
cd ~/Documents
git clone https://github.com/mgprecieux1105-hash/household-inventory.git
cd household-inventory
npm install
```

(Vous pouvez aussi télécharger le ZIP depuis GitHub : bouton vert **Code ›
Download ZIP**, le décompresser, puis `cd` dans le dossier et `npm install`.)

## 3. Générer et ouvrir le projet Xcode

```bash
npm run ios:xcode
```

Cette commande :
- crée le fichier `.env` avec l'adresse Supabase de l'app ;
- génère le dossier `ios/` (le projet Xcode) et installe les CocoaPods
  (quelques minutes la première fois) ;
- ouvre **`ios/HouseholdInventory.xcworkspace`** dans Xcode.

> Ouvrez toujours le fichier **`.xcworkspace`** (blanc), jamais le
> `.xcodeproj` (bleu), sinon la compilation échoue.

## 4. Ajouter votre identifiant Apple dans Xcode (une seule fois)

1. Xcode › **Settings…** (ou Réglages…) › onglet **Accounts**.
2. Bouton **+** › **Apple Account** › connectez-vous avec votre identifiant
   Apple habituel.
3. Une équipe « **Votre Nom (Personal Team)** » apparaît. C'est elle qu'on
   utilise.

## 5. Signer l'application

1. Dans la colonne de gauche, cliquez sur le projet **HouseholdInventory**
   (icône bleue tout en haut), puis sur la cible **HouseholdInventory** sous
   « TARGETS ».
2. Onglet **Signing & Capabilities** :
   - cochez **Automatically manage signing** ;
   - **Team** : choisissez « Votre Nom (Personal Team) ».
3. Si Xcode affiche une erreur rouge sur le **Bundle Identifier**
   (« cannot be registered » / « not available »), remplacez
   `fr.householdinventory.app` par un identifiant unique, par exemple
   `fr.lylia.inventaire`, puis attendez que l'erreur disparaisse.

## 6. Préparer l'iPhone (une seule fois)

1. Branchez l'iPhone au Mac avec un câble, déverrouillez-le et touchez
   **Se fier à cet ordinateur**.
2. Activez le **mode développeur** : sur l'iPhone, **Réglages ›
   Confidentialité et sécurité › Mode développeur** › activer, puis
   redémarrer et confirmer. (Si l'option n'apparaît pas, elle s'affichera
   après la première tentative d'installation depuis Xcode à l'étape 7.)

## 7. Installer l'app sur l'iPhone

1. **Mode autonome (recommandé)** : pour que l'app fonctionne sans le Mac,
   menu **Product › Scheme › Edit Scheme…** › **Run** › **Build
   Configuration** : choisissez **Release** › Close.
   (En « Debug », l'app attend que le Mac lance un serveur de développement.)
2. En haut de la fenêtre Xcode, choisissez votre **iPhone** dans la liste des
   appareils (à côté de « HouseholdInventory »).
3. Cliquez sur le bouton **▶ (Run)**. La première compilation prend 5 à
   15 minutes.
4. Au premier lancement, l'iPhone affiche « Développeur non approuvé » :
   **Réglages › Général › VPN et gestion de l'appareil** › votre identifiant
   Apple › **Faire confiance**. Relancez l'app depuis l'écran d'accueil.
5. Connectez-vous avec votre compte habituel. Dans **Votre compte › Rappels**,
   activez les rappels et acceptez les notifications.

## 8. Tous les 7 jours : réinstaller

Quand l'app refuse de s'ouvrir (« n'est plus disponible »), rebranchez
l'iPhone, ouvrez `ios/HouseholdInventory.xcworkspace` dans Xcode et cliquez
sur **▶ Run**. Pas besoin de refaire les autres étapes.

## Mettre à jour l'app après des modifications du code

```bash
cd ~/Documents/household-inventory
git pull
npm install
npm run ios:xcode
```

Puis refaites les étapes 5 (l'équipe est souvent déjà choisie) et 7.

## Problèmes fréquents

| Message | Solution |
|---|---|
| `pod: command not found` | `brew install cocoapods` puis relancer `npm run ios:xcode` |
| « Signing for HouseholdInventory requires a development team » | Étape 5 : choisir la Personal Team |
| « Failed to register bundle identifier » | Étape 5.3 : changer le Bundle Identifier |
| « The maximum number of apps for free development profiles has been reached » | Supprimez de l'iPhone une autre app installée via Xcode, puis réessayez |
| « Could not launch… Developer Mode disabled » | Étape 6.2 |
| « Untrusted Developer » / « Développeur non approuvé » | Étape 7.4 |
| L'app affiche un écran blanc ou « No script URL » | Vérifiez que la configuration est en **Release** (étape 7.1) |
| « Connexion au serveur non configurée » | Le fichier `.env` n'existait pas pendant la compilation : relancez `npm run ios:xcode` puis ▶ Run |

## Détail technique

- Le dossier `ios/` n'est pas enregistré dans le dépôt : il est régénéré à
  partir de `app.json` par `npm run ios:xcode` (Expo « prebuild »).
- Le plugin `plugins/with-free-apple-account.js` retire l'autorisation
  « Push Notifications » (`aps-environment`) qu'un compte gratuit ne peut pas
  signer. Les rappels utilisent des notifications locales, qui n'en ont pas
  besoin.
