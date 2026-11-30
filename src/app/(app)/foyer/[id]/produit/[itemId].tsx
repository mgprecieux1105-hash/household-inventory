import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, Card, LoadingView, Screen, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useHouseholdId } from '@/features/households/household-context';
import { useHousehold, useMembers } from '@/features/households/api';
import { can } from '@/features/households/roles';
import { newClientId, useAdjustStock, useDeleteItem, useItem, useMovements, useSaveItem } from '@/features/inventory/api';
import { formatQuantity, parseNumberFr } from '@/features/inventory/constants';
import { ItemForm } from '@/features/inventory/item-form';
import { useAddShopping } from '@/features/shopping/api';
import { serverErrorMessage } from '@/lib/server-errors';

const REASONS = {
  creation: 'Ajout initial',
  ajout: 'Ajout',
  consommation: 'Consommé',
  correction: 'Correction',
  perte: 'Jeté',
  courses: 'Courses',
} as const;

const when = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function ItemScreen() {
  const id = useHouseholdId();
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  const household = useHousehold(id);
  const item = useItem(id, itemId);
  const members = useMembers(id);
  const movements = useMovements(itemId);
  const save = useSaveItem(id);
  const adjust = useAdjustStock(id);
  const remove = useDeleteItem(id);
  const addShopping = useAddShopping(id);
  const [count, setCount] = useState('');
  const [countError, setCountError] = useState<string | undefined>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saved, setSaved] = useState(false);
  const [addedToList, setAddedToList] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/foyer/[id]', params: { id } }));

  if (item.isPending || household.isPending) return <LoadingView />;
  if (!item.data) {
    return (
      <Screen centered>
        <AppText variant="title">Produit introuvable</AppText>
        <AppText tone="secondary">Il a peut-être été supprimé par un autre membre.</AppText>
        <Button label="Retour au stock" onPress={back} />
      </Screen>
    );
  }

  const it = item.data;
  const role = household.data?.role;
  const names = new Map((members.data ?? []).map((m) => [m.userId, m.displayName]));

  function setExactCount() {
    const n = parseNumberFr(count);
    if (n === null || Number.isNaN(n)) return setCountError('Nombre invalide (ex. : 2 ou 1,5).');
    setCountError(undefined);
    const delta = n - it.quantity;
    if (delta === 0) return setCount('');
    adjust.mutate(
      { itemId: it.id, delta, reason: 'correction', clientId: newClientId() },
      { onSuccess: () => setCount('') },
    );
  }

  return (
    <Screen>
      <Button variant="ghost" label="‹ Retour au stock" onPress={back} />
      <AppText variant="title">{it.name}</AppText>

      <Card>
        <AppText variant="heading">En stock : {formatQuantity(it.quantity, it.unit)}</AppText>
        {adjust.isError && <Banner tone="danger" message={serverErrorMessage(adjust.error)} />}
        {can.writeInventory(role) && (
          <>
            <View style={styles.inline}>
              <View style={styles.flex}>
                <TextField
                  label="Corriger le stock (quantité exacte)"
                  value={count}
                  onChangeText={setCount}
                  error={countError}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  onSubmitEditing={setExactCount}
                />
              </View>
            </View>
            <Button variant="secondary" label="Enregistrer la quantité" onPress={setExactCount} loading={adjust.isPending} />
            {it.quantity > 0 && (
              <Button
                variant="ghost"
                label="Tout jeter (périmé, abîmé…)"
                onPress={() =>
                  adjust.mutate({ itemId: it.id, delta: -it.quantity, reason: 'perte', clientId: newClientId() })
                }
              />
            )}
          </>
        )}
        {can.writeShopping(role) && (
          <>
            {addShopping.isError && <Banner tone="danger" message={serverErrorMessage(addShopping.error)} />}
            {addedToList ? (
              <Banner tone="success" message="Ajouté à la liste de courses." />
            ) : (
              <Button
                variant="ghost"
                label="Ajouter à la liste de courses"
                loading={addShopping.isPending}
                onPress={() =>
                  addShopping.mutate({ name: it.name, itemId: it.id }, { onSuccess: () => setAddedToList(true) })
                }
              />
            )}
          </>
        )}
      </Card>

      {can.writeInventory(role) && (
        <Card>
          <AppText variant="heading">Fiche du produit</AppText>
          {saved && <Banner tone="success" message="Modifications enregistrées." />}
          <ItemForm
            initial={it}
            submitLabel="Enregistrer les modifications"
            submitting={save.isPending}
            serverError={save.isError ? serverErrorMessage(save.error) : null}
            onSubmit={(input) => save.mutate({ id: it.id, input }, { onSuccess: () => setSaved(true) })}
          />
        </Card>
      )}

      <Card>
        <AppText variant="heading">Historique</AppText>
        {movements.isPending ? (
          <AppText tone="secondary">Chargement…</AppText>
        ) : !movements.data?.length ? (
          <AppText tone="secondary">Aucun mouvement pour l’instant.</AppText>
        ) : (
          movements.data.map((m) => (
            <View key={m.id} style={styles.movement}>
              <View style={styles.flex}>
                <AppText>
                  {REASONS[m.reason]} : {m.delta > 0 ? '+' : '−'}
                  {formatQuantity(Math.abs(m.delta), it.unit)}
                </AppText>
                <AppText variant="caption" tone="secondary">
                  {when(m.createdAt)}
                  {m.actorId && names.get(m.actorId) ? ` · ${names.get(m.actorId)}` : ''}
                </AppText>
              </View>
              <AppText variant="caption" tone="secondary">
                reste {formatQuantity(m.quantityAfter, it.unit)}
              </AppText>
            </View>
          ))
        )}
      </Card>

      {can.deleteInventory(role) && (
        <Card>
          {remove.isError && <Banner tone="danger" message={serverErrorMessage(remove.error)} />}
          {confirmDelete ? (
            <>
              <AppText>Supprimer « {it.name} » du stock ? L’historique est conservé.</AppText>
              <Button
                variant="danger"
                label="Oui, supprimer le produit"
                loading={remove.isPending}
                onPress={() => remove.mutate(it.id, { onSuccess: back })}
              />
              <Button variant="ghost" label="Annuler" onPress={() => setConfirmDelete(false)} />
            </>
          ) : (
            <Button variant="danger" label="Supprimer ce produit" onPress={() => setConfirmDelete(true)} />
          )}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-end' },
  flex: { flex: 1 },
  movement: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xs },
});
