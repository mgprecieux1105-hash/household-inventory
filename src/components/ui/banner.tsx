import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './text';

type Tone = 'info' | 'success' | 'danger';

/** Message d'état (erreur, succès, information), annoncé par les lecteurs d'écran. */
export function Banner({ tone = 'info', message }: { tone?: Tone; message: string }) {
  const c = useTheme();
  const colors = {
    info: { bg: c.infoSurface, fg: c.info },
    success: { bg: c.successSurface, fg: c.success },
    danger: { bg: c.dangerSurface, fg: c.danger },
  }[tone];
  return (
    <View
      accessibilityRole={tone === 'danger' ? 'alert' : 'summary'}
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: colors.bg, borderColor: colors.fg }]}
    >
      <AppText style={{ color: colors.fg }}>{message}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { padding: Spacing.md, borderRadius: Radius.sm, borderLeftWidth: 4 },
});
