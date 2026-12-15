import { router } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';

import { AppText, Banner, Button, Card, Checkbox, Chips, Screen, TextField } from '@/components/ui';
import { useDeleteAccount } from '@/features/account/api';
import { useAuth } from '@/features/auth/auth-provider';
import type { ReminderPrefs } from '@/features/notifications/plan';
import { useReminderPrefs, useSaveReminderPrefs } from '@/features/notifications/prefs';
import { notificationsSupported, requestPermission } from '@/features/notifications/scheduler';
import { useOnline } from '@/lib/use-online';
import { serverErrorMessage } from '@/lib/server-errors';

const HOURS: { value: string; label: string }[] = ['8', '9', '12', '18', '20'].map((h) => ({ value: h, label: `${h} h` }));
const CONFIRM_WORD = 'SUPPRIMER';

/** Compte : rappels de cet appareil, déconnexion, suppression définitive. */
export default function AccountScreen() {
  const { session, signOut } = useAuth();
  const prefs = useReminderPrefs();
  const savePrefs = useSaveReminderPrefs();
  const deleteAccount = useDeleteAccount();
  const online = useOnline();
  const [denied, setDenied] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const p = prefs.data;
  const update = (patch: Partial<ReminderPrefs>) => p && savePrefs.mutate({ ...p, ...patch });

  async function toggleEnabled() {
    if (!p) return;
    if (!p.enabled) {
      const granted = await requestPermission();
      setDenied(!granted);
      if (!granted) return;
    }
    update({ enabled: !p.enabled });
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen>
      <Button variant="ghost" label="‹ Retour" onPress={back} />
      <AppText variant="title">Votre compte</AppText>

      <Card>
        <AppText variant="heading">Rappels</AppText>
        {notificationsSupported ? (
          p && (
            <>
              <Checkbox
                checked={p.enabled}
                label="Recevoir des rappels sur ce téléphone"
                detail="Calculés à partir du stock connu à la dernière ouverture de l’app."
                onToggle={toggleEnabled}
              />
              {denied && (
                <Banner
                  tone="danger"
                  message={
                    Platform.OS === 'ios'
                      ? 'Les notifications sont bloquées pour l’app. Autorisez-les dans Réglages › Notifications › Household Inventory.'
                      : 'Les notifications sont bloquées pour l’app. Autorisez-les dans les réglages Android (Applications › Household Inventory › Notifications).'
                  }
                />
              )}
              {p.enabled && (
                <>
                  <Checkbox checked={p.expiry} label="Produits qui vont périmer" detail="La veille de la date." onToggle={() => update({ expiry: !p.expiry })} />
                  <Checkbox checked={p.lowStock} label="Produits à racheter" onToggle={() => update({ lowStock: !p.lowStock })} />
                  <Checkbox checked={p.inventory} label="Inventaire à faire" onToggle={() => update({ inventory: !p.inventory })} />
                  <Chips label="Heure des rappels" options={HOURS} value={String(p.hour)} onChange={(h) => update({ hour: Number(h) })} />
                </>
              )}
            </>
          )
        ) : (
          <AppText tone="secondary">
            Sur iPhone (version web), les alertes s’affichent dans l’accueil de chaque foyer : produits périmés ou
            bientôt périmés, à racheter, inventaire à faire. Les rappels sur l’écran verrouillé sont disponibles dans
            l’application installée (Android, ou iPhone via Xcode).
          </AppText>
        )}
      </Card>

      <Card>
        <AppText variant="heading">Connexion</AppText>
        <AppText tone="secondary">{session?.user.email}</AppText>
        <Button variant="secondary" label="Se déconnecter" onPress={signOut} />
      </Card>

      <Card>
        <AppText variant="heading">Supprimer mon compte</AppText>
        {!deleting ? (
          <Button variant="ghost" label="Supprimer mon compte…" onPress={() => setDeleting(true)} />
        ) : (
          <>
            <AppText>
              Votre compte, votre profil et vos appartenances aux foyers seront supprimés définitivement. Dans les
              foyers que vous avez créés, un autre membre devient propriétaire ; si vous y êtes seul, le foyer et tout
              son stock sont supprimés. L’historique partagé reste visible sans votre nom.
            </AppText>
            <TextField
              label={`Tapez ${CONFIRM_WORD} pour confirmer`}
              value={confirmText}
              onChangeText={setConfirmText}
              autoCapitalize="characters"
              autoCorrect={false}
            />
            {!online && <Banner tone="info" message="Une connexion internet est nécessaire pour supprimer le compte." />}
            {deleteAccount.isError && <Banner tone="danger" message={serverErrorMessage(deleteAccount.error)} />}
            <Button
              variant="danger"
              label="Supprimer définitivement"
              disabled={confirmText.trim().toUpperCase() !== CONFIRM_WORD || !online}
              loading={deleteAccount.isPending}
              onPress={() => deleteAccount.mutate()}
            />
            <Button
              variant="ghost"
              label="Annuler"
              onPress={() => {
                setDeleting(false);
                setConfirmText('');
              }}
            />
          </>
        )}
      </Card>
    </Screen>
  );
}
