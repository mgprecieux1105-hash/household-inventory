import { describe, expect, it } from '@jest/globals';

import type { Item } from '@/features/inventory/api';

import { alertCount, computeAlerts, nameList, nextInventoryDate } from '../alerts';

const item = (over: Partial<Item>): Item => ({
  id: over.name ?? 'x',
  name: 'x',
  category: 'autre',
  location: 'placard',
  quantity: 1,
  unit: 'piece',
  minQuantity: null,
  expiresOn: null,
  notes: null,
  updatedAt: '2026-12-01T00:00:00Z',
  ...over,
});

const today = new Date(2026, 11, 15, 10);

describe('computeAlerts', () => {
  const items = [
    item({ name: 'Yaourt', expiresOn: '2026-12-14' }),
    item({ name: 'Lait', expiresOn: '2026-12-16' }),
    item({ name: 'Vide périmé', expiresOn: '2026-12-01', quantity: 0 }),
    item({ name: 'Pâtes', quantity: 1, minQuantity: 2 }),
    item({ name: 'Riz', quantity: 5, minQuantity: 2 }),
  ];

  it('classe périmés, bientôt périmés et à racheter', () => {
    const a = computeAlerts(items, { dueOn: null }, today);
    expect(a.expired.map((i) => i.name)).toEqual(['Yaourt']);
    expect(a.expiringSoon.map((i) => i.name)).toEqual(['Lait']);
    expect(a.lowStock.map((i) => i.name)).toEqual(['Pâtes']);
    expect(alertCount(a)).toBe(3);
  });

  it('signale l’inventaire en retard', () => {
    expect(computeAlerts([], { dueOn: '2026-12-15' }, today).inventoryOverdue).toBe(true);
    expect(computeAlerts([], { dueOn: '2026-12-20' }, today).inventoryOverdue).toBe(false);
  });
});

describe('nextInventoryDate', () => {
  it('ajoute la fréquence au dernier inventaire, sinon à la création du foyer', () => {
    expect(nextInventoryDate(30, '2026-11-01T10:00:00Z', '2026-01-01T00:00:00Z')).toBe('2026-12-01');
    expect(nextInventoryDate(7, null, '2026-12-01T10:00:00Z')).toBe('2026-12-08');
    expect(nextInventoryDate(null, '2026-11-01T10:00:00Z', null)).toBeNull();
  });
});

describe('nameList', () => {
  it('énumère en français', () => {
    expect(nameList([{ name: 'A' }])).toBe('A');
    expect(nameList([{ name: 'A' }, { name: 'B' }])).toBe('A et B');
    expect(nameList(['A', 'B', 'C', 'D', 'E'].map((name) => ({ name })))).toBe('A, B, C et 2 autres');
  });
});
