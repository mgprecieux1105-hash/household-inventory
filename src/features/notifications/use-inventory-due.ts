import { nextInventoryDate } from '@/features/alerts/alerts';
import { useHousehold } from '@/features/households/api';
import { useInventorySessions } from '@/features/inventory-sessions/api';

/** Date à laquelle le prochain inventaire est dû (null sans fréquence choisie). */
export function useInventoryDue(householdId: string): string | null {
  const household = useHousehold(householdId);
  const sessions = useInventorySessions(householdId);
  if (sessions.data?.open) return null;
  return nextInventoryDate(
    household.data?.inventoryEveryDays,
    sessions.data?.lastValidated?.closedAt,
    household.data?.createdAt,
  );
}
