# Tests

| Niveau | Outil | Commande | Contenu actuel |
| --- | --- | --- | --- |
| Base de données | node:test + pg sur PostgreSQL jetable | `npm run test:db` | 18 tests : RLS partout, isolation entre foyers, écritures directes refusées, audit immuable, anonymes refusés, invitations (mauvais e-mail, expirée, réutilisée, jeton haché), élévation de privilèges, transfert de propriété |
| Unitaires app | Jest (jest-expo) | `npm test` | Stockage de session découpé, validation de configuration |
| Build web | Expo export + contrôle CSP | `npm run build:web` | Échoue si un script inline n'est pas autorisé par la CSP |

Les tests de base utilisent un bouchon minimal de Supabase (`supabase/tests/setup/supabase_stub.sql` : rôles `anon`/`authenticated`, `auth.uid()`, `auth.jwt()`), qui reproduit le mécanisme réel : rôle Postgres + claims JWT dans `request.jwt.claims`.

À venir : tests de concurrence sur le stock, tests de parcours (Playwright pour le web, Maestro pour Android).
