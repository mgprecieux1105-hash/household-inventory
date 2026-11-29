import { Platform, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { publicEnv } from '@/lib/env';

/**
 * Écran d'accueil provisoire du socle (phase 1). Il n'affiche aucune donnée
 * fictive : seulement l'état réel de la configuration. Il sera remplacé par
 * la connexion (phase 3) puis le tableau de bord.
 */
export default function HomeScreen() {
  const c = Colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const platform = Platform.OS === 'web' ? 'Version web' : Platform.OS === 'android' ? 'Android' : 'iOS';

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.background }]}>
      <View style={styles.content}>
        <Text accessibilityRole="header" style={[Typography.title, { color: c.text }]}>
          Household Inventory
        </Text>
        <Text style={[Typography.body, { color: c.textSecondary }]}>
          Gestion du stock alimentaire de la maison.
        </Text>

        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text style={[Typography.heading, { color: c.text }]}>État de l’installation</Text>
          <Row label="Plateforme" value={platform} colors={c} />
          <Row
            label="Connexion au serveur"
            value={publicEnv.ok ? 'Configurée' : 'Non configurée'}
            tone={publicEnv.ok ? 'success' : 'danger'}
            colors={c}
          />
          {!publicEnv.ok && (
            <Text style={[Typography.caption, { color: c.textSecondary }]}>
              Variables manquantes : {publicEnv.missing.join(', ')}
            </Text>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

function Row({
  label,
  value,
  tone,
  colors,
}: {
  label: string;
  value: string;
  tone?: 'success' | 'danger';
  colors: (typeof Colors)['light'] | (typeof Colors)['dark'];
}) {
  return (
    <View style={styles.row}>
      <Text style={[Typography.body, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[Typography.body, { color: tone ? colors[tone] : colors.text, fontWeight: '600' }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  card: {
    marginTop: Spacing.lg,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: Spacing.sm,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 },
});
