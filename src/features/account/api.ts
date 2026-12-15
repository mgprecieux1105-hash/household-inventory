import { useMutation, useQueryClient } from '@tanstack/react-query';

import { cancelAllReminders } from '@/features/notifications/scheduler';
import { clearPrefs } from '@/features/notifications/prefs';
import { supabase } from '@/lib/supabase';
import { queryPersister } from '@/providers/query-provider';

/**
 * Supprime définitivement le compte (RPC delete_my_account) puis efface tout
 * ce qui reste sur l'appareil : session, cache hors ligne, rappels.
 */
export function useDeleteAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!supabase) throw new Error('Serveur non configuré');
      const { error } = await supabase.rpc('delete_my_account');
      if (error) throw error;
      await Promise.allSettled([cancelAllReminders(), clearPrefs()]);
      qc.clear();
      await queryPersister.removeClient();
      await supabase.auth.signOut({ scope: 'local' });
    },
  });
}
