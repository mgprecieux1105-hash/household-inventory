/**
 * Stockage par morceaux au-dessus d'un magasin clé/valeur limité en taille.
 * expo-secure-store refuse les valeurs de plus de ~2 Ko ; une session
 * Supabase peut dépasser cette taille. On découpe donc la valeur.
 */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const CHUNK_SIZE = 1800;

const safeKey = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');
const countKey = (key: string) => `${safeKey(key)}.n`;
const partKey = (key: string, i: number) => `${safeKey(key)}.${i}`;

export function createChunkedStore(base: KeyValueStore, chunkSize = CHUNK_SIZE): KeyValueStore {
  async function removeItem(key: string) {
    const n = Number((await base.getItem(countKey(key))) ?? 0);
    for (let i = 0; i < n; i++) await base.removeItem(partKey(key, i));
    await base.removeItem(countKey(key));
  }

  return {
    async getItem(key) {
      const raw = await base.getItem(countKey(key));
      if (raw === null) return null;
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 0) return null;
      const parts: string[] = [];
      for (let i = 0; i < n; i++) {
        const part = await base.getItem(partKey(key, i));
        if (part === null) return null; // valeur incomplète : on la considère absente
        parts.push(part);
      }
      return parts.join('');
    },
    async setItem(key, value) {
      await removeItem(key);
      const n = Math.max(1, Math.ceil(value.length / chunkSize));
      for (let i = 0; i < n; i++) {
        await base.setItem(partKey(key, i), value.slice(i * chunkSize, (i + 1) * chunkSize));
      }
      await base.setItem(countKey(key), String(n));
    },
    removeItem,
  };
}
