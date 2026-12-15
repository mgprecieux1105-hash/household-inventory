import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, Card, Checkbox, IconButton, LoadingView, Screen, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useHouseholdId } from '@/features/households/household-context';
import { useHousehold } from '@/features/households/api';
import { can } from '@/features/households/roles';
import { newClientId, useItems } from '@/features/inventory/api';
import { formatQuantity, parseNumberFr, UNITS } from '@/features/inventory/constants';
import {
  useAddLowStock,
  useAddShopping,
  useClearChecked,
  useDeleteShopping,
  useShopping,
  useToggleShopping,
  type ShoppingItem,
} from '@/features/shopping/api';
import { OfflineBanner } from '@/features/offline/offline-banner';
import { serverErrorMessage } from '@/lib/server-errors';

/** Onglet Courses : liste partagée du foyer. */
export default function ShoppingScreen() {
  const id = useHouseholdId();
  const household = useHousehold(id);
  const list = useShopping(id);
  const items = useItems(id);
  const add = useAddShopping(id);
  const toggle = useToggleShopping(id);
  const del = useDeleteShopping(id);
  const clear = useClearChecked(id);
  const lowStock = useAddLowStock(id);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [lowResult, setLowResult] = useState<string | null>(null);
  // Article lié au stock qu'on vient de cocher : proposer de le ranger.
  const [storing, setStoring] = useState<{ row: ShoppingItem; qty: string; error?: string } | null>(null);

  const canWrite = can.writeShopping(household.data?.role);
  const open = useMemo(() => (list.data ?? []).filter((s) => !s.checked), [list.data]);
  const done = useMemo(() => (list.data ?? []).filter((s) => s.checked), [list.data]);
  const unitOf = (s: ShoppingItem) => s.unit ?? items.data?.find((i) => i.id === s.itemId)?.unit ?? null;

  const error = [add, toggle, del, clear, lowStock].find((m) => m.isError)?.error;

  function addItem() {
    const v = name.trim();
    if (!v) return setNameError('Saisissez un article.');
    setNameError(undefined);
    // Si le nom correspond à un produit du stock, on les relie.
    const match = items.data?.find((i) => i.name.toLowerCase() === v.toLowerCase());
    add.mutate({ name: v, itemId: match?.id ?? null }, { onSuccess: () => setName('') });
  }

  function check(row: ShoppingItem) {
    if (!row.checked && row.itemId && can.writeInventory(household.data?.role)) {
      setStoring({ row, qty: String(row.quantity ?? 1).replace('.', ',') });
      return;
    }
    toggle.mutate({ id: row.id, checked: !row.checked });
  }

  function confirmStore(addToStock: boolean) {
    if (!storing) return;
    let qty: number | null = null;
    if (addToStock) {
      const n = parseNumberFr(storing.qty);
      if (n === null || Number.isNaN(n) || n <= 0) {
        return setStoring({ ...storing, error: 'Quantité invalide.' });
      }
      qty = n;
    }
    toggle.mutate({ id: storing.row.id, checked: true, addToStock: qty, clientId: newClientId() });
    setStoring(null);
  }

  if (household.isPending || list.isPending) return <LoadingView />;

  return (
    <Screen>
      <AppText variant="title">Courses</AppText>
      <OfflineBanner />
      {error && <Banner tone="danger" message={serverErrorMessage(error)} />}

      {canWrite && (
        <Card>
          <TextField
            label="Ajouter un article"
            placeholder="Ex. : Pain, Lessive…"
            value={name}
            onChangeText={setName}
            error={nameError}
            autoCapitalize="sentences"
            returnKeyType="done"
            onSubmitEditing={addItem}
            maxLength={120}
          />
          <Button label="Ajouter à la liste" onPress={addItem} loading={add.isPending} />
          <Button
            variant="secondary"
            label="Ajouter ce qui manque dans le stock"
            loading={lowStock.isPending}
            onPress={() =>
              lowStock.mutate(undefined, {
                onSuccess: (n) =>
                  setLowResult(
                    n === 0
                      ? 'Rien à ajouter : aucun produit n’est sous son stock minimum.'
                      : `${n} produit${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''} à la liste.`,
                  ),
              })
            }
          />
          {lowResult && <Banner tone="info" message={lowResult} />}
        </Card>
      )}

      {storing && (
        <Card>
          <AppText variant="heading">Ranger « {storing.row.name} » dans le stock ?</AppText>
          <TextField
            label={`Quantité achetée${unitOf(storing.row) ? ` (${UNITS[unitOf(storing.row)!].many})` : ''}`}
            value={storing.qty}
            onChangeText={(qty) => setStoring({ ...storing, qty, error: undefined })}
            error={storing.error}
            keyboardType="decimal-pad"
          />
          <Button label="Oui, ajouter au stock" onPress={() => confirmStore(true)} />
          <Button variant="ghost" label="Non, juste cocher" onPress={() => confirmStore(false)} />
        </Card>
      )}

      <Card>
        <AppText variant="heading">À acheter ({open.length})</AppText>
        {open.length === 0 ? (
          <AppText tone="secondary">La liste est vide.</AppText>
        ) : (
          open.map((s) => (
            <Row key={s.id} row={s} unit={unitOf(s)} canWrite={canWrite} onCheck={() => check(s)} onDelete={() => del.mutate(s.id)} />
          ))
        )}
      </Card>

      {done.length > 0 && (
        <Card>
          <AppText variant="heading">Dans le panier ({done.length})</AppText>
          {done.map((s) => (
            <Row key={s.id} row={s} unit={unitOf(s)} canWrite={canWrite} onCheck={() => check(s)} onDelete={() => del.mutate(s.id)} />
          ))}
          {canWrite && (
            <Button variant="secondary" label="Retirer les articles cochés" loading={clear.isPending} onPress={() => clear.mutate()} />
          )}
        </Card>
      )}
    </Screen>
  );
}

function Row({
  row,
  unit,
  canWrite,
  onCheck,
  onDelete,
}: {
  row: ShoppingItem;
  unit: keyof typeof UNITS | null;
  canWrite: boolean;
  onCheck: () => void;
  onDelete: () => void;
}) {
  const detail = [row.quantity && unit ? formatQuantity(row.quantity, unit) : null, row.itemId ? 'lié au stock' : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <View style={styles.row}>
      <Checkbox checked={row.checked} label={row.name} detail={detail || undefined} onToggle={onCheck} disabled={!canWrite} />
      {canWrite && <IconButton symbol="×" label={`Supprimer ${row.name} de la liste`} onPress={onDelete} tone="danger" />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
