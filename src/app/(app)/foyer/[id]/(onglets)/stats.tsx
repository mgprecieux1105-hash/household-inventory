import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Banner, Card, Chips, Screen } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useHouseholdId } from '@/features/households/household-context';
import { CATEGORIES, formatQuantity, type Category } from '@/features/inventory/constants';
import { OfflineBanner } from '@/features/offline/offline-banner';
import { useStats } from '@/features/stats/api';
import { useTheme } from '@/hooks/use-theme';
import { serverErrorMessage } from '@/lib/server-errors';

type Period = '7' | '30' | '90';
const PERIODS: { value: Period; label: string }[] = [
  { value: '7', label: '7 jours' },
  { value: '30', label: '30 jours' },
  { value: '90', label: '3 mois' },
];

function Tile({ value, label }: { value: number; label: string }) {
  const c = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: c.surface, borderColor: c.border }]} accessible accessibilityLabel={`${value} ${label}`}>
      <AppText variant="title">{value}</AppText>
      <AppText variant="caption" tone="secondary">
        {label}
      </AppText>
    </View>
  );
}

/**
 * Barres horizontales : une seule teinte (grandeur), valeur écrite en clair à
 * côté de chaque barre, donc lisible sans la couleur et par les lecteurs d'écran.
 */
function Bars({ rows }: { rows: { label: string; value: number; detail?: string }[] }) {
  const c = useTheme();
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <View style={styles.bars}>
      {rows.map((r) => (
        <View key={r.label} style={styles.barRow} accessible accessibilityLabel={`${r.label} : ${r.detail ?? r.value}`}>
          <View style={styles.barText}>
            <AppText numberOfLines={1} style={styles.barLabel}>
              {r.label}
            </AppText>
            <AppText variant="caption" tone="secondary">
              {r.detail ?? r.value}
            </AppText>
          </View>
          <View style={[styles.track, { backgroundColor: c.border }]}>
            <View style={[styles.bar, { backgroundColor: c.accent, width: `${Math.max((r.value / max) * 100, 3)}%` }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const weekLabel = (iso: string) =>
  `Sem. du ${new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;

/** Onglet Statistiques : consommation, pertes et achats sur une période. */
export default function StatsScreen() {
  const id = useHouseholdId();
  const [period, setPeriod] = useState<Period>('30');
  const stats = useStats(id, Number(period));
  const s = stats.data;

  const consumed = s?.byReason.consommation ?? 0;
  const added = (s?.byReason.ajout ?? 0) + (s?.byReason.courses ?? 0) + (s?.byReason.creation ?? 0);
  const lost = s?.byReason.perte ?? 0;
  const categories = Object.entries(s?.byCategory ?? {})
    .map(([k, v]) => ({ label: CATEGORIES[k as Category] ?? 'Autre', value: Number(v) }))
    .sort((a, b) => b.value - a.value);

  return (
    <Screen>
      <AppText variant="title">Statistiques</AppText>
      <OfflineBanner />
      <Chips label="Période" options={PERIODS} value={period} onChange={setPeriod} />

      {stats.isError && <Banner tone="danger" message={serverErrorMessage(stats.error)} />}
      {stats.isPending ? (
        <AppText tone="secondary">Calcul en cours…</AppText>
      ) : s ? (
        <>
          <View style={styles.tiles}>
            <Tile value={consumed} label="consommations" />
            <Tile value={added} label="ajouts au stock" />
          </View>
          <View style={styles.tiles}>
            <Tile value={s.shoppingBought} label="articles achetés" />
            <Tile value={lost} label="produits jetés" />
          </View>

          <Card>
            <AppText variant="heading">Les plus consommés</AppText>
            {s.topConsumed.length ? (
              <Bars
                rows={s.topConsumed.map((t) => ({
                  label: t.name,
                  value: t.gestures,
                  detail: t.unit ? formatQuantity(t.quantity, t.unit) : `${t.gestures} fois`,
                }))}
              />
            ) : (
              <AppText tone="secondary">Aucune consommation enregistrée sur la période.</AppText>
            )}
          </Card>

          <Card>
            <AppText variant="heading">Consommation par catégorie</AppText>
            {categories.length ? (
              <Bars rows={categories.map((c) => ({ ...c, detail: `${c.value} fois` }))} />
            ) : (
              <AppText tone="secondary">Rien à afficher pour l’instant.</AppText>
            )}
          </Card>

          <Card>
            <AppText variant="heading">Consommation par semaine</AppText>
            {s.weekly.some((w) => w.consumed > 0) ? (
              <Bars rows={s.weekly.map((w) => ({ label: weekLabel(w.week), value: w.consumed, detail: `${w.consumed} consommations, ${w.added} ajouts` }))} />
            ) : (
              <AppText tone="secondary">Rien à afficher pour l’instant.</AppText>
            )}
          </Card>

          <Card>
            <AppText variant="heading">Gaspillage</AppText>
            {s.losses.length ? (
              s.losses.map((l) => (
                <AppText key={l.name}>
                  {l.name} : {l.unit ? formatQuantity(l.quantity, l.unit) : l.quantity}
                </AppText>
              ))
            ) : (
              <AppText tone="secondary">Rien n’a été jeté sur la période. Bravo !</AppText>
            )}
            {s.stock.expired > 0 && (
              <AppText tone="danger">
                {s.stock.expired} produit{s.stock.expired > 1 ? 's' : ''} périmé{s.stock.expired > 1 ? 's' : ''} encore en stock.
              </AppText>
            )}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: Spacing.sm },
  tile: { flex: 1, borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md, gap: 2 },
  bars: { gap: Spacing.md },
  barRow: { gap: Spacing.xs },
  barText: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
  barLabel: { flex: 1, fontWeight: '600' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4 },
});
