import { Pressable, StyleSheet, View } from 'react-native';

import { MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './text';

/** Case à cocher avec libellé, toute la ligne est cliquable. */
export function Checkbox({
  checked,
  label,
  detail,
  onToggle,
  disabled,
}: {
  checked: boolean;
  label: string;
  detail?: string;
  onToggle: () => void;
  disabled?: boolean;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled: !!disabled }}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      disabled={disabled}
      onPress={onToggle}
      style={styles.row}
    >
      <View
        style={[
          styles.box,
          { borderColor: checked ? c.accent : c.textSecondary, backgroundColor: checked ? c.accent : 'transparent' },
        ]}
      >
        {checked && <AppText style={[styles.tick, { color: c.accentText }]}>✓</AppText>}
      </View>
      <View style={styles.text}>
        <AppText
          style={[styles.label, checked && { textDecorationLine: 'line-through', color: c.textSecondary }]}
          numberOfLines={2}
        >
          {label}
        </AppText>
        {detail && (
          <AppText variant="caption" tone="secondary">
            {detail}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: MinTouchTarget + 4 },
  box: { width: 26, height: 26, borderRadius: Radius.sm - 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tick: { fontSize: 16, lineHeight: 18, fontWeight: '700' },
  text: { flex: 1, gap: 2 },
  label: { fontWeight: '600' },
});
