# Changelog

## [Non publié] — Phase 1 : socle

### Ajouté
- Projet Expo SDK 58, TypeScript strict, Expo Router, cibles Android et web (PWA).
- Client Supabase avec session chiffrée sur Android (SecureStore découpé en morceaux) et stockage navigateur sur le web.
- Validation des variables publiques (refus d'une clé secrète embarquée).
- Migration `0001` : profils, foyers, membres, rôles, permissions, invitations, journal d'audit, RLS sur toutes les tables, fonctions `create_household`, `create_invitation`, `accept_invitation`, `change_member_role`, `remove_member`, `transfer_ownership`.
- 18 tests de sécurité de la base (isolation entre foyers, élévation de privilèges, invitations).
- Export web statique avec manifeste PWA, en-têtes de sécurité et CSP vérifiée au build.
- Configuration EAS (APK interne) et Vercel ; CI GitHub Actions.
