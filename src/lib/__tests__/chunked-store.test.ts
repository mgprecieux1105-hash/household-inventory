import { describe, expect, it } from '@jest/globals';

import { createChunkedStore, type KeyValueStore } from '../chunked-store';

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => void data.set(k, v),
    removeItem: async (k) => void data.delete(k),
  };
}

describe('createChunkedStore', () => {
  it('restitue une valeur plus grande que la taille d’un morceau', async () => {
    const base = memoryStore();
    const store = createChunkedStore(base, 10);
    const value = 'x'.repeat(95) + 'fin';
    await store.setItem('sb-session', value);
    expect(await store.getItem('sb-session')).toBe(value);
    expect([...base.data.values()].every((v) => v.length <= 10)).toBe(true);
  });

  it('nettoie les anciens morceaux quand la valeur raccourcit', async () => {
    const base = memoryStore();
    const store = createChunkedStore(base, 10);
    await store.setItem('k', 'a'.repeat(50));
    await store.setItem('k', 'court');
    expect(await store.getItem('k')).toBe('court');
    expect(base.data.size).toBe(2); // 1 morceau + le compteur
  });

  it('renvoie null après suppression ou si un morceau manque', async () => {
    const base = memoryStore();
    const store = createChunkedStore(base, 4);
    await store.setItem('k', 'abcdefgh');
    base.data.delete('k.1');
    expect(await store.getItem('k')).toBeNull();
    await store.removeItem('k');
    expect(base.data.size).toBe(0);
  });

  it('assainit les clés pour SecureStore', async () => {
    const base = memoryStore();
    const store = createChunkedStore(base);
    await store.setItem('sb-abc-auth-token:x', 'v');
    expect([...base.data.keys()].every((k) => /^[A-Za-z0-9._-]+$/.test(k))).toBe(true);
  });
});
