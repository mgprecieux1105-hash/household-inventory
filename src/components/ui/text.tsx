import { Text as RNText, type TextProps } from 'react-native';

import { Typography, type ThemeColors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Variant = keyof typeof Typography;
type Tone = 'default' | 'secondary' | 'danger' | 'success' | 'accent';

const toneColor = (c: ThemeColors, tone: Tone) =>
  ({ default: c.text, secondary: c.textSecondary, danger: c.danger, success: c.success, accent: c.accent })[tone];

export type AppTextProps = TextProps & { variant?: Variant; tone?: Tone };

/** Texte de l'app : typographie et couleur viennent toujours des jetons. */
export function AppText({ variant = 'body', tone = 'default', style, ...rest }: AppTextProps) {
  const c = useTheme();
  return (
    <RNText
      accessibilityRole={variant === 'title' || variant === 'heading' ? 'header' : undefined}
      maxFontSizeMultiplier={1.6}
      style={[Typography[variant], { color: toneColor(c, tone) }, style]}
      {...rest}
    />
  );
}
