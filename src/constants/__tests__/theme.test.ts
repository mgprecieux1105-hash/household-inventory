import { describe, expect, it } from '@jest/globals';

import { Colors } from '../theme';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Contraste WCAG AA (4,5:1) pour tout texte affiché sur son fond.
describe.each(['light', 'dark'] as const)('contrastes du thème %s', (mode) => {
  const c = Colors[mode];
  const pairs: [string, string, string][] = [
    ['text / background', c.text, c.background],
    ['text / surface', c.text, c.surface],
    ['textSecondary / background', c.textSecondary, c.background],
    ['textSecondary / surface', c.textSecondary, c.surface],
    ['accent / surface', c.accent, c.surface],
    ['accent / background', c.accent, c.background],
    ['accentText / accent', c.accentText, c.accent],
    ['danger / surface', c.danger, c.surface],
    ['danger / dangerSurface', c.danger, c.dangerSurface],
    ['success / successSurface', c.success, c.successSurface],
    ['info / infoSurface', c.info, c.infoSurface],
  ];
  it.each(pairs)('%s ≥ 4,5', (_name, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});
