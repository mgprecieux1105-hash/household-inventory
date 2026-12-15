import type { Item } from '@/features/inventory/api';
import { expiryStatus, isLowStock } from '@/features/inventory/constants';

/** Alertes d'un foyer, calculées à partir du stock (même logique partout). */
export type Alerts = {
  expired: Item[];
  expiringSoon: Item[];
  lowStock: Item[];
  /** Date (AAAA-MM-JJ) à laquelle le prochain inventaire est dû, ou null. */
  inventoryDueOn: string | null;
  inventoryOverdue: boolean;
};

const DAY = 86_400_000;

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Date du prochain inventaire : dernier inventaire validé (ou création du
 * foyer s'il n'y en a jamais eu) + fréquence choisie. null sans fréquence.
 */
export function nextInventoryDate(
  everyDays: number | null | undefined,
  lastInventoryAt: string | null | undefined,
  fallbackFrom: string | null | undefined,
): string | null {
  const from = lastInventoryAt ?? fallbackFrom;
  if (!everyDays || !from) return null;
  const d = new Date(from);
  if (Number.isNaN(d.getTime())) return null;
  return isoDay(new Date(d.getTime() + everyDays * DAY));
}

export function computeAlerts(
  items: Item[],
  inventory: { dueOn: string | null } = { dueOn: null },
  today = new Date(),
): Alerts {
  const withStock = items.filter((i) => i.quantity > 0);
  const byDate = (a: Item, b: Item) => (a.expiresOn ?? '').localeCompare(b.expiresOn ?? '');
  return {
    expired: withStock.filter((i) => expiryStatus(i.expiresOn, today) === 'expired').sort(byDate),
    expiringSoon: withStock.filter((i) => expiryStatus(i.expiresOn, today) === 'soon').sort(byDate),
    lowStock: items.filter(isLowStock).sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    inventoryDueOn: inventory.dueOn,
    inventoryOverdue: !!inventory.dueOn && inventory.dueOn <= isoDay(today),
  };
}

export const alertCount = (a: Alerts) =>
  a.expired.length + a.expiringSoon.length + a.lowStock.length + (a.inventoryOverdue ? 1 : 0);

/** « Lait, Œufs et 3 autres » */
export function nameList(items: { name: string }[], max = 3): string {
  const names = items.map((i) => i.name);
  if (names.length <= max) {
    return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`;
  }
  const rest = names.length - max;
  return `${names.slice(0, max).join(', ')} et ${rest} autre${rest > 1 ? 's' : ''}`;
}
