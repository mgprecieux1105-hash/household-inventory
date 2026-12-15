import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';

import { supabase } from '@/lib/supabase';

import type { Category, Location, MovementReason, Unit } from './constants';

export type Item = {
  id: string;
  name: string;
  category: Category;
  location: Location;
  quantity: number;
  unit: Unit;
  minQuantity: number | null;
  expiresOn: string | null;
  notes: string | null;
  updatedAt: string;
};

export type Movement = {
  id: number;
  delta: number;
  quantityAfter: number;
  reason: MovementReason;
  actorId: string | null;
  createdAt: string;
};

export type ItemInput = {
  name: string;
  category: Category;
  location: Location;
  unit: Unit;
  quantity: number | null;
  minQuantity: number | null;
  expiresOn: string | null;
  notes: string | null;
};

function client() {
  if (!supabase) throw new Error('Serveur non configuré');
  return supabase;
}

// Rafraîchissement régulier : les autres membres voient les changements.
const LIVE = { refetchInterval: 30_000, refetchOnWindowFocus: true } as const;

export const inventoryKeys = {
  items: (householdId: string) => ['household', householdId, 'items'] as const,
  movements: (itemId: string) => ['item', itemId, 'movements'] as const,
};

type ItemRow = {
  id: string;
  name: string;
  category: Category;
  location: Location;
  quantity: number | string;
  unit: Unit;
  min_quantity: number | string | null;
  expires_on: string | null;
  notes: string | null;
  updated_at: string;
};

const toItem = (r: ItemRow): Item => ({
  id: r.id,
  name: r.name,
  category: r.category,
  location: r.location,
  quantity: Number(r.quantity),
  unit: r.unit,
  minQuantity: r.min_quantity === null ? null : Number(r.min_quantity),
  expiresOn: r.expires_on,
  notes: r.notes,
  updatedAt: r.updated_at,
});

export function useItems(householdId: string) {
  return useQuery({
    queryKey: inventoryKeys.items(householdId),
    enabled: !!supabase && !!householdId,
    ...LIVE,
    queryFn: async (): Promise<Item[]> => {
      const { data, error } = await client()
        .from('items')
        .select('id, name, category, location, quantity, unit, min_quantity, expires_on, notes, updated_at')
        .eq('household_id', householdId)
        .order('name');
      if (error) throw error;
      return (data as ItemRow[]).map(toItem);
    },
  });
}

export function useItem(householdId: string, itemId: string) {
  const items = useItems(householdId);
  return { ...items, data: items.data?.find((i) => i.id === itemId) };
}

export function useMovements(itemId: string) {
  return useQuery({
    queryKey: inventoryKeys.movements(itemId),
    enabled: !!supabase && !!itemId,
    queryFn: async (): Promise<Movement[]> => {
      const { data, error } = await client()
        .from('stock_movements')
        .select('id, delta, quantity_after, reason, actor_id, created_at')
        .eq('item_id', itemId)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []).map((m) => ({
        id: m.id,
        delta: Number(m.delta),
        quantityAfter: Number(m.quantity_after),
        reason: m.reason,
        actorId: m.actor_id,
        createdAt: m.created_at,
      }));
    },
  });
}

export function useSaveItem(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string | null; input: ItemInput }): Promise<string> => {
      const { data, error } = await client().rpc('save_item', {
        p_household: householdId,
        p_id: id,
        p_name: input.name,
        p_category: input.category,
        p_location: input.location,
        p_unit: input.unit,
        p_quantity: id ? null : input.quantity ?? 0,
        p_min_quantity: input.minQuantity,
        p_expires_on: input.expiresOn,
        p_notes: input.notes,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: inventoryKeys.items(householdId) }),
  });
}

export type AdjustReason = 'ajout' | 'consommation' | 'correction' | 'perte';

export type AdjustVars = { itemId: string; delta: number; reason: AdjustReason; clientId: string };

/** Clé des gestes de stock : rejoués après un redémarrage s'ils ont été faits hors ligne. */
export const ADJUST_STOCK_KEY = ['stock', 'adjust'] as const;

export async function adjustStockRequest(v: AdjustVars): Promise<number> {
  const { data, error } = await client().rpc('adjust_stock', {
    p_item: v.itemId,
    p_delta: v.delta,
    p_reason: v.reason,
    p_client_id: v.clientId,
  });
  if (error) throw error;
  return Number(data);
}

/**
 * +/− sur le stock, affiché immédiatement (mise à jour optimiste) puis
 * confirmé par le serveur. Chaque geste porte une clé unique : s'il est
 * renvoyé (réseau instable), il n'est compté qu'une fois. Hors ligne, le
 * geste attend le retour du réseau (et survit à la fermeture de l'app).
 */
export function useAdjustStock(householdId: string) {
  const qc = useQueryClient();
  const key = inventoryKeys.items(householdId);
  return useMutation<number, Error, AdjustVars, { previous?: Item[] }>({
    mutationKey: ADJUST_STOCK_KEY,
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Item[]>(key);
      qc.setQueryData<Item[]>(key, (items) =>
        items?.map((i) => (i.id === v.itemId ? { ...i, quantity: Math.max(i.quantity + v.delta, 0) } : i)),
      );
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(key, ctx.previous);
    },
    onSuccess: (quantity, v) => {
      qc.setQueryData<Item[]>(key, (items) => items?.map((i) => (i.id === v.itemId ? { ...i, quantity } : i)));
      qc.invalidateQueries({ queryKey: inventoryKeys.movements(v.itemId) });
      qc.invalidateQueries({ queryKey: ['household', householdId, 'activity'] });
    },
  });
}

export const newClientId = () => randomUUID();

export function useDeleteItem(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (itemId: string) => {
      const { error } = await client().rpc('delete_item', { p_item: itemId });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: inventoryKeys.items(householdId) }),
  });
}
