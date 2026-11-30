import { router } from 'expo-router';
import { useEffect } from 'react';

import { AppText, Banner, Button, Card, ListItem, Screen } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-provider';
import { useProfile } from '@/features/auth/use-profile';
import { useMyHouseholds } from '@/features/households/api';
import { pendingInvite } from '@/features/households/pending-invite';
import { ROLE_LABEL } from '@/features/households/roles';

/** Accueil : mes foyers. Le tableau de bord du stock viendra avec le module inventaire. */
export default function HomeScreen() {
  const { session, signOut } = useAuth();
  const profile = useProfile();
  const households = useMyHouseholds();

  // Invitation ouverte avant la connexion : on la reprend maintenant.
  useEffect(() => {
    pendingInvite.read().then((code) => {
      if (code) router.push('/rejoindre');
    });
  }, []);

  return (
    <Screen>
      <AppText variant="title">{profile.data ? `Bonjour, ${profile.data.display_name}` : 'Bonjour'}</AppText>
      {(profile.isError || households.isError) && (
        <Banner tone="danger" message="Impossible de lire vos données sur le serveur. Réessayez plus tard." />
      )}

      <Card>
        <AppText variant="heading">Vos foyers</AppText>
        {households.isPending ? (
          <AppText tone="secondary">Chargement…</AppText>
        ) : households.data?.length ? (
          households.data.map((h) => (
            <ListItem
              key={h.id}
              title={h.name}
              subtitle={ROLE_LABEL[h.role]}
              onPress={() => router.push({ pathname: '/foyer/[id]', params: { id: h.id } })}
              accessibilityHint="Ouvre le foyer"
            />
          ))
        ) : (
          <AppText tone="secondary">
            Vous n’avez pas encore de foyer. Créez le vôtre, ou rejoignez celui d’un proche avec son lien d’invitation.
          </AppText>
        )}
      </Card>

      <Button label="Créer un foyer" onPress={() => router.push('/foyer/nouveau')} />
      <Button variant="secondary" label="Rejoindre un foyer" onPress={() => router.push('/rejoindre')} />

      <Card>
        <AppText variant="heading">Votre compte</AppText>
        <AppText tone="secondary">{session?.user.email}</AppText>
        <Button variant="ghost" label="Se déconnecter" onPress={signOut} />
      </Card>
    </Screen>
  );
}
