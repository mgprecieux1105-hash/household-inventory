import { useQuery } from '@tanstack/react-query';

import type { MovementReason } from '@/features/inventory/constants';
import { supabase } from '@/lib/supabase';

export type Activity = {
  id: number;
  itemId: string | null;
  itemName: string;
  delta: number;
  reason: MovementReason;
  actorId: string | null;
  createdAt: string;
};

/** Derniers mouvements de stock du foyer (tous produits). */
export function useActivity(householdId: string, limit = 8) {
  return useQuery({
    queryKey: ['household', householdId, 'activity', limit],
    enabled: !!supabase && !!householdId,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<Activity[]> => {
      if (!supabase) throw new Error('Serveur non configuré');
      const { data, error } = await supabase
        .from('stock_movements')
        .select('id, item_id, item_name, delta, reason, actor_id, created_at')
        .eq('household_id', householdId)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data ?? []).map((m) => ({
        id: m.id,
        itemId: m.item_id,
        itemName: m.item_name,
        delta: Number(m.delta),
        reason: m.reason,
        actorId: m.actor_id,
        createdAt: m.created_at,
      }));
    },
  });
}
