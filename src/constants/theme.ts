/**
 * Jetons de design de base. Le design system complet (phase 2) s'appuiera
 * sur ces valeurs ; ne pas utiliser de couleurs en dur dans les écrans.
 */
export const Colors = {
  light: {
    text: '#1B1D1F',
    textSecondary: '#5F6368',
    background: '#FAFAF8',
    surface: '#FFFFFF',
    border: '#E4E4E0',
    accent: '#2F6B4F',
    danger: '#B3261E',
    success: '#2F6B4F',
  },
  dark: {
    text: '#F1F1EF',
    textSecondary: '#A8ABAF',
    background: '#121413',
    surface: '#1C1F1D',
    border: '#2C302D',
    accent: '#7FBF9E',
    danger: '#F2B8B5',
    success: '#7FBF9E',
  },
} as const;

export type ThemeColors = (typeof Colors)['light'];

export const Spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

export const Radius = { sm: 8, md: 12, lg: 16 } as const;

export const Typography = {
  title: { fontSize: 28, lineHeight: 34, fontWeight: '600' },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const;

/** Largeur maximale du contenu (utile sur le web). */
export const MaxContentWidth = 640;

/** Taille minimale d'une cible tactile (recommandations iOS/Android). */
export const MinTouchTarget = 44;
