import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { AppText, Banner, Button, Screen, TextField } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-provider';
import { useAcceptInvitation } from '@/features/households/api';
import { parseInviteCode } from '@/features/households/invite-link';
import { pendingInvite } from '@/features/households/pending-invite';
import { serverErrorMessage } from '@/lib/server-errors';

/**
 * Rejoindre un foyer avec un lien d'invitation. Accessible connecté ou non :
 * sans session, le code est mis de côté et repris après la connexion.
 */
export default function JoinScreen() {
  const { session } = useAuth();
  const params = useLocalSearchParams<{ code?: string; '#'?: string }>();
  // Le code arrive dans le fragment (#invitation=…) sur le web, ou en paramètre.
  const [urlCode] = useState(
    () =>
      parseInviteCode(params['#'] ? `#${params['#']}` : null) ??
      parseInviteCode(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.hash : null) ??
      parseInviteCode(params.code),
  );
  const [code, setCode] = useState<string | null>(urlCode);
  const [input, setInput] = useState('');
  const [inputError, setInputError] = useState<string | undefined>();
  const accept = useAcceptInvitation();

  useEffect(() => {
    if (urlCode) {
      // Met le code de côté puis le retire de l'adresse (et de l'historique).
      pendingInvite.save(urlCode).then(() => router.replace('/rejoindre'));
    } else {
      pendingInvite.read().then((saved) => {
        if (saved) setCode(saved);
      });
    }
  }, [urlCode]);

  function join(value: string) {
    accept.mutate(value, {
      onSuccess: async (householdId) => {
        await pendingInvite.clear();
        router.replace({ pathname: '/foyer/[id]', params: { id: householdId } });
      },
    });
  }

  function submitInput() {
    const parsed = parseInviteCode(input);
    if (!parsed) return setInputError('Collez le lien complet reçu (ou le code de 48 caractères).');
    setInputError(undefined);
    setCode(parsed);
    join(parsed);
  }

  async function forget() {
    await pendingInvite.clear();
    setCode(null);
    accept.reset();
    router.replace('/');
  }

  if (!session) {
    return (
      <Screen centered>
        <AppText variant="title">Invitation à un foyer</AppText>
        <AppText tone="secondary">
          {code
            ? 'Connectez-vous ou créez votre compte avec l’adresse e-mail qui a été invitée : vous rejoindrez le foyer juste après.'
            : 'Connectez-vous d’abord, puis rouvrez le lien d’invitation.'}
        </AppText>
        <Button label="Se connecter" onPress={() => router.replace('/connexion')} />
        <Button variant="secondary" label="Créer un compte" onPress={() => router.replace('/inscription')} />
      </Screen>
    );
  }

  return (
    <Screen centered>
      <AppText variant="title">Rejoindre un foyer</AppText>
      {accept.isError && (
        <Banner
          tone="danger"
          message={`${serverErrorMessage(accept.error)} Vérifiez que vous êtes connecté avec l’adresse invitée (${session.user.email}), ou demandez un nouveau lien.`}
        />
      )}
      {code ? (
        <>
          <AppText tone="secondary">Vous avez reçu une invitation. Rejoindre le foyer avec ce compte ?</AppText>
          <Button label="Rejoindre le foyer" onPress={() => join(code)} loading={accept.isPending} />
          <Button variant="ghost" label="Ignorer cette invitation" onPress={forget} />
        </>
      ) : (
        <>
          <AppText tone="secondary">Collez ici le lien d’invitation que vous avez reçu.</AppText>
          <TextField
            label="Lien d’invitation"
            value={input}
            onChangeText={setInput}
            error={inputError}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={submitInput}
          />
          <Button label="Rejoindre le foyer" onPress={submitInput} loading={accept.isPending} />
          <Button variant="ghost" label="Retour" onPress={() => router.replace('/')} />
        </>
      )}
    </Screen>
  );
}
