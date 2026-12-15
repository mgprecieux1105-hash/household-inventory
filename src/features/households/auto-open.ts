/**
 * Ouverture directe du foyer au lancement quand il n'y en a qu'un : une seule
 * fois par session, et jamais si un foyer a déjà été ouvert (sinon « Mes
 * foyers » renverrait aussitôt dans le foyer après un rechargement).
 */
let done = false;

export const autoOpen = {
  pending: () => !done,
  markDone: () => {
    done = true;
  },
};
