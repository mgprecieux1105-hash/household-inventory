import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { inventoryKeys } from '@/features/inventory/api';
import type { Unit } from '@/features/inventory/constants';
import { supabase } from '@/lib/supabase';

export type ShoppingItem = {
  id: string;
  name: string;
  quantity: number | null;
  unit: Unit | null;
  itemId: string | null;
  checked: boolean;
  createdAt: string;
};

function client() {
  if (!supabase) throw new Error('Serveur non configuré');
  return supabase;
}

export const shoppingKey = (householdId: string) => ['household', householdId, 'shopping'] as const;

export function useShopping(householdId: string) {
  return useQuery({
    queryKey: shoppingKey(householdId),
    enabled: !!supabase && !!householdId,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<ShoppingItem[]> => {
      const { data, error } = await client()
        .from('shopping_items')
        .select('id, name, quantity, unit, item_id, checked, created_at')
        .eq('household_id', householdId)
        .order('created_at');
      if (error) throw error;
      return (data ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        quantity: r.quantity === null ? null : Number(r.quantity),
        unit: r.unit,
        itemId: r.item_id,
        checked: r.checked,
        createdAt: r.created_at,
      }));
    },
  });
}

function useInvalidate(householdId: string) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: shoppingKey(householdId) });
}

export function useAddShopping(householdId: string) {
  const invalidate = useInvalidate(householdId);
  return useMutation({
    mutationFn: async (v: { name: string; quantity?: number | null; unit?: Unit | null; itemId?: string | null }) => {
      const { error } = await client().rpc('add_shopping_item', {
        p_household: householdId,
        p_name: v.name,
        p_quantity: v.quantity ?? null,
        p_unit: v.unit ?? null,
        p_item: v.itemId ?? null,
      });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export type ToggleVars = { id: string; checked: boolean; addToStock?: number | null; clientId?: string };

/** Clé des coches : rejouées après un redémarrage si elles ont été faites hors ligne. */
export const TOGGLE_SHOPPING_KEY = ['shopping', 'toggle'] as const;

export async function toggleShoppingRequest(v: ToggleVars): Promise<void> {
  const { error } = await client().rpc('set_shopping_checked', {
    p_id: v.id,
    p_checked: v.checked,
    p_add_to_stock: v.addToStock ?? null,
    p_client_id: v.clientId ?? null,
  });
  if (error) throw error;
}

/** Cocher / décocher (optimiste, possible hors ligne) ; addToStock range la quantité achetée dans le stock. */
export function useToggleShopping(householdId: string) {
  const qc = useQueryClient();
  const key = shoppingKey(householdId);
  return useMutation<void, Error, ToggleVars, { previous?: ShoppingItem[] }>({
    mutationKey: TOGGLE_SHOPPING_KEY,
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<ShoppingItem[]>(key);
      qc.setQueryData<ShoppingItem[]>(key, (list) => list?.map((s) => (s.id === v.id ? { ...s, checked: v.checked } : s)));
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(key, ctx.previous);
    },
    onSettled: (_d, _e, v) => {
      qc.invalidateQueries({ queryKey: key });
      if (v.addToStock) qc.invalidateQueries({ queryKey: inventoryKeys.items(householdId) });
    },
  });
}

export function useDeleteShopping(householdId: string) {
  const invalidate = useInvalidate(householdId);
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await client().rpc('delete_shopping_item', { p_id: id });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useClearChecked(householdId: string) {
  const invalidate = useInvalidate(householdId);
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await client().rpc('clear_checked_shopping', { p_household: householdId });
      if (error) throw error;
      return Number(data);
    },
    onSuccess: invalidate,
  });
}

export function useAddLowStock(householdId: string) {
  const invalidate = useInvalidate(householdId);
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await client().rpc('add_low_stock_to_shopping', { p_household: householdId });
      if (error) throw error;
      return Number(data);
    },
    onSuccess: invalidate,
  });
}
