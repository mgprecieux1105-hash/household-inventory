import { router } from 'expo-router';
import { useState } from 'react';

import { AppText, Banner, Button, Screen, TextField } from '@/components/ui';
import { authRedirectBase } from '@/constants/app';
import { authErrorMessage } from '@/features/auth/errors';
import { PASSWORD_MIN, signUpSchema, validate, type FieldErrors } from '@/features/auth/schemas';
import { ServerBanner } from '@/features/auth/server-banner';
import { supabase } from '@/lib/supabase';

type Values = { displayName: string; email: string; password: string; confirm: string };

export default function SignUpScreen() {
  const [values, setValues] = useState<Values>({ displayName: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<FieldErrors<Values>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const set = (key: keyof Values) => (text: string) => setValues((v) => ({ ...v, [key]: text }));

  async function submit() {
    if (!supabase || submitting) return;
    const result = validate(signUpSchema, values);
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    setFormError(null);
    setSubmitting(true);
    const { data, error } = await supabase.auth.signUp({
      email: result.data.email,
      password: result.data.password,
      options: {
        data: { display_name: result.data.displayName },
        emailRedirectTo: `${authRedirectBase()}/connexion`,
      },
    });
    setSubmitting(false);
    if (error) return setFormError(authErrorMessage(error));
    // Sans session : confirmation d'e-mail requise (cas normal en production).
    if (!data.session) setSentTo(result.data.email);
  }

  if (sentTo) {
    return (
      <Screen centered>
        <AppText variant="title">Vérifiez vos e-mails</AppText>
        <Banner
          tone="success"
          message={`Un lien de confirmation a été envoyé à ${sentTo}. Ouvrez-le, puis connectez-vous.`}
        />
        <AppText tone="secondary">Pensez à regarder dans les courriers indésirables.</AppText>
        <Button label="Aller à la connexion" onPress={() => router.replace('/connexion')} />
      </Screen>
    );
  }

  return (
    <Screen centered>
      <AppText variant="title">Créer un compte</AppText>
      <ServerBanner />
      {formError && <Banner tone="danger" message={formError} />}
      <TextField
        label="Prénom ou pseudo"
        value={values.displayName}
        onChangeText={set('displayName')}
        error={errors.displayName}
        autoComplete="given-name"
        textContentType="givenName"
        maxLength={80}
      />
      <TextField
        label="Adresse e-mail"
        value={values.email}
        onChangeText={set('email')}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="username"
      />
      <TextField
        label="Mot de passe"
        password
        value={values.password}
        onChangeText={set('password')}
        error={errors.password}
        hint={`Au moins ${PASSWORD_MIN} caractères, dont une lettre et un chiffre.`}
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        label="Confirmer le mot de passe"
        password
        value={values.confirm}
        onChangeText={set('confirm')}
        error={errors.confirm}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button label="Créer mon compte" onPress={submit} loading={submitting} disabled={!supabase} />
      <Button variant="ghost" label="J’ai déjà un compte" onPress={() => router.replace('/connexion')} />
    </Screen>
  );
}
