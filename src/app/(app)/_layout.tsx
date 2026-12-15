import { Stack } from 'expo-router';

import { useReminderTapNavigation } from '@/features/notifications/scheduler';

export default function AppLayout() {
  useReminderTapNavigation();
  return <Stack screenOptions={{ headerShown: false }} />;
}
