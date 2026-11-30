import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './text';

/** Choix unique sous forme de pastilles (filtres, unités, emplacements). */
export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
  scroll = false,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Une seule ligne défilante (filtres) plutôt qu'un retour à la ligne. */
  scroll?: boolean;
}) {
  const c = useTheme();
  const chips = options.map((o) => {
    const selected = o.value === value;
    return (
      <Pressable
        key={o.value}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={o.label}
        onPress={() => onChange(o.value)}
        style={[
          styles.chip,
          { backgroundColor: selected ? c.accent : c.surface, borderColor: selected ? c.accent : c.border },
        ]}
      >
        <AppText variant="caption" style={[styles.text, { color: selected ? c.accentText : c.text }]}>
          {o.label}
        </AppText>
      </Pressable>
    );
  });
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.wrap}>
      {!scroll && <AppText variant="label">{label}</AppText>}
      {scroll ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {chips}
        </ScrollView>
      ) : (
        <View style={[styles.row, styles.wrapRow]}>{chips}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  row: { flexDirection: 'row', gap: Spacing.sm },
  wrapRow: { flexWrap: 'wrap' },
  chip: {
    minHeight: MinTouchTarget - 4,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    justifyContent: 'center',
  },
  text: { fontSize: 15, fontWeight: '600' },
});
