import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, Card, Chips, LoadingView, Screen, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useHousehold } from '@/features/households/api';
import { useHouseholdId } from '@/features/households/household-context';
import { can } from '@/features/households/roles';
import { useItems, type Item } from '@/features/inventory/api';
import { formatDateFr, formatQuantity, LOCATIONS, parseNumberFr, searchKey } from '@/features/inventory/constants';
import {
  useCancelInventory,
  useInventoryCounts,
  useInventorySessions,
  useSetCount,
  useSetInventoryFrequency,
  useStartInventory,
  useValidateInventory,
} from '@/features/inventory-sessions/api';
import { useInventoryDue } from '@/features/notifications/use-inventory-due';
import { OfflineBanner } from '@/features/offline/offline-banner';
import { useTheme } from '@/hooks/use-theme';
import { serverErrorMessage } from '@/lib/server-errors';

type Frequency = 'off' | '7' | '14' | '30' | '60';
const FREQUENCIES: { value: Frequency; label: string }[] = [
  { value: 'off', label: 'Pas de rappel' },
  { value: '7', label: 'Chaque semaine' },
  { value: '14', label: 'Toutes les 2 semaines' },
  { value: '30', label: 'Chaque mois' },
  { value: '60', label: 'Tous les 2 mois' },
];

type Filter = 'todo' | 'diff' | 'all';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'todo', label: 'À compter' },
  { value: 'diff', label: 'Écarts' },
  { value: 'all', label: 'Tout' },
];

const when = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

function CountRow({
  item,
  counted,
  canWrite,
  onCount,
}: {
  item: Item;
  counted: number | null;
  canWrite: boolean;
  onCount: (value: number | null) => void;
}) {
  const c = useTheme();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | undefined>();
  const diff = counted === null ? 0 : counted - item.quantity;

  function submit() {
    const n = parseNumberFr(value);
    if (n === null || Number.isNaN(n)) return setError('Nombre invalide (ex. : 2 ou 1,5).');
    setError(undefined);
    setEditing(false);
    setValue('');
    onCount(n);
  }

  return (
    <View style={[styles.row, { borderBottomColor: c.border }]}>
      <AppText style={styles.name}>{item.name}</AppText>
      <AppText variant="caption" tone="secondary">
        {LOCATIONS[item.location]} · prévu : {formatQuantity(item.quantity, item.unit)}
      </AppText>
      {counted !== null && (
        <AppText variant="caption" tone={diff === 0 ? 'success' : 'danger'} style={styles.name}>
          Compté : {formatQuantity(counted, item.unit)}
          {diff !== 0 ? ` (${diff > 0 ? '+' : '−'}${Math.abs(diff).toLocaleString('fr-FR')})` : ' ✓'}
        </AppText>
      )}
      {canWrite &&
        (editing ? (
          <View style={styles.edit}>
            <TextField
              label={`Quantité comptée (${formatQuantity(2, item.unit).replace(/^2 /, '')})`}
              value={value}
              onChangeText={setValue}
              error={error}
              keyboardType="decimal-pad"
              returnKeyType="done"
              onSubmitEditing={submit}
              autoFocus
            />
            <View style={styles.actions}>
              <Button label="Enregistrer" onPress={submit} />
              <Button variant="ghost" label="Annuler" onPress={() => setEditing(false)} />
            </View>
          </View>
        ) : (
          <View style={styles.actions}>
            {counted === null ? (
              <Button variant="secondary" label="C’est juste" onPress={() => onCount(item.quantity)} accessibilityHint={`Confirme ${formatQuantity(item.quantity, item.unit)}`} />
            ) : (
              <Button variant="ghost" label="Effacer" onPress={() => onCount(null)} />
            )}
            <Button variant="ghost" label="Autre quantité" onPress={() => setEditing(true)} />
          </View>
        ))}
    </View>
  );
}

