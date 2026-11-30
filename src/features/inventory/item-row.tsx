import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, IconButton } from '@/components/ui';
import { MinTouchTarget, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { Item } from './api';
import { expiryLabel, expiryStatus, formatQuantity, isLowStock, LOCATIONS, stepFor } from './constants';

/** Ligne de stock : nom, emplacement/péremption, et +/− en un geste. */
export function ItemRow({
  item,
  canWrite,
  onOpen,
  onAdjust,
}: {
  item: Item;
  canWrite: boolean;
  onOpen: () => void;
  onAdjust: (delta: number) => void;
}) {
  const c = useTheme();
  const status = expiryStatus(item.expiresOn);
  const expiry = expiryLabel(item.expiresOn);
  const low = isLowStock(item);
  const step = stepFor(item.unit);
  const empty = item.quantity === 0;

  return (
    <View style={[styles.row, { borderBottomColor: c.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, ${formatQuantity(item.quantity, item.unit)}, ${LOCATIONS[item.location]}${expiry ? `, ${expiry}` : ''}${low ? ', à racheter' : ''}`}
        accessibilityHint="Ouvre la fiche du produit"
        onPress={onOpen}
        style={styles.main}
      >
        <AppText style={[styles.name, empty && { color: c.textSecondary }]} numberOfLines={2}>
          {item.name}
        </AppText>
        <AppText variant="caption" tone="secondary" numberOfLines={2}>
          {LOCATIONS[item.location]}
          {expiry ? ' · ' : ''}
          {expiry && (
            <AppText
              variant="caption"
              tone={status === 'expired' || status === 'soon' ? 'danger' : 'secondary'}
              style={status !== 'ok' ? styles.strong : undefined}
            >
              {expiry}
            </AppText>
          )}
        </AppText>
        {low && (
          <AppText variant="caption" tone="danger" style={styles.strong}>
            {empty ? 'Épuisé' : 'Stock bas'}
          </AppText>
        )}
      </Pressable>
      <View style={styles.qty}>
        {canWrite && (
          <IconButton
            symbol="−"
            label={`Retirer ${formatQuantity(step, item.unit)} de ${item.name}`}
            onPress={() => onAdjust(-step)}
            disabled={empty}
          />
        )}
        <AppText style={styles.qtyText} accessibilityElementsHidden importantForAccessibility="no">
          {formatQuantity(item.quantity, item.unit)}
        </AppText>
        {canWrite && (
          <IconButton
            symbol="+"
            tone="accent"
            label={`Ajouter ${formatQuantity(step, item.unit)} de ${item.name}`}
            onPress={() => onAdjust(step)}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: MinTouchTarget + 16,
  },
  main: { flex: 1, gap: 2, minHeight: MinTouchTarget, justifyContent: 'center' },
  name: { fontWeight: '600' },
  strong: { fontWeight: '600' },
  qty: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  qtyText: { minWidth: 64, textAlign: 'center', fontWeight: '600', fontVariant: ['tabular-nums'] },
});
