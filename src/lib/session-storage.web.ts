/**
 * Web (PWA iPhone) : la session vit dans le stockage du navigateur.
 * Protection : CSP stricte (vercel.json), aucun HTML injecté depuis les
 * données, jetons d'accès courts côté Supabase. Pendant le rendu statique
 * (build), window n'existe pas : on renvoie un stockage vide.
 */
const hasWindow = typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

export const sessionStorage = {
  async getItem(key: string) {
    return hasWindow ? window.localStorage.getItem(key) : null;
  },
  async setItem(key: string, value: string) {
    if (hasWindow) window.localStorage.setItem(key, value);
  },
  async removeItem(key: string) {
    if (hasWindow) window.localStorage.removeItem(key);
  },
};
