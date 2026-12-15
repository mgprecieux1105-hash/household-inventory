import type { QueryClient } from '@tanstack/react-query';

import { ADJUST_STOCK_KEY, adjustStockRequest } from '@/features/inventory/api';
import { SET_COUNT_KEY, setCountRequest } from '@/features/inventory-sessions/api';
import { TOGGLE_SHOPPING_KEY, toggleShoppingRequest } from '@/features/shopping/api';

/**
 * Gestes possibles hors ligne. Leur fonction d'envoi est déclarée ici (et non
 * seulement dans le hook) pour qu'un geste mis en attente puis sauvegardé
 * puisse repartir après un redémarrage de l'app. Tous sont idempotents ou
 * sans effet cumulatif côté serveur (clé client, valeur absolue).
 */
export function registerOfflineMutations(qc: QueryClient) {
  const refresh = () => qc.invalidateQueries({ queryKey: ['household'] });
  qc.setMutationDefaults(ADJUST_STOCK_KEY, { mutationFn: adjustStockRequest, onSettled: refresh });
  qc.setMutationDefaults(TOGGLE_SHOPPING_KEY, { mutationFn: toggleShoppingRequest, onSettled: refresh });
  qc.setMutationDefaults(SET_COUNT_KEY, {
    mutationFn: setCountRequest,
    onSettled: () => qc.invalidateQueries({ queryKey: ['inventory-session'] }),
  });
}
