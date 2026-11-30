import { router } from 'expo-router';
import { useState } from 'react';

import { AppText, Banner, Button, Screen, TextField } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-provider';
import { authErrorMessage } from '@/features/auth/errors';
import { PASSWORD_MIN, resetPasswordSchema, validate, type FieldErrors } from '@/features/auth/schemas';
import { supabase } from '@/lib/supabase';

type Values = { password: string; confirm: string };

/** Ouvert depuis le lien « mot de passe oublié » reçu par e-mail. */
export default function ResetPasswordScreen() {
  const { session, endRecovery } = useAuth();
  const [values, setValues] = useState<Values>({ password: '', confirm: '' });
  const [errors, setErrors] = useState<FieldErrors<Values>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function leave() {
    endRecovery();
    router.replace('/');
  }

  async function submit() {
    if (!supabase || submitting) return;
    const result = validate(resetPasswordSchema, values);
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    setFormError(null);
    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ password: result.data.password });
    setSubmitting(false);
    if (error) return setFormError(authErrorMessage(error));
    setDone(true);
  }

  if (!session) {
    return (
      <Screen centered>
        <AppText variant="title">Lien invalide ou expiré</AppText>
        <AppText tone="secondary">Demandez un nouveau lien de réinitialisation.</AppText>
        <Button label="Mot de passe oublié" onPress={() => router.replace('/mot-de-passe-oublie')} />
      </Screen>
    );
  }

  if (done) {
    return (
      <Screen centered>
        <AppText variant="title">Mot de passe modifié</AppText>
        <Banner tone="success" message="Votre nouveau mot de passe est enregistré." />
        <Button label="Continuer" onPress={leave} />
      </Screen>
    );
  }

  return (
    <Screen centered>
      <AppText variant="title">Nouveau mot de passe</AppText>
      {formError && <Banner tone="danger" message={formError} />}
      <TextField
        label="Nouveau mot de passe"
        password
        value={values.password}
        onChangeText={(password) => setValues((v) => ({ ...v, password }))}
        error={errors.password}
        hint={`Au moins ${PASSWORD_MIN} caractères, dont une lettre et un chiffre.`}
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        label="Confirmer le mot de passe"
        password
        value={values.confirm}
        onChangeText={(confirm) => setValues((v) => ({ ...v, confirm }))}
        error={errors.confirm}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button label="Enregistrer" onPress={submit} loading={submitting} />
    </Screen>
  );
}
