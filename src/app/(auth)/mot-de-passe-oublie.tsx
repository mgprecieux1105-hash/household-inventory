import { router } from 'expo-router';
import { useState } from 'react';

import { AppText, Banner, Button, Screen, TextField } from '@/components/ui';
import { authRedirectBase } from '@/constants/app';
import { authErrorMessage } from '@/features/auth/errors';
import { forgotPasswordSchema, validate } from '@/features/auth/schemas';
import { ServerBanner } from '@/features/auth/server-banner';
import { supabase } from '@/lib/supabase';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    if (!supabase || submitting) return;
    const result = validate(forgotPasswordSchema, { email });
    if (!result.ok) return setError(result.errors.email);
    setError(undefined);
    setFormError(null);
    setSubmitting(true);
    const { error: authError } = await supabase.auth.resetPasswordForEmail(result.data.email, {
      redirectTo: `${authRedirectBase()}/reinitialiser`,
    });
    setSubmitting(false);
    if (authError) return setFormError(authErrorMessage(authError));
    setSent(true);
  }

  return (
    <Screen centered>
      <AppText variant="title">Mot de passe oublié</AppText>
      <ServerBanner />
      {sent ? (
        // Même message que le compte existe ou non : on ne révèle pas les adresses inscrites.
        <Banner tone="success" message="Si un compte existe avec cette adresse, un lien de réinitialisation vient d’être envoyé." />
      ) : (
        <>
          <AppText tone="secondary">Saisissez votre adresse : vous recevrez un lien pour choisir un nouveau mot de passe.</AppText>
          {formError && <Banner tone="danger" message={formError} />}
          <TextField
            label="Adresse e-mail"
            value={email}
            onChangeText={setEmail}
            error={error}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            returnKeyType="send"
            onSubmitEditing={submit}
          />
          <Button label="Envoyer le lien" onPress={submit} loading={submitting} disabled={!supabase} />
        </>
      )}
      <Button variant="ghost" label="Retour à la connexion" onPress={() => router.replace('/connexion')} />
    </Screen>
  );
}
