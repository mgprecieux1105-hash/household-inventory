import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { AppText, Banner, Button, Screen, TextField, type TextFieldHandle } from '@/components/ui';
import { authErrorMessage } from '@/features/auth/errors';
import { signInSchema, validate, type FieldErrors } from '@/features/auth/schemas';
import { ServerBanner } from '@/features/auth/server-banner';
import { supabase } from '@/lib/supabase';

type Values = { email: string; password: string };

export default function SignInScreen() {
  const [values, setValues] = useState<Values>({ email: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors<Values>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const passwordRef = useRef<TextFieldHandle>(null);

  async function submit() {
    if (!supabase || submitting) return;
    const result = validate(signInSchema, values);
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    setFormError(null);
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword(result.data);
    setSubmitting(false);
    // En cas de succès, l'aiguillage ouvre l'accueil automatiquement.
    if (error) setFormError(authErrorMessage(error));
  }

  return (
    <Screen centered>
      <AppText variant="title">Connexion</AppText>
      <AppText tone="secondary">Accédez à l’inventaire de votre foyer.</AppText>
      <ServerBanner />
      {formError && <Banner tone="danger" message={formError} />}
      <TextField
        label="Adresse e-mail"
        value={values.email}
        onChangeText={(email) => setValues((v) => ({ ...v, email }))}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="username"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label="Mot de passe"
        password
        value={values.password}
        onChangeText={(password) => setValues((v) => ({ ...v, password }))}
        error={errors.password}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button label="Se connecter" onPress={submit} loading={submitting} disabled={!supabase} />
      <Button variant="ghost" label="Mot de passe oublié ?" onPress={() => router.push('/mot-de-passe-oublie')} />
      <Button variant="secondary" label="Créer un compte" onPress={() => router.push('/inscription')} />
    </Screen>
  );
}
