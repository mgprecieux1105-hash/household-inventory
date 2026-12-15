import type { Reminder } from './plan';

/**
 * Web (PWA iPhone) : pas de rappel programmé sans serveur d'envoi. Les
 * alertes restent visibles dans l'accueil du foyer.
 */
export const notificationsSupported = false;

export async function requestPermission(): Promise<boolean> {
  return false;
}

export async function hasPermission(): Promise<boolean> {
  return false;
}

export async function syncReminders(_householdId: string, _reminders: Reminder[]): Promise<void> {}

export async function cancelAllReminders(): Promise<void> {}

export function useReminderTapNavigation() {}
