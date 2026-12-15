import { Tabs } from 'expo-router/tabs';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';

const icon = (glyph: string) =>
  function TabIcon() {
    return (
      <Text style={{ fontSize: 18, lineHeight: 22 }} accessibilityElementsHidden importantForAccessibility="no">
        {glyph}
      </Text>
    );
  };

/** Onglets d'un foyer : accueil, stock, courses, statistiques, membres. */
export default function HouseholdTabs() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.textSecondary,
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.border,
          height: 68 + insets.bottom,
          paddingTop: 6,
          paddingBottom: 6 + insets.bottom,
        },
        tabBarItemStyle: { height: 56 },
        tabBarLabelStyle: { fontSize: 12, lineHeight: 18, fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Accueil', tabBarIcon: icon('🏠') }} />
      <Tabs.Screen name="stock" options={{ title: 'Stock', tabBarIcon: icon('📦') }} />
      <Tabs.Screen name="courses" options={{ title: 'Courses', tabBarIcon: icon('🛒') }} />
      <Tabs.Screen name="stats" options={{ title: 'Stats', tabBarIcon: icon('📊') }} />
      <Tabs.Screen name="membres" options={{ title: 'Membres', tabBarIcon: icon('👥') }} />
    </Tabs>
  );
}
