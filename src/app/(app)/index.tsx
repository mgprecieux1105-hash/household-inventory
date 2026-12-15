import { router } from 'expo-router';
import { useEffect } from 'react';

import { AppText, Banner, Button, Card, ListItem, Screen } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-provider';
import { useProfile } from '@/features/auth/use-profile';
import { useMyHouseholds } from '@/features/households/api';
import { autoOpen } from '@/features/households/auto-open';
import { pendingInvite } from '@/features/households/pending-invite';
import { ROLE_LABEL } from '@/features/households/roles';
import { OfflineBanner } from '@/features/offline/offline-banner';


/** Accueil : mes foyers. */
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

  useEffect(() => {
    // Décidé une seule fois, au premier chargement de la liste.
    if (!autoOpen.pending() || !households.data) return;
    autoOpen.markDone();
    if (households.data.length !== 1) return;
    pendingInvite.read().then((code) => {
      if (!code) router.push({ pathname: '/foyer/[id]', params: { id: households.data![0].id } });
    });
  }, [households.data]);

  return (
    <Screen>
      <AppText variant="title">{profile.data ? `Bonjour, ${profile.data.display_name}` : 'Bonjour'}</AppText>
      <OfflineBanner />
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
        <Button variant="secondary" label="Rappels et compte" onPress={() => router.push('/compte')} />
        <Button variant="ghost" label="Se déconnecter" onPress={signOut} />
      </Card>
    </Screen>
  );
}
