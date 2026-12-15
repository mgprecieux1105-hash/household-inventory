import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, Card, ListItem, LoadingView, Screen } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { alertCount, computeAlerts } from '@/features/alerts/alerts';
import { useActivity } from '@/features/dashboard/api';
import { useHousehold, useMembers } from '@/features/households/api';
import { useHouseholdId } from '@/features/households/household-context';
import { can } from '@/features/households/roles';
import { useItems, type Item } from '@/features/inventory/api';
import { expiryLabel, formatDateFr, formatQuantity, MOVEMENT_REASONS } from '@/features/inventory/constants';
import { useInventorySessions } from '@/features/inventory-sessions/api';
import { useInventoryDue } from '@/features/notifications/use-inventory-due';
import { OfflineBanner } from '@/features/offline/offline-banner';
import { useShopping } from '@/features/shopping/api';
import { useTheme } from '@/hooks/use-theme';
import { serverErrorMessage } from '@/lib/server-errors';

const when = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function Tile({ value, label, tone }: { value: number; label: string; tone?: 'danger' }) {
  const c = useTheme();
  return (
    <View
      style={[styles.tile, { backgroundColor: c.surface, borderColor: c.border }]}
      accessible
      accessibilityLabel={`${value} ${label}`}
    >
      <AppText variant="title" tone={tone && value > 0 ? 'danger' : 'default'}>
        {value}
      </AppText>
      <AppText variant="caption" tone="secondary">
        {label}
      </AppText>
    </View>
  );
}

/** Accueil du foyer : ce qui demande de l'attention, en un coup d'œil. */
export default function DashboardScreen() {
  const id = useHouseholdId();
  const household = useHousehold(id);
  const items = useItems(id);
  const shopping = useShopping(id);
  const sessions = useInventorySessions(id);
  const activity = useActivity(id);
  const members = useMembers(id);
  const dueOn = useInventoryDue(id);

  const alerts = useMemo(() => computeAlerts(items.data ?? [], { dueOn }), [items.data, dueOn]);
  const names = new Map((members.data ?? []).map((m) => [m.userId, m.displayName]));

  if (household.isPending) return <LoadingView />;
  if (!household.data) {
    return (
      <Screen centered>
        <AppText variant="title">Foyer introuvable</AppText>
        <AppText tone="secondary">Ce foyer n’existe pas ou vous n’en faites plus partie.</AppText>
        <Button label="Retour à l’accueil" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const role = household.data.role;
  const openItem = (itemId: string) =>
    router.push({ pathname: '/foyer/[id]/produit/[itemId]', params: { id, itemId } });
  const openInventory = () => router.push({ pathname: '/foyer/[id]/inventaire', params: { id } });
  const toBuy = (shopping.data ?? []).filter((s) => !s.checked).length;
  const openSession = sessions.data?.open;

  const alertRows = (list: Item[], detail: (i: Item) => string) =>
    list.slice(0, 5).map((i) => (
      <ListItem key={i.id} title={i.name} subtitle={detail(i)} onPress={() => openItem(i.id)} accessibilityHint="Ouvre la fiche du produit" />
    ));

  return (
    <Screen>
      <View style={styles.header}>
        <AppText variant="title" style={styles.title} numberOfLines={1}>
          {household.data.name}
        </AppText>
        <Button variant="ghost" label="Mes foyers" onPress={() => router.replace('/')} />
      </View>
      <OfflineBanner />
      {items.isError && <Banner tone="danger" message={serverErrorMessage(items.error)} />}

      <View style={styles.tiles}>
        <Tile value={items.data?.length ?? 0} label="produits" />
        <Tile value={alerts.lowStock.length} label="à racheter" tone="danger" />
        <Tile value={toBuy} label="sur la liste" />
      </View>

      {openSession && (
        <Card>
          <AppText variant="heading">Inventaire en cours</AppText>
          <AppText tone="secondary">Commencé le {when(openSession.startedAt)}.</AppText>
          <Button label="Continuer l’inventaire" onPress={openInventory} />
        </Card>
      )}

      <Card>
        <AppText variant="heading">À surveiller</AppText>
        {items.isPending ? (
          <AppText tone="secondary">Chargement…</AppText>
        ) : alertCount(alerts) === 0 ? (
          <AppText tone="secondary">
            {items.data?.length ? 'Tout va bien : rien de périmé, rien à racheter.' : 'Ajoutez vos produits pour suivre les dates et les quantités.'}
          </AppText>
        ) : (
          <>
            {alerts.expired.length > 0 && (
              <AppText variant="label" tone="danger">
                Périmés ({alerts.expired.length})
              </AppText>
            )}
            {alertRows(alerts.expired, (i) => expiryLabel(i.expiresOn) ?? '')}
            {alerts.expiringSoon.length > 0 && (
              <AppText variant="label" tone="danger">
                À consommer vite ({alerts.expiringSoon.length})
              </AppText>
            )}
            {alertRows(alerts.expiringSoon, (i) => expiryLabel(i.expiresOn) ?? '')}
            {alerts.lowStock.length > 0 && (
              <AppText variant="label" tone="danger">
                À racheter ({alerts.lowStock.length})
              </AppText>
            )}
            {alertRows(alerts.lowStock, (i) => `Reste ${formatQuantity(i.quantity, i.unit)}`)}
            {alerts.lowStock.length > 0 && can.writeShopping(role) && (
              <Button
                variant="secondary"
                label="Préparer la liste de courses"
                onPress={() => router.push({ pathname: '/foyer/[id]/courses', params: { id } })}
              />
            )}
            {alerts.inventoryOverdue && !openSession && (
              <AppText tone="danger">Inventaire à faire (prévu le {formatDateFr(alerts.inventoryDueOn)}).</AppText>
            )}
          </>
        )}
      </Card>

      <Card>
        <AppText variant="heading">Inventaire</AppText>
        <AppText tone="secondary">
          {sessions.data?.lastValidated?.closedAt
            ? `Dernier inventaire le ${when(sessions.data.lastValidated.closedAt)}.`
            : 'Aucun inventaire validé pour l’instant.'}
          {dueOn ? ` Prochain prévu le ${formatDateFr(dueOn)}.` : ''}
        </AppText>
        {!openSession && (
          <Button
            variant="secondary"
            label={can.manageInventorySessions(role) ? 'Faire l’inventaire' : 'Voir l’inventaire'}
            onPress={openInventory}
          />
        )}
      </Card>

      <Card>
        <AppText variant="heading">Activité récente</AppText>
        {activity.isPending ? (
          <AppText tone="secondary">Chargement…</AppText>
        ) : !activity.data?.length ? (
          <AppText tone="secondary">Aucun mouvement de stock pour l’instant.</AppText>
        ) : (
          activity.data.map((m) => (
            <ListItem
              key={m.id}
              title={`${m.itemName} : ${m.delta > 0 ? '+' : '−'}${Math.abs(m.delta).toLocaleString('fr-FR')}`}
              subtitle={`${MOVEMENT_REASONS[m.reason] ?? m.reason} · ${names.get(m.actorId ?? '') ?? 'Ancien membre'} · ${when(m.createdAt)}`}
              onPress={m.itemId ? () => openItem(m.itemId!) : undefined}
            />
          ))
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  title: { flex: 1 },
  tiles: { flexDirection: 'row', gap: Spacing.sm },
  tile: { flex: 1, borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md, gap: 2, alignItems: 'flex-start' },
});
