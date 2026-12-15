import { router } from 'expo-router';

import { useHouseholdId } from '@/features/households/household-context';
import { AppText, Button, Screen } from '@/components/ui';
import { useSaveItem } from '@/features/inventory/api';
import { ItemForm } from '@/features/inventory/item-form';
import { serverErrorMessage } from '@/lib/server-errors';

export default function NewItemScreen() {
  const id = useHouseholdId();
  const save = useSaveItem(id);
  const back = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/foyer/[id]/stock', params: { id } }));

  return (
    <Screen>
      <Button variant="ghost" label="‹ Retour au stock" onPress={back} />
      <AppText variant="title">Ajouter un produit</AppText>
      <ItemForm
        submitLabel="Ajouter au stock"
        submitting={save.isPending}
        serverError={save.isError ? serverErrorMessage(save.error) : null}
        onSubmit={(input) => save.mutate({ id: null, input }, { onSuccess: back })}
      />
    </Screen>
  );
}
