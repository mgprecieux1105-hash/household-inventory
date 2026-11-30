import { createContext, useContext } from 'react';

/**
 * Identifiant du foyer ouvert, fourni par le layout /foyer/[id] : les onglets
 * et sous-écrans le lisent ici (les paramètres d'URL du parent ne sont pas
 * toujours transmis aux onglets).
 */
export const HouseholdIdContext = createContext<string | null>(null);

export function useHouseholdId(): string {
  const id = useContext(HouseholdIdContext);
  if (!id) throw new Error('useHouseholdId doit être utilisé sous /foyer/[id]');
  return id;
}
