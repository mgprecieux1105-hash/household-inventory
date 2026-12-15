# Tests

| Niveau | Outil | Commande | Contenu actuel |
| --- | --- | --- | --- |
| Base de données | node:test + pg sur PostgreSQL jetable | `npm run test:db` | 42 tests : inventaire périodique (droits, une session à la fois, comptage à plusieurs, validation tracée), statistiques, suppression de compte ; inventaire et courses (isolation, lecteur sans écriture, membre sans suppression, stock jamais négatif, idempotence, courses automatiques, rangement des achats) ; RLS partout, isolation entre foyers, écritures directes refusées, audit immuable, anonymes refusés, invitations (mauvais e-mail, expirée, réutilisée, jeton haché), élévation de privilèges, transfert de propriété |
| Unitaires app | Jest (jest-expo) | `npm test` | Stockage de session découpé, validation de configuration, formulaires d'authentification, messages d'erreur, contrastes AA des thèmes, règles de rôles, liens d'invitation, quantités, dates, formulaire produit, alertes du foyer, calcul des rappels (69 tests) |
| Parcours web (accueil, hors ligne, inventaire, stats, compte) | Playwright, serveur Supabase simulé | `node e2e/features-web.cjs` (après `npm run build:web`) | Alertes de l'accueil, geste hors ligne mis en attente puis envoyé, inventaire compté et validé, statistiques, PWA rouverte sans réseau (service worker), suppression de compte et effacement du cache |
| Parcours web (stock et courses) | Playwright, serveur Supabase simulé | `node e2e/inventory-web.cjs` (après `npm run build:web`) | Ajout de produit avec erreurs, alertes, +/−, recherche, fiche et historique, correction, courses automatiques, rangement des achats dans le stock |
| Parcours web (foyers) | Playwright, serveur Supabase simulé | `node e2e/households-web.cjs` (après `npm run build:web`) | Création de foyer, invitation, copie du lien, ouverture du lien sans être connecté, connexion, adhésion, lien réutilisé refusé |
| Parcours web | Playwright, serveur Supabase simulé | `node e2e/auth-web.cjs` (après `npm run build:web`) | Redirection sans session, erreurs de saisie, mauvais mot de passe, connexion, accès refusé aux écrans de connexion une fois connecté, déconnexion, lien de réinitialisation invalide, thème sombre |
| Build web | Expo export + contrôle CSP | `npm run build:web` | Échoue si un script inline n'est pas autorisé par la CSP |

Les tests de base utilisent un bouchon minimal de Supabase (`supabase/tests/setup/supabase_stub.sql` : rôles `anon`/`authenticated`, `auth.uid()`, `auth.jwt()`), qui reproduit le mécanisme réel : rôle Postgres + claims JWT dans `request.jwt.claims`.

À venir : tests de concurrence sur le stock, parcours Android (Maestro).
