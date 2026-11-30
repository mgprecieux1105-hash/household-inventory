import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './text';

/** Ligne de liste : titre, sous-titre, élément à droite ; cliquable si onPress. */
export function ListItem({
  title,
  subtitle,
  right,
  onPress,
  accessibilityHint,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  accessibilityHint?: string;
}) {
  const c = useTheme();
  const content = (
    <>
      <View style={styles.text}>
        <AppText style={styles.title} numberOfLines={2}>
          {title}
        </AppText>
        {subtitle && (
          <AppText variant="caption" tone="secondary">
            {subtitle}
          </AppText>
        )}
      </View>
      {right}
      {onPress && (
        <AppText tone="secondary" accessibilityElementsHidden importantForAccessibility="no">
          ›
        </AppText>
      )}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [styles.row, styles.pressable, { backgroundColor: pressed ? c.border : 'transparent' }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: MinTouchTarget + 8 },
  pressable: { borderRadius: Radius.sm, marginHorizontal: -Spacing.sm, paddingHorizontal: Spacing.sm },
  text: { flex: 1, gap: 2 },
  title: { fontWeight: '600' },
});
