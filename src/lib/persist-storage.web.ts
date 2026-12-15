/**
 * Stockage du cache hors ligne (PWA) : localStorage du navigateur. Pendant le
 * rendu statique (build), window n'existe pas : stockage vide.
 */
const hasWindow = typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

export const persistStorage = {
  async getItem(key: string) {
    return hasWindow ? window.localStorage.getItem(key) : null;
  },
  async setItem(key: string, value: string) {
    if (!hasWindow) return;
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Quota dépassé : le cache hors ligne n'est qu'un confort, on l'abandonne.
      window.localStorage.removeItem(key);
    }
  },
  async removeItem(key: string) {
    if (hasWindow) window.localStorage.removeItem(key);
  },
};
