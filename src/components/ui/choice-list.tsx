import { Pressable, StyleSheet, View } from 'react-native';

import { MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './text';

export type Choice<T extends string> = { value: T; label: string; description?: string };

/** Choix unique parmi quelques options (boutons radio accessibles). */
export function ChoiceList<T extends string>({
  label,
  choices,
  value,
  onChange,
}: {
  label: string;
  choices: Choice<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const c = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.wrap}>
      <AppText variant="label">{label}</AppText>
      {choices.map((choice) => {
        const selected = choice.value === value;
        return (
          <Pressable
            key={choice.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={choice.description ? `${choice.label}. ${choice.description}` : choice.label}
            onPress={() => onChange(choice.value)}
            style={[
              styles.option,
              { borderColor: selected ? c.accent : c.border, backgroundColor: c.surface, borderWidth: selected ? 2 : 1 },
            ]}
          >
            <View style={[styles.dot, { borderColor: selected ? c.accent : c.textSecondary }]}>
              {selected && <View style={[styles.dotInner, { backgroundColor: c.accent }]} />}
            </View>
            <View style={styles.text}>
              <AppText style={styles.optionLabel}>{choice.label}</AppText>
              {choice.description && (
                <AppText variant="caption" tone="secondary">
                  {choice.description}
                </AppText>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.sm,
    minHeight: MinTouchTarget + 4,
  },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dotInner: { width: 10, height: 10, borderRadius: 5 },
  text: { flex: 1, gap: 2 },
  optionLabel: { fontWeight: '600' },
});
