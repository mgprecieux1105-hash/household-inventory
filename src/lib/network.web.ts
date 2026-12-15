import { onlineManager } from '@tanstack/react-query';

/**
 * Web : React Query écoute déjà les événements online/offline du navigateur,
 * mais part du principe qu'on est en ligne au démarrage. Une PWA rouverte sans
 * réseau doit le savoir tout de suite.
 */
export function setupNetworkTracking() {
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    onlineManager.setOnline(navigator.onLine);
  }
}
