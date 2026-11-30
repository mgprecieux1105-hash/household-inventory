# Design system

Objectif : une interface sobre, lisible et identique sur Android et sur la version web (iPhone).

## Règles
- Aucune couleur ni taille en dur dans les écrans : jetons de `src/constants/theme.ts`, composants de `src/components/ui`.
- Thème clair/sombre suivant le réglage du téléphone (`useTheme`).
- Contraste texte/fond ≥ 4,5:1 (WCAG AA), vérifié par `src/constants/__tests__/theme.test.ts`.
- Cibles tactiles ≥ 44 pt ; texte agrandissable jusqu'à ×1,6.
- Libellé toujours visible au-dessus d'un champ ; erreur affichée sous le champ et annoncée aux lecteurs d'écran.
- Messages d'erreur en français, sans détail technique.

## Jetons
| Groupe | Valeurs |
| --- | --- |
| Couleurs | `text`, `textSecondary`, `background`, `surface`, `border`, `accent`, `accentText`, `danger(Surface)`, `success(Surface)`, `info(Surface)`, `focus` |
| Espacements | 4 · 8 · 16 · 24 · 32 · 48 |
| Rayons | 8 · 12 · 16 |
| Typographie | `title` 28, `heading` 20, `body` 16, `label` 15, `caption` 13 |

## Composants
| Composant | Usage |
| --- | --- |
| `Screen` | Conteneur d'écran : zones sûres, défilement, clavier, largeur max 640 |
| `AppText` | Tout texte (`variant`, `tone`) |
| `Button` | `primary`, `secondary`, `ghost`, `danger` ; état `loading` |
| `TextField` | Champ avec libellé, aide, erreur ; `password` ajoute « Afficher / Masquer » |
| `Card` | Regroupement d'informations |
| `Banner` | Message `info`, `success`, `danger` |
| `LoadingView` | Attente plein écran |
