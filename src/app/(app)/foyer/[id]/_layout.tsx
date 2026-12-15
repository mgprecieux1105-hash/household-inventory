import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { autoOpen } from '@/features/households/auto-open';
import { HouseholdIdContext } from '@/features/households/household-context';
import { ReminderSync } from '@/features/notifications/reminder-sync';

export default function HouseholdLayout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  useEffect(() => autoOpen.markDone(), []);
  return (
    <HouseholdIdContext.Provider value={id ?? null}>
      {id ? <ReminderSync householdId={id} /> : null}
      <Stack screenOptions={{ headerShown: false }} />
    </HouseholdIdContext.Provider>
  );
}
