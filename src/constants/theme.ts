/**
 * Jetons de design. Les écrans n'utilisent jamais de couleur ni de taille en
 * dur : ils passent par ces jetons et par les composants de src/components/ui.
 * Contrastes texte/fond vérifiés au niveau AA (4,5:1) dans les deux thèmes.
 */
export const Colors = {
  light: {
    text: '#1B1D1F',
    textSecondary: '#5F6368',
    background: '#FAFAF8',
    surface: '#FFFFFF',
    border: '#E4E4E0',
    accent: '#2F6B4F',
    accentText: '#FFFFFF',
    danger: '#B3261E',
    dangerSurface: '#FCEEEE',
    success: '#2F6B4F',
    successSurface: '#E9F3EE',
    info: '#1F5A8A',
    infoSurface: '#EAF2F9',
    focus: '#1F5A8A',
  },
  dark: {
    text: '#F1F1EF',
    textSecondary: '#A8ABAF',
    background: '#121413',
    surface: '#1C1F1D',
    border: '#2C302D',
    accent: '#7FBF9E',
    accentText: '#0E1A14',
    danger: '#F2B8B5',
    dangerSurface: '#3A1E1D',
    success: '#7FBF9E',
    successSurface: '#1A2E24',
    info: '#9CC7EC',
    infoSurface: '#1A2633',
    focus: '#9CC7EC',
  },
} as const;

export type ThemeColors = { [K in keyof (typeof Colors)['light']]: string };

export const Spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

export const Radius = { sm: 8, md: 12, lg: 16 } as const;

export const Typography = {
  title: { fontSize: 28, lineHeight: 34, fontWeight: '600' },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const;

/** Largeur maximale du contenu (utile sur le web). */
export const MaxContentWidth = 640;

/** Taille minimale d'une cible tactile (recommandations iOS/Android). */
export const MinTouchTarget = 44;
