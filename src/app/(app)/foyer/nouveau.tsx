import { router } from 'expo-router';
import { useState } from 'react';

import { AppText, Banner, Button, Screen, TextField } from '@/components/ui';
import { validate } from '@/features/auth/schemas';
import { useCreateHousehold } from '@/features/households/api';
import { householdNameSchema } from '@/features/households/schemas';
import { serverErrorMessage } from '@/lib/server-errors';

export default function NewHouseholdScreen() {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | undefined>();
  const create = useCreateHousehold();

  function submit() {
    if (create.isPending) return;
    const result = validate(householdNameSchema, { name });
    if (!result.ok) return setError(result.errors.name);
    setError(undefined);
    create.mutate(result.data.name, {
      onSuccess: (id) => router.replace({ pathname: '/foyer/[id]', params: { id } }),
    });
  }

  return (
    <Screen>
      <AppText variant="title">Créer un foyer</AppText>
      <AppText tone="secondary">
        Le foyer regroupe le stock et les listes de courses que vous partagez. Vous en serez le propriétaire et pourrez
        ensuite inviter les autres membres.
      </AppText>
      {create.isError && <Banner tone="danger" message={serverErrorMessage(create.error)} />}
      <TextField
        label="Nom du foyer"
        placeholder="Ex. : Maison, Appartement Lyon"
        value={name}
        onChangeText={setName}
        error={error}
        maxLength={80}
        autoCapitalize="sentences"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <Button label="Créer le foyer" onPress={submit} loading={create.isPending} />
      <Button variant="ghost" label="Annuler" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </Screen>
  );
}
