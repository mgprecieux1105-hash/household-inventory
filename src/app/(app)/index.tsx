import { Platform, StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, Card, Screen } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-provider';
import { useMyHouseholds, useProfile } from '@/features/auth/use-profile';

/**
 * Accueil provisoire après connexion : affiche uniquement des données réelles
 * lues sur le serveur. Remplacé par le tableau de bord (module 4).
 */
export default function HomeScreen() {
  const { session, signOut } = useAuth();
  const profile = useProfile();
  const households = useMyHouseholds();
  const platform = Platform.OS === 'web' ? 'Version web' : Platform.OS === 'android' ? 'Android' : 'iOS';

  return (
    <Screen>
      <AppText variant="title">
        {profile.data ? `Bonjour, ${profile.data.display_name}` : 'Bonjour'}
      </AppText>
      {(profile.isError || households.isError) && (
        <Banner tone="danger" message="Impossible de lire vos données sur le serveur. Réessayez plus tard." />
      )}

      <Card>
        <AppText variant="heading">Votre compte</AppText>
        <Row label="E-mail" value={session?.user.email ?? '—'} />
        <Row label="Plateforme" value={platform} />
        <Row
          label="Serveur"
          value={profile.isSuccess ? 'Connecté' : profile.isError ? 'Erreur' : 'Vérification…'}
          tone={profile.isSuccess ? 'success' : profile.isError ? 'danger' : 'secondary'}
        />
      </Card>

      <Card>
        <AppText variant="heading">Vos foyers</AppText>
        {households.isPending ? (
          <AppText tone="secondary">Chargement…</AppText>
        ) : households.data?.length ? (
          households.data.map((h) => <AppText key={h.id}>{h.name}</AppText>)
        ) : (
          <AppText tone="secondary">Aucun foyer pour l’instant. La création de foyer arrive à l’étape suivante.</AppText>
        )}
      </Card>

      <Button variant="secondary" label="Se déconnecter" onPress={signOut} />
    </Screen>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'success' | 'danger' | 'secondary' }) {
  return (
    <View style={styles.row}>
      <AppText tone="secondary">{label}</AppText>
      <AppText tone={tone ?? 'default'} style={styles.value}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32, gap: 12 },
  value: { fontWeight: '600', flexShrink: 1, textAlign: 'right' },
});