/** Inventaire périodique : on compte ce qu'il y a vraiment, puis on valide. */
export default function InventoryScreen() {
  const id = useHouseholdId();
  const household = useHousehold(id);
  const items = useItems(id);
  const sessions = useInventorySessions(id);
  const open = sessions.data?.open ?? null;
  const counts = useInventoryCounts(open?.id ?? null);
  const dueOn = useInventoryDue(id);
  const start = useStartInventory(id);
  const setCount = useSetCount();
  const validate = useValidateInventory(id);
  const cancel = useCancelInventory(id);
  const frequency = useSetInventoryFrequency(id);
  const [filter, setFilter] = useState<Filter>('todo');
  const [query, setQuery] = useState('');
  const [confirm, setConfirm] = useState<'validate' | 'cancel' | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const role = household.data?.role;
  const manage = can.manageInventorySessions(role);
  const canWrite = can.writeInventory(role);
  const countMap = useMemo(() => new Map((counts.data ?? []).map((c) => [c.itemId, c.counted])), [counts.data]);
  const all = useMemo(() => items.data ?? [], [items.data]);
  const done = all.filter((i) => countMap.get(i.id) != null).length;
  const corrections = all.filter((i) => {
    const n = countMap.get(i.id);
    return n != null && n !== i.quantity;
  }).length;

  const visible = useMemo(() => {
    const q = searchKey(query);
    return all.filter((i) => {
      if (q && !searchKey(i.name).includes(q)) return false;
      const n = countMap.get(i.id);
      if (filter === 'todo') return n == null;
      if (filter === 'diff') return n != null && n !== i.quantity;
      return true;
    });
  }, [all, countMap, filter, query]);

  const back = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/foyer/[id]', params: { id } }));
  const error = start.error ?? validate.error ?? cancel.error ?? frequency.error ?? setCount.error;

  if (household.isPending || sessions.isPending) return <LoadingView />;

  const every = household.data?.inventoryEveryDays;
  const currentFrequency = (FREQUENCIES.find((f) => f.value === String(every))?.value ?? 'off') as Frequency;

  return (
    <Screen>
      <Button variant="ghost" label="‹ Retour" onPress={back} />
      <AppText variant="title">Inventaire</AppText>
      <OfflineBanner />
      {error && <Banner tone="danger" message={serverErrorMessage(error)} />}
      {result && <Banner tone="success" message={result} />}

      {!open ? (
        <>
          <Card>
            <AppText>
              Faire l’inventaire, c’est vérifier ce qu’il reste vraiment dans les placards, le frigo et le congélateur,
              puis corriger le stock d’un coup. On peut compter à plusieurs.
            </AppText>
            <AppText tone="secondary">
              {sessions.data?.lastValidated?.closedAt
                ? `Dernier inventaire le ${when(sessions.data.lastValidated.closedAt)}.`
                : 'Aucun inventaire validé pour l’instant.'}
              {dueOn ? ` Prochain prévu le ${formatDateFr(dueOn)}.` : ''}
            </AppText>
            {manage ? (
              <Button
                label="Commencer l’inventaire"
                loading={start.isPending}
                disabled={!all.length}
                onPress={() => {
                  setResult(null);
                  start.mutate();
                }}
              />
            ) : (
              <AppText tone="secondary">Un propriétaire ou un administrateur du foyer lance l’inventaire.</AppText>
            )}
            {!all.length && <AppText tone="secondary">Ajoutez d’abord des produits au stock.</AppText>}
          </Card>

          {manage && (
            <Card>
              <Chips
                label="Fréquence du rappel"
                options={FREQUENCIES}
                value={currentFrequency}
                onChange={(v) => frequency.mutate(v === 'off' ? null : Number(v))}
              />
            </Card>
          )}

          {!!sessions.data?.history.length && (
            <Card>
              <AppText variant="heading">Historique</AppText>
              {sessions.data.history.map((s) => (
                <AppText key={s.id} tone="secondary">
                  {when(s.closedAt ?? s.startedAt)} : {s.corrections ?? 0} correction{(s.corrections ?? 0) > 1 ? 's' : ''}
                </AppText>
              ))}
            </Card>
          )}
        </>
      ) : (
        <>
          <Card>
            <AppText variant="heading">
              {done} / {all.length} produits comptés
            </AppText>
            <AppText tone="secondary">
              Appuyez sur « C’est juste » si la quantité prévue est la bonne, sinon saisissez ce que vous voyez. Les
              produits non comptés ne seront pas modifiés.
            </AppText>
          </Card>

          <TextField label="Rechercher" placeholder="Nom du produit" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} />
          <Chips label="Afficher" options={FILTERS} value={filter} onChange={setFilter} />

          <Card>
            {counts.isPending ? (
              <AppText tone="secondary">Chargement…</AppText>
            ) : visible.length === 0 ? (
              <AppText tone="secondary">
                {filter === 'todo' ? 'Tout est compté.' : filter === 'diff' ? 'Aucun écart pour l’instant.' : 'Aucun produit.'}
              </AppText>
            ) : (
              visible.map((item) => (
                <CountRow
                  key={item.id}
                  item={item}
                  counted={countMap.get(item.id) ?? null}
                  canWrite={canWrite}
                  onCount={(value) => setCount.mutate({ sessionId: open.id, itemId: item.id, counted: value })}
                />
              ))
            )}
          </Card>

          {manage &&
            (confirm === 'validate' ? (
              <Card>
                <AppText>
                  {corrections
                    ? `${corrections} produit${corrections > 1 ? 's' : ''} ser${corrections > 1 ? 'ont' : 'a'} corrigé${corrections > 1 ? 's' : ''} dans le stock.`
                    : 'Aucun écart : le stock ne change pas.'}
                </AppText>
                <Button
                  label="Confirmer la validation"
                  loading={validate.isPending}
                  onPress={() =>
                    validate.mutate(open.id, {
                      onSuccess: (n) => {
                        setConfirm(null);
                        setResult(n ? `Inventaire validé : ${n} correction${n > 1 ? 's' : ''} appliquée${n > 1 ? 's' : ''}.` : 'Inventaire validé, aucun écart.');
                      },
                    })
                  }
                />
                <Button variant="ghost" label="Revenir au comptage" onPress={() => setConfirm(null)} />
              </Card>
            ) : confirm === 'cancel' ? (
              <Card>
                <AppText>Abandonner cet inventaire ? Les comptages seront perdus, le stock ne change pas.</AppText>
                <Button variant="danger" label="Abandonner l’inventaire" loading={cancel.isPending} onPress={() => cancel.mutate(open.id, { onSuccess: () => setConfirm(null) })} />
                <Button variant="ghost" label="Continuer le comptage" onPress={() => setConfirm(null)} />
              </Card>
            ) : (
              <>
                <Button label="Valider l’inventaire" onPress={() => setConfirm('validate')} disabled={done === 0} />
                <Button variant="ghost" label="Abandonner" onPress={() => setConfirm('cancel')} />
              </>
            ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { gap: Spacing.xs, paddingVertical: Spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  name: { fontWeight: '600' },
  edit: { gap: Spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
