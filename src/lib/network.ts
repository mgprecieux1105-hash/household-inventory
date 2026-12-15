import { onlineManager } from '@tanstack/react-query';
import * as Network from 'expo-network';

/**
 * Android : React Query suit l'état réel du réseau. Hors ligne, les lectures
 * restent sur le cache et les écritures attendent (elles partent au retour
 * du réseau). Sur le web, React Query écoute déjà online/offline du navigateur.
 */
export function setupNetworkTracking() {
  onlineManager.setEventListener((setOnline) => {
    const sub = Network.addNetworkStateListener((state) => {
      setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    });
    Network.getNetworkStateAsync()
      .then((state) => setOnline(state.isConnected !== false && state.isInternetReachable !== false))
      .catch(() => {});
    return () => sub.remove();
  });
}
