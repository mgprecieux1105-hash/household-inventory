import type { Item } from '@/features/inventory/api';
import { expiryStatus, isLowStock } from '@/features/inventory/constants';

import { nameList } from '@/features/alerts/alerts';

/** Réglages des rappels, propres à chaque appareil. */
export type ReminderPrefs = {
  enabled: boolean;
  /** Heure d'envoi (0-23). */
  hour: number;
  expiry: boolean;
  lowStock: boolean;
  inventory: boolean;
};

export const DEFAULT_PREFS: ReminderPrefs = { enabled: false, hour: 9, expiry: true, lowStock: true, inventory: true };

export type Reminder = { key: string; date: Date; title: string; body: string };

const HORIZON_DAYS = 14;
const MAX_REMINDERS = 12;

const atHour = (iso: string, hour: number, dayOffset = 0) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d + dayOffset, hour, 0, 0, 0);
};

/** Prochaine occurrence de l'heure choisie (aujourd'hui si elle n'est pas passée). */
function nextAt(hour: number, now: Date): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, 0, 0, 0);
  if (d.getTime() <= now.getTime() + 60_000) d.setDate(d.getDate() + 1);
  return d;
}

/**
 * Calcule les rappels locaux à programmer pour un foyer, à partir des données
 * connues au moment de la synchronisation (aucun serveur nécessaire) :
 * - la veille d'une date de péremption (ou le jour même si la veille est passée) ;
 * - les produits à racheter, au prochain créneau ;
 * - l'inventaire, le jour où il est dû (ou au prochain créneau s'il est en retard).
 */
export function planReminders(
  householdName: string,
  items: Item[],
  inventoryDueOn: string | null,
  prefs: ReminderPrefs,
  now = new Date(),
): Reminder[] {
  if (!prefs.enabled) return [];
  const out: Reminder[] = [];
  const horizon = now.getTime() + HORIZON_DAYS * 86_400_000;
  const prefix = `${householdName} · `;

  if (prefs.expiry) {
    const byDate = new Map<string, Item[]>();
    for (const i of items) {
      if (!i.expiresOn || i.quantity <= 0 || expiryStatus(i.expiresOn, now) === 'expired') continue;
      byDate.set(i.expiresOn, [...(byDate.get(i.expiresOn) ?? []), i]);
    }
    for (const [iso, list] of [...byDate].sort(([a], [b]) => a.localeCompare(b))) {
      const eve = atHour(iso, prefs.hour, -1);
      const sameDay = atHour(iso, prefs.hour);
      const date = eve.getTime() > now.getTime() ? eve : sameDay.getTime() > now.getTime() ? sameDay : null;
      if (!date || date.getTime() > horizon) continue;
      const when = date === eve ? 'demain' : 'aujourd’hui';
      const verb = list.length > 1 ? 'périment' : 'périme';
      out.push({
        key: `expiry:${iso}`,
        date,
        title: `${prefix}à consommer ${when}`,
        body: `${nameList(list)} ${verb} ${when}.`,
      });
    }
  }

  if (prefs.lowStock) {
    const low = items.filter(isLowStock);
    if (low.length) {
      out.push({
        key: 'low-stock',
        date: nextAt(prefs.hour, now),
        title: `${prefix}à racheter`,
        body: `${nameList(low)} ${low.length > 1 ? 'sont' : 'est'} presque épuisé${low.length > 1 ? 's' : ''}. Pensez à la liste de courses.`,
      });
    }
  }

  if (prefs.inventory && inventoryDueOn) {
    const due = atHour(inventoryDueOn, prefs.hour);
    const date = due.getTime() > now.getTime() ? due : nextAt(prefs.hour, now);
    if (date.getTime() <= horizon) {
      out.push({
        key: 'inventory',
        date,
        title: `${prefix}inventaire à faire`,
        body: 'C’est le moment de vérifier le stock : comptez ce qu’il reste et validez.',
      });
    }
  }

  return out.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MAX_REMINDERS);
}
