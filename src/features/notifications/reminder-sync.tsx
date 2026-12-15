import { useEffect } from 'react';

import { useHousehold } from '@/features/households/api';
import { useItems } from '@/features/inventory/api';

import { planReminders } from './plan';
import { useReminderPrefs } from './prefs';
import { notificationsSupported, syncReminders } from './scheduler';
import { useInventoryDue } from './use-inventory-due';

/**
 * Reprogramme les rappels du foyer à chaque mise à jour du stock (Android et iPhone).
 * Les rappels portent sur les données connues à ce moment-là.
 */
export function ReminderSync({ householdId }: { householdId: string }) {
  const household = useHousehold(householdId);
  const items = useItems(householdId);
  const prefs = useReminderPrefs();
  const dueOn = useInventoryDue(householdId);

  useEffect(() => {
    if (!notificationsSupported || !items.data || !prefs.data || !household.data) return;
    const reminders = planReminders(household.data.name, items.data, dueOn, prefs.data);
    syncReminders(householdId, reminders).catch(() => {});
  }, [householdId, household.data, items.data, prefs.data, dueOn]);

  return null;
}
