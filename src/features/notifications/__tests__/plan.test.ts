import { describe, expect, it } from '@jest/globals';

import type { Item } from '@/features/inventory/api';

import { DEFAULT_PREFS, planReminders } from '../plan';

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

const prefs = { ...DEFAULT_PREFS, enabled: true, hour: 9 };
const now = new Date(2026, 11, 15, 10, 0); // 15 déc., 10 h

describe('planReminders', () => {
  it('ne programme rien si les rappels sont coupés', () => {
    expect(planReminders('Maison', [item({ expiresOn: '2026-12-17' })], null, DEFAULT_PREFS, now)).toEqual([]);
  });

  it('prévient la veille de la péremption, regroupé par date', () => {
    const r = planReminders(
      'Maison',
      [item({ name: 'Lait', expiresOn: '2026-12-18' }), item({ name: 'Crème', expiresOn: '2026-12-18' })],
      null,
      prefs,
      now,
    );
    expect(r).toHaveLength(1);
    expect(r[0].date).toEqual(new Date(2026, 11, 17, 9, 0));
    expect(r[0].body).toBe('Lait et Crème périment demain.');
    expect(r[0].title).toBe('Maison · à consommer demain');
  });

  it('prévient le jour même si la veille est passée, ignore épuisés et périmés', () => {
    const r = planReminders(
      'Maison',
      [
        item({ name: 'Pain', expiresOn: '2026-12-16' }),
        item({ name: 'Vide', expiresOn: '2026-12-17', quantity: 0 }),
        item({ name: 'Vieux', expiresOn: '2026-12-10' }),
      ],
      null,
      prefs,
      now,
    );
    expect(r.map((x) => x.body)).toEqual(['Pain périme aujourd’hui.']);
    expect(r[0].date).toEqual(new Date(2026, 11, 16, 9, 0));
  });

  it('rappelle les produits à racheter et l’inventaire au prochain créneau', () => {
    const r = planReminders('Maison', [item({ name: 'Pâtes', quantity: 0, minQuantity: 1 })], '2026-12-10', prefs, now);
    expect(r.map((x) => x.key)).toEqual(['low-stock', 'inventory']);
    expect(r[0].date).toEqual(new Date(2026, 11, 16, 9, 0));
  });

  it('respecte les choix de l’utilisateur', () => {
    const r = planReminders(
      'Maison',
      [item({ name: 'Pâtes', quantity: 0, minQuantity: 1 }), item({ name: 'Lait', expiresOn: '2026-12-18' })],
      '2026-12-20',
      { ...prefs, lowStock: false, inventory: false },
      now,
    );
    expect(r.map((x) => x.key)).toEqual(['expiry:2026-12-18']);
  });
});
