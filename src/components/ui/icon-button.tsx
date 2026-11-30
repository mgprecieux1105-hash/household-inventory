import { Pressable, StyleSheet } from 'react-native';

import { MinTouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './text';

/** Bouton rond à symbole (+, −, ×), cible tactile de 44 pt. */
export function IconButton({
  symbol,
  label,
  onPress,
  disabled,
  tone = 'default',
}: {
  symbol: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'default' | 'accent' | 'danger';
}) {
  const c = useTheme();
  const color = tone === 'accent' ? c.accent : tone === 'danger' ? c.danger : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        { borderColor: c.border, backgroundColor: pressed ? c.border : c.surface, opacity: disabled ? 0.4 : 1 },
      ]}
    >
      <AppText style={[styles.symbol, { color }]}>{symbol}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: MinTouchTarget,
    height: MinTouchTarget,
    borderRadius: MinTouchTarget / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbol: { fontSize: 22, lineHeight: 24, fontWeight: '600' },
});
