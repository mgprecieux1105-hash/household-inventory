import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, Card, Chips, LoadingView, Screen, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useHouseholdId } from '@/features/households/household-context';
import { useHousehold } from '@/features/households/api';
import { can } from '@/features/households/roles';
import { newClientId, useAdjustStock, useItems } from '@/features/inventory/api';
import { expiryStatus, isLowStock, LOCATIONS, searchKey, type Location } from '@/features/inventory/constants';
import { ItemRow } from '@/features/inventory/item-row';
import { OfflineBanner } from '@/features/offline/offline-banner';
import { serverErrorMessage } from '@/lib/server-errors';

type Filter = 'tout' | Location | 'a_racheter' | 'peremption';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'tout', label: 'Tout' },
  ...(Object.keys(LOCATIONS) as Location[]).map((l) => ({ value: l as Filter, label: LOCATIONS[l] })),
  { value: 'a_racheter', label: 'À racheter' },
  { value: 'peremption', label: 'Bientôt périmés' },
];

/** Onglet Stock : tout ce qu'il y a à la maison, avec +/− en un geste. */
export default function StockScreen() {
  const id = useHouseholdId();
  const household = useHousehold(id);
  const items = useItems(id);
  const adjust = useAdjustStock(id);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('tout');
  const canWrite = can.writeInventory(household.data?.role);

  const counts = useMemo(() => {
    const list = items.data ?? [];
    return {
      low: list.filter(isLowStock).length,
      expiring: list.filter((i) => ['expired', 'soon'].includes(expiryStatus(i.expiresOn))).length,
    };
  }, [items.data]);

  const visible = useMemo(() => {
    const q = searchKey(query);
    return (items.data ?? []).filter((i) => {
      if (q && !searchKey(i.name).includes(q)) return false;
      if (filter === 'tout') return true;
      if (filter === 'a_racheter') return isLowStock(i);
      if (filter === 'peremption') return ['expired', 'soon'].includes(expiryStatus(i.expiresOn));
      return i.location === filter;
    });
  }, [items.data, query, filter]);

  if (household.isPending) return <LoadingView />;
  if (!household.data) {
    return (
      <Screen centered>
        <AppText variant="title">Foyer introuvable</AppText>
        <Button label="Retour à l’accueil" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const open = (itemId: string) =>
    router.push({ pathname: '/foyer/[id]/produit/[itemId]', params: { id, itemId } });

  return (
    <Screen>
      <View style={styles.header}>
        <AppText variant="title" style={styles.title} numberOfLines={1}>
          {household.data.name}
        </AppText>
        <Button variant="ghost" label="Mes foyers" onPress={() => router.replace('/')} />
      </View>
      <OfflineBanner />

      {(counts.low > 0 || counts.expiring > 0) && (
        <Banner
          tone="info"
          message={[
            counts.low ? `${counts.low} produit${counts.low > 1 ? 's' : ''} à racheter` : null,
            counts.expiring ? `${counts.expiring} bientôt périmé${counts.expiring > 1 ? 's' : ''}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        />
      )}
      {adjust.isError && <Banner tone="danger" message={serverErrorMessage(adjust.error)} />}

      {canWrite && (
        <Button
          label="+ Ajouter un produit"
          onPress={() => router.push({ pathname: '/foyer/[id]/produit/nouveau', params: { id } })}
        />
      )}

      <TextField
        label="Rechercher"
        placeholder="Nom du produit"
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
      />
      <Chips label="Filtrer" options={FILTERS} value={filter} onChange={setFilter} scroll />

      <Card>
        {items.isPending ? (
          <AppText tone="secondary">Chargement du stock…</AppText>
        ) : items.isError ? (
          <Banner tone="danger" message={serverErrorMessage(items.error)} />
        ) : !items.data?.length ? (
          <View style={styles.empty}>
            <AppText variant="heading">Le stock est vide</AppText>
            <AppText tone="secondary">
              Ajoutez ce que vous avez dans le frigo, le congélateur et les placards. Vous pourrez ensuite retirer ce
              que vous consommez d’un simple appui sur « − ».
            </AppText>
          </View>
        ) : visible.length === 0 ? (
          <AppText tone="secondary">Aucun produit ne correspond.</AppText>
        ) : (
          visible.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              canWrite={canWrite}
              onOpen={() => open(item.id)}
              onAdjust={(delta) =>
                adjust.mutate({
                  itemId: item.id,
                  delta,
                  reason: delta > 0 ? 'ajout' : 'consommation',
                  clientId: newClientId(),
                })
              }
            />
          ))
        )}
      </Card>
      {!!items.data?.length && (
        <AppText variant="caption" tone="secondary">
          {items.data.length} produit{items.data.length > 1 ? 's' : ''} au total
        </AppText>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  title: { flex: 1 },
  empty: { gap: Spacing.sm },
});
