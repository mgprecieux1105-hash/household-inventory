import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useEffect, useState, type PropsWithChildren } from 'react';
import { AppState, Platform } from 'react-native';

import { registerOfflineMutations } from '@/features/offline/mutations';
import { setupNetworkTracking } from '@/lib/network';
import { persistStorage } from '@/lib/persist-storage';

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Cache hors ligne : on change la valeur pour invalider les caches existants. */
const CACHE_VERSION = 'v1';

export const queryPersister = createAsyncStoragePersister({
  storage: persistStorage,
  key: 'household-inventory:cache',
  throttleTime: 1000,
});

setupNetworkTracking();

export function QueryProvider({ children }: PropsWithChildren) {
  const [client] = useState(() => {
    const qc = new QueryClient({
      defaultOptions: {
        // gcTime ≥ maxAge du cache sauvegardé, sinon il serait vidé trop tôt.
        queries: { staleTime: 30_000, retry: 1, gcTime: WEEK },
        // Une écriture n'est jamais rejouée après une erreur ; hors ligne, elle
        // est mise en pause puis envoyée au retour du réseau.
        mutations: { retry: 0 },
      },
    });
    registerOfflineMutations(qc);
    return qc;
  });

  // Sur mobile : rafraîchir les données quand l'app revient au premier plan.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));
    return () => sub.remove();
  }, []);

  return (
    <PersistQueryClientProvider
      client={client}
      persistOptions={{ persister: queryPersister, maxAge: WEEK, buster: CACHE_VERSION }}
      // Gestes faits hors ligne avant la fermeture de l'app : on les renvoie.
      onSuccess={() => client.resumePausedMutations()}
    >
      {children}
    </PersistQueryClientProvider>
  );
}
