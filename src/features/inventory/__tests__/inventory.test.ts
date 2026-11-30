import { describe, expect, it } from '@jest/globals';

import {
  expiryLabel,
  expiryStatus,
  formatDateFr,
  formatQuantity,
  isLowStock,
  parseDateFr,
  parseNumberFr,
  searchKey,
} from '../constants';
import { validateItemForm } from '../item-form';

const today = new Date(2026, 10, 30); // 30 novembre 2026

describe('quantités', () => {
  it('accorde l’unité', () => {
    expect(formatQuantity(1, 'bouteille')).toBe('1 bouteille');
    expect(formatQuantity(3, 'bouteille')).toBe('3 bouteilles');
    expect(formatQuantity(0, 'piece')).toBe('0 pièce');
    expect(formatQuantity(1.5, 'kg')).toBe('1,5 kg');
  });

  it('lit les nombres à la française', () => {
    expect(parseNumberFr('1,5')).toBe(1.5);
    expect(parseNumberFr(' 12 ')).toBe(12);
    expect(parseNumberFr('')).toBeNull();
    expect(parseNumberFr('-2')).toBeNaN();
    expect(parseNumberFr('abc')).toBeNaN();
  });

  it('signale le stock bas uniquement si un minimum est défini', () => {
    expect(isLowStock({ quantity: 1, minQuantity: 2 })).toBe(true);
    expect(isLowStock({ quantity: 2, minQuantity: 2 })).toBe(true);
    expect(isLowStock({ quantity: 3, minQuantity: 2 })).toBe(false);
    expect(isLowStock({ quantity: 0, minQuantity: null })).toBe(false);
  });
});

describe('dates de péremption', () => {
  it('lit JJ/MM/AAAA et refuse les dates impossibles', () => {
    expect(parseDateFr('10/12/2026')).toBe('2026-12-10');
    expect(parseDateFr('1/2/26')).toBe('2026-02-01');
    expect(parseDateFr('')).toBeNull();
    expect(parseDateFr('31/02/2026')).toBeUndefined();
    expect(parseDateFr('2026-12-10')).toBeUndefined();
    expect(formatDateFr('2026-12-10')).toBe('10/12/2026');
  });

  it('classe périmé / bientôt / correct', () => {
    expect(expiryStatus('2026-11-29', today)).toBe('expired');
    expect(expiryStatus('2026-11-30', today)).toBe('soon');
    expect(expiryStatus('2026-12-03', today)).toBe('soon');
    expect(expiryStatus('2026-12-04', today)).toBe('ok');
    expect(expiryStatus(null, today)).toBe('none');
  });

  it('formule un libellé lisible', () => {
    expect(expiryLabel('2026-11-30', today)).toBe('périme aujourd’hui');
    expect(expiryLabel('2026-12-01', today)).toBe('périme demain');
    expect(expiryLabel('2026-11-29', today)).toBe('périmé depuis hier');
    expect(expiryLabel('2026-12-04', today)).toBe('périme dans 4 jours');
  });
});

describe('recherche', () => {
  it('ignore accents et majuscules', () => {
    expect(searchKey('Œufs Crème Fraîche')).toContain('creme fraiche');
    expect(searchKey('Pâtes')).toBe('pates');
  });
});

describe('formulaire produit', () => {
  const base = { name: 'Lait', quantity: '2', minQuantity: '', expiresOn: '', isNew: true };
  it('accepte une saisie minimale', () => {
    expect(validateItemForm(base)).toEqual({ ok: true, quantity: 2, minQuantity: null, expiresOn: null });
  });
  it('signale chaque champ invalide', () => {
    const r = validateItemForm({ name: ' ', quantity: 'x', minQuantity: '-1', expiresOn: '32/01/2026', isNew: true });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['expiresOn', 'minQuantity', 'name', 'quantity']);
  });
  it('ignore la quantité en modification', () => {
    expect(validateItemForm({ ...base, quantity: 'x', isNew: false }).ok).toBe(true);
  });
});
