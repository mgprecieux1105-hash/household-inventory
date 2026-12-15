import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import type { Reminder } from './plan';

/**
 * Applications Android et iPhone (Xcode) : rappels programmés sur l'appareil
 * (notifications locales, aucun serveur ni compte Apple payant nécessaire).
 */
export const notificationsSupported = Platform.OS === 'android' || Platform.OS === 'ios';

const CHANNEL = 'rappels';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Rappels du stock',
    description: 'Péremptions, produits à racheter et inventaire',
    importance: AndroidImportance.DEFAULT,
  });
}

/** Demande l'autorisation (Android 13+, iPhone) ; vrai si les notifications sont permises. */
export async function requestPermission(): Promise<boolean> {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export async function hasPermission(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

/** Remplace les rappels programmés d'un foyer par ceux calculés. */
export async function syncReminders(householdId: string, reminders: Reminder[]): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.content.data?.householdId === householdId)
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  if (!reminders.length || !(await hasPermission())) return;
  await ensureChannel();
  for (const r of reminders) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${householdId}:${r.key}`,
      content: { title: r.title, body: r.body, data: { householdId } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.date, channelId: CHANNEL },
    });
  }
}

export async function cancelAllReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/** Un appui sur un rappel ouvre l'accueil du foyer concerné. */
export function useReminderTapNavigation() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const householdId = response?.notification.request.content.data?.householdId;
    if (typeof householdId === 'string') {
      router.push({ pathname: '/foyer/[id]', params: { id: householdId } });
    }
  }, [response]);
}
