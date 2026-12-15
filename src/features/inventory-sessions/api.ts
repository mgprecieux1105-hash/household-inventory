import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { inventoryKeys } from '@/features/inventory/api';
import { supabase } from '@/lib/supabase';

export type InventorySession = {
  id: string;
  status: 'open' | 'validated' | 'cancelled';
  startedAt: string;
  closedAt: string | null;
  corrections: number | null;
};

export type InventoryCount = { itemId: string; expected: number; counted: number | null };

function client() {
  if (!supabase) throw new Error('Serveur non configuré');
  return supabase;
}

export const sessionKeys = {
  all: (householdId: string) => ['household', householdId, 'inventory-sessions'] as const,
  counts: (sessionId: string) => ['inventory-session', sessionId, 'counts'] as const,
};

type SessionRow = {
  id: string;
  status: InventorySession['status'];
  started_at: string;
  closed_at: string | null;
  corrections: number | null;
};

const toSession = (r: SessionRow): InventorySession => ({
  id: r.id,
  status: r.status,
  startedAt: r.started_at,
  closedAt: r.closed_at,
  corrections: r.corrections,
});

/** Inventaire en cours et dernier inventaire validé du foyer. */
export function useInventorySessions(householdId: string) {
  return useQuery({
    queryKey: sessionKeys.all(householdId),
    enabled: !!supabase && !!householdId,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await client()
        .from('inventory_sessions')
        .select('id, status, started_at, closed_at, corrections')
        .eq('household_id', householdId)
        .neq('status', 'cancelled')
        .order('started_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      const sessions = ((data ?? []) as SessionRow[]).map(toSession);
      return {
        open: sessions.find((s) => s.status === 'open') ?? null,
        lastValidated: sessions.find((s) => s.status === 'validated') ?? null,
        history: sessions.filter((s) => s.status === 'validated'),
      };
    },
  });
}

export function useInventoryCounts(sessionId: string | null) {
  return useQuery({
    queryKey: sessionKeys.counts(sessionId ?? ''),
    enabled: !!supabase && !!sessionId,
    refetchInterval: 15_000,
    queryFn: async (): Promise<InventoryCount[]> => {
      const { data, error } = await client()
        .from('inventory_counts')
        .select('item_id, expected, counted')
        .eq('session_id', sessionId!);
      if (error) throw error;
      return (data ?? []).map((r) => ({
        itemId: r.item_id,
        expected: Number(r.expected),
        counted: r.counted === null ? null : Number(r.counted),
      }));
    },
  });
}

export function useStartInventory(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await client().rpc('start_inventory', { p_household: householdId });
      if (error) throw error;
      return data as string;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: sessionKeys.all(householdId) }),
  });
}

export type CountVars = { sessionId: string; itemId: string; counted: number | null };

/** Clé des comptages : rejoués après un redémarrage s'ils ont été faits hors ligne. */
export const SET_COUNT_KEY = ['inventory', 'count'] as const;

export async function setCountRequest(v: CountVars): Promise<void> {
  const { error } = await client().rpc('set_inventory_count', {
    p_session: v.sessionId,
    p_item: v.itemId,
    p_counted: v.counted,
  });
  if (error) throw error;
}

/** Saisie d'un comptage (optimiste, possible hors ligne). */
export function useSetCount() {
  const qc = useQueryClient();
  return useMutation<void, Error, CountVars, { previous?: InventoryCount[] }>({
    mutationKey: SET_COUNT_KEY,
    onMutate: async (v) => {
      const key = sessionKeys.counts(v.sessionId);
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<InventoryCount[]>(key);
      qc.setQueryData<InventoryCount[]>(key, (list = []) =>
        list.some((c) => c.itemId === v.itemId)
          ? list.map((c) => (c.itemId === v.itemId ? { ...c, counted: v.counted } : c))
          : [...list, { itemId: v.itemId, expected: v.counted ?? 0, counted: v.counted }],
      );
      return { previous };
    },
    onError: (_e, v, ctx) => {
      if (ctx?.previous) qc.setQueryData(sessionKeys.counts(v.sessionId), ctx.previous);
    },
  });
}

export function useValidateInventory(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string) => {
      const { data, error } = await client().rpc('validate_inventory', { p_session: sessionId });
      if (error) throw error;
      return Number(data);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: sessionKeys.all(householdId) });
      qc.invalidateQueries({ queryKey: inventoryKeys.items(householdId) });
      qc.invalidateQueries({ queryKey: ['household', householdId, 'activity'] });
    },
  });
}

export function useCancelInventory(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string) => {
      const { error } = await client().rpc('cancel_inventory', { p_session: sessionId });
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: sessionKeys.all(householdId) }),
  });
}

export function useSetInventoryFrequency(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (days: number | null) => {
      const { error } = await client().rpc('set_inventory_frequency', { p_household: householdId, p_days: days });
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['households'] }),
  });
}
