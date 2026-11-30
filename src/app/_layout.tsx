import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LoadingView } from '@/components/ui';
import { AuthProvider, useAuth } from '@/features/auth/auth-provider';
import { QueryProvider } from '@/providers/query-provider';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryProvider>
        <AuthProvider>
          <StatusBar style="auto" />
          <RootNavigator />
        </AuthProvider>
      </QueryProvider>
    </SafeAreaProvider>
  );
}

/**
 * Aiguillage : l'espace (app) n'est accessible qu'avec une session, les écrans
 * (auth) seulement sans. La réinitialisation du mot de passe reste accessible
 * dans les deux cas (le lien reçu par e-mail ouvre une session temporaire),
 * tout comme « rejoindre » (lien d'invitation ouvert avant d'être connecté).
 */
function RootNavigator() {
  const { loading, session } = useAuth();
  if (loading) return <LoadingView />;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Screen name="reinitialiser" />
      <Stack.Screen name="rejoindre" />
    </Stack>
  );
}
