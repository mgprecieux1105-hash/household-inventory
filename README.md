# Household Inventory

Application privée de gestion du stock alimentaire domestique, multi-foyers.

- **Android** : application native (APK installé directement, sans Play Store).
- **iPhone** : version web installable sur l'écran d'accueil (PWA), sans App Store ni compte Apple Developer.
  Ou application native installée depuis un Mac avec Xcode et un identifiant Apple gratuit (à réinstaller tous les 7 jours) : voir [docs/IPHONE_XCODE.md](docs/IPHONE_XCODE.md).
- **Backend** : Supabase (PostgreSQL, Auth, Storage) hébergé en UE (Paris).

Une seule base de code Expo (React Native + TypeScript) produit les deux clients.

## État du projet

Phases 1 à 5 livrées (socle, comptes, foyers, stock et courses, accueil, inventaire périodique, statistiques, rappels, hors ligne, suppression de compte). Voir [CHANGELOG.md](CHANGELOG.md) et [docs/STATUS.md](docs/STATUS.md).

## Démarrer en local

Prérequis : Node 22, npm. Pour les tests de base de données : PostgreSQL 15+ local (`initdb` dans le PATH) ou une variable `DATABASE_URL`.

```bash
npm ci
cp .env.example .env.local      # puis renseigner l'URL et la clé publishable Supabase
npm run web                     # version web sur http://localhost:8081
npm run android                 # Android (Expo Go ou build de développement)
```

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run lint` | ESLint (config Expo) |
| `npm run typecheck` | TypeScript strict |
| `npm test` | Tests unitaires (Jest) |
| `npm run test:db` | Applique les migrations sur un PostgreSQL jetable et lance les tests de sécurité (RLS, isolation, rôles) |
| `npm run build:web` | Export web statique + balises PWA + contrôle CSP, dans `dist/` |
| `npm run check` | Tout ce qui précède sauf le build |

## Documentation

- [ARCHITECTURE.md](docs/ARCHITECTURE.md) — choix techniques et structure
- [DATABASE.md](docs/DATABASE.md) — schéma, contraintes, migrations
- [SECURITY.md](docs/SECURITY.md) — modèle de sécurité
- [API.md](docs/API.md) — fonctions serveur (RPC)
- [TESTING.md](docs/TESTING.md) — stratégie de tests
- [DEPLOYMENT.md](docs/DEPLOYMENT.md) — Supabase, Vercel, EAS, installation sur les téléphones
- [GDPR.md](docs/GDPR.md) — données personnelles
