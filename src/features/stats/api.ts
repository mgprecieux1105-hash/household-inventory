import { useQuery } from '@tanstack/react-query';

import type { Category, MovementReason, Unit } from '@/features/inventory/constants';
import { supabase } from '@/lib/supabase';

export type Stats = {
  days: number;
  byReason: Partial<Record<MovementReason, number>>;
  topConsumed: { name: string; unit: Unit | null; gestures: number; quantity: number }[];
  losses: { name: string; unit: Unit | null; quantity: number }[];
  byCategory: Partial<Record<Category, number>>;
  weekly: { week: string; consumed: number; added: number }[];
  shoppingBought: number;
  stock: { items: number; low: number; empty: number; expired: number };
};

type Raw = {
  days: number;
  by_reason: Record<string, number>;
  top_consumed: { name: string; unit: Unit | null; gestures: number; quantity: number | string }[];
  losses: { name: string; unit: Unit | null; quantity: number | string }[];
  by_category: Record<string, number>;
  weekly: { week: string; consumed: number; added: number }[];
  shopping_bought: number;
  stock: Stats['stock'];
};

/** Statistiques du foyer sur une période (calculées par la base). */
export function useStats(householdId: string, days: number) {
  return useQuery({
    queryKey: ['household', householdId, 'stats', days],
    enabled: !!supabase && !!householdId,
    staleTime: 60_000,
    queryFn: async (): Promise<Stats> => {
      if (!supabase) throw new Error('Serveur non configuré');
      const { data, error } = await supabase.rpc('household_stats', { p_household: householdId, p_days: days });
      if (error) throw error;
      const r = data as Raw;
      return {
        days: r.days,
        byReason: r.by_reason ?? {},
        topConsumed: (r.top_consumed ?? []).map((t) => ({ ...t, gestures: Number(t.gestures), quantity: Number(t.quantity) })),
        losses: (r.losses ?? []).map((t) => ({ ...t, quantity: Number(t.quantity) })),
        byCategory: r.by_category ?? {},
        weekly: (r.weekly ?? []).map((w) => ({ ...w, consumed: Number(w.consumed), added: Number(w.added) })),
        shoppingBought: Number(r.shopping_bought ?? 0),
        stock: r.stock,
      };
    },
  });
}
