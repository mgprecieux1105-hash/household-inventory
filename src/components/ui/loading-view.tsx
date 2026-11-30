import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/** Écran d'attente plein écran (chargement de la session, etc.). */
export function LoadingView() {
  const c = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: c.background }]} accessibilityLabel="Chargement">
      <ActivityIndicator size="large" color={c.accent} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
