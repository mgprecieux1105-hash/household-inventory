import { Stack, useLocalSearchParams } from 'expo-router';

import { HouseholdIdContext } from '@/features/households/household-context';

export default function HouseholdLayout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <HouseholdIdContext.Provider value={id ?? null}>
      <Stack screenOptions={{ headerShown: false }} />
    </HouseholdIdContext.Provider>
  );
}
