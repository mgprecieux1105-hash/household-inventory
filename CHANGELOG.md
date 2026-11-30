# Changelog

## [Non publié] — Phase 4 : inventaire et courses

### Ajouté
- Migration `inventory_shopping` : tables `items`, `stock_movements` (historique), `shopping_items` ; RLS par permission ; fonctions `save_item`, `adjust_stock` (jamais sous zéro, idempotente), `delete_item`, `add_shopping_item`, `set_shopping_checked` (peut ranger l'achat dans le stock), `delete_shopping_item`, `clear_checked_shopping`, `add_low_stock_to_shopping`.
- 15 tests de sécurité et de cohérence de la base (isolation, rôles, idempotence, stock ≥ 0, courses).
- Onglets du foyer : Stock, Courses, Membres. Ouverture directe du foyer quand il n'y en a qu'un.
- Stock : recherche sans accents, filtres (emplacement, à racheter, bientôt périmés), alertes, +/− en un geste.
- Fiche produit : modification, correction de quantité, « tout jeter », ajout aux courses, historique, suppression.
- Courses : ajout manuel (relié au stock si le nom correspond), « ajouter ce qui manque », cocher et ranger dans le stock.
- Composants `Chips`, `IconButton`, `Checkbox` ; rafraîchissement automatique toutes les 30 s et au retour dans l'app.
- Parcours web simulé `e2e/inventory-web.cjs`.

## Phase 3 : foyers

### Ajouté
- Accueil listant mes foyers avec mon rôle ; création d'un foyer.
- Écran du foyer : membres, quitter le foyer, retirer un membre (avec confirmation), invitations en attente.
- Invitation par lien à copier ou partager (code dans le fragment `#invitation=`, jamais envoyé au serveur web ; 1 usage, 7 jours, adresse vérifiée en base).
- Écran « Rejoindre un foyer » : lien ouvert, ou collé à la main (utile depuis l'app Android) ; si l'on n'est pas connecté, l'invitation est reprise après connexion.
- Composants `ChoiceList` (boutons radio) et `ListItem`.
- Messages d'erreur serveur : seuls ceux rédigés par nos fonctions SQL sont affichés.
- Tests : règles de rôles, liens d'invitation, erreurs ; parcours web simulé `e2e/households-web.cjs`.

## Phase 2 : design system et authentification

### Ajouté
- Design system : jetons complétés (surfaces d'état, focus, libellés), thème clair/sombre automatique, composants `AppText`, `Button`, `TextField`, `Card`, `Banner`, `Screen`, `LoadingView` (cibles tactiles 44 pt, libellés accessibles, texte agrandissable).
- Test automatique des contrastes WCAG AA des deux thèmes.
- Authentification e-mail + mot de passe : connexion, inscription (confirmation d'e-mail), mot de passe oublié, réinitialisation, déconnexion ; messages d'erreur en français sans détail technique.
- Aiguillage des écrans selon la session (`Stack.Protected`) ; cache vidé à la déconnexion.
- Accueil connecté provisoire lisant le profil et les foyers sur le serveur (RLS).
- Parcours web simulé (`e2e/auth-web.cjs`, Playwright).

## Phase 1 : socle

### Ajouté
- Projet Expo SDK 58, TypeScript strict, Expo Router, cibles Android et web (PWA).
- Client Supabase avec session chiffrée sur Android (SecureStore découpé en morceaux) et stockage navigateur sur le web.
- Validation des variables publiques (refus d'une clé secrète embarquée).
- Migration `core_households` : profils, foyers, membres, rôles, permissions, invitations, journal d'audit, RLS sur toutes les tables, fonctions `create_household`, `create_invitation`, `accept_invitation`, `change_member_role`, `remove_member`, `transfer_ownership`.
- 18 tests de sécurité de la base (isolation entre foyers, élévation de privilèges, invitations).
- Export web statique avec manifeste PWA, en-têtes de sécurité et CSP vérifiée au build.
- Configuration EAS (APK interne) et Vercel ; CI GitHub Actions.
- Base Supabase de production (Paris) créée, migration appliquée, RLS vérifiée sur les 8 tables ; version web branchée dessus.
- Workflow de secours pour appliquer les migrations depuis GitHub.
