import { onlineManager, useMutationState } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

/** Vrai quand l'appareil a du réseau (selon React Query). */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (cb) => onlineManager.subscribe(cb),
    () => onlineManager.isOnline(),
    () => true,
  );
}

/** Nombre de modifications en attente d'envoi (faites hors ligne). */
export function usePendingChanges(): number {
  return useMutationState({ filters: { predicate: (m) => m.state.isPaused } }).length;
}
