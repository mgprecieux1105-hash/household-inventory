import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, Card, ChoiceList, ListItem, LoadingView, Screen, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { authRedirectBase } from '@/constants/app';
import { useAuth } from '@/features/auth/auth-provider';
import { validate } from '@/features/auth/schemas';
import {
  useCreateInvitation,
  useHousehold,
  useInvitations,
  useMembers,
  useRemoveMember,
} from '@/features/households/api';
import { buildInviteLink } from '@/features/households/invite-link';
import {
  assignableRoles,
  canManageMembers,
  canRemove,
  ROLE_DESCRIPTION,
  ROLE_LABEL,
  type RoleKey,
} from '@/features/households/roles';
import { invitationSchema } from '@/features/households/schemas';
import { serverErrorMessage } from '@/lib/server-errors';

const dateFr = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

export default function HouseholdScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const myId = session?.user.id ?? '';
  const household = useHousehold(id);
  const members = useMembers(id);
  const manage = canManageMembers(household.data?.role);
  const invitations = useInvitations(id, manage);
  const remove = useRemoveMember(id);
  const [confirming, setConfirming] = useState<string | null>(null);

  if (household.isPending) return <LoadingView />;
  if (!household.data) {
    return (
      <Screen centered>
        <AppText variant="title">Foyer introuvable</AppText>
        <AppText tone="secondary">Ce foyer n’existe pas ou vous n’en faites plus partie.</AppText>
        <Button label="Retour à l’accueil" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const me = household.data;

  function removeMember(userId: string) {
    remove.mutate(userId, {
      onSuccess: () => {
        setConfirming(null);
        if (userId === myId) router.replace('/');
      },
    });
  }

  return (
    <Screen>
      <Button variant="ghost" label="‹ Mes foyers" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <AppText variant="title">{me.name}</AppText>
      <AppText tone="secondary">Votre rôle : {ROLE_LABEL[me.role]}</AppText>

      <Card>
        <AppText variant="heading">Membres</AppText>
        {remove.isError && <Banner tone="danger" message={serverErrorMessage(remove.error)} />}
        {members.isPending && <AppText tone="secondary">Chargement…</AppText>}
        {members.isError && <Banner tone="danger" message={serverErrorMessage(members.error)} />}
        {members.data?.map((m) => {
          const removable = canRemove(me.role, myId, m);
          const self = m.userId === myId;
          return (
            <View key={m.userId} style={styles.member}>
              <ListItem
                title={self ? `${m.displayName} (vous)` : m.displayName}
                subtitle={ROLE_LABEL[m.role]}
                right={
                  removable && confirming !== m.userId ? (
                    <Button
                      variant="ghost"
                      label={self ? 'Quitter' : 'Retirer'}
                      onPress={() => setConfirming(m.userId)}
                    />
                  ) : undefined
                }
              />
              {confirming === m.userId && (
                <View style={styles.confirm}>
                  <AppText>
                    {self
                      ? 'Quitter ce foyer ? Vous n’aurez plus accès à son stock.'
                      : `Retirer ${m.displayName} du foyer ?`}
                  </AppText>
                  <Button
                    variant="danger"
                    label={self ? 'Oui, quitter le foyer' : 'Oui, retirer'}
                    loading={remove.isPending}
                    onPress={() => removeMember(m.userId)}
                  />
                  <Button variant="ghost" label="Annuler" onPress={() => setConfirming(null)} />
                </View>
              )}
            </View>
          );
        })}
      </Card>

      {manage && <InviteCard householdId={id} myRole={me.role} />}

      {manage && !!invitations.data?.length && (
        <Card>
          <AppText variant="heading">Invitations en attente</AppText>
          {invitations.data.map((i) => (
            <ListItem
              key={i.id}
              title={i.email}
              subtitle={`${ROLE_LABEL[i.role]} · valable jusqu’au ${dateFr(i.expiresAt)}`}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}

function InviteCard({ householdId, myRole }: { householdId: string; myRole: RoleKey }) {
  const roles = assignableRoles(myRole);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<(typeof roles)[number]>(roles[0] ?? 'member');
  const [error, setError] = useState<string | undefined>();
  const [link, setLink] = useState<{ url: string; email: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const invite = useCreateInvitation(householdId);

  function submit() {
    if (invite.isPending) return;
    const result = validate(invitationSchema, { email, role });
    if (!result.ok) return setError(result.errors.email ?? result.errors.role);
    setError(undefined);
    invite.mutate(result.data, {
      onSuccess: (code) => {
        setLink({ url: buildInviteLink(authRedirectBase(), code), email: result.data.email });
        setEmail('');
        setCopied(false);
      },
    });
  }

  async function copy() {
    if (!link) return;
    await Clipboard.setStringAsync(link.url);
    setCopied(true);
  }

  async function share() {
    if (!link) return;
    const message = `Rejoins notre foyer sur Household Inventory : ${link.url}\nConnecte-toi avec l’adresse ${link.email}.`;
    try {
      await Share.share(Platform.OS === 'ios' ? { message, url: link.url } : { message });
    } catch {
      await copy();
    }
  }

  if (link) {
    return (
      <Card>
        <AppText variant="heading">Lien d’invitation prêt</AppText>
        <Banner
          tone="success"
          message={`Envoyez ce lien à ${link.email} (SMS, WhatsApp, e-mail…). Il fonctionne une seule fois, pendant 7 jours, et uniquement avec cette adresse.`}
        />
        <AppText selectable style={styles.link}>
          {link.url}
        </AppText>
        <Button label={copied ? 'Lien copié ✓' : 'Copier le lien'} onPress={copy} />
        <Button variant="secondary" label="Partager…" onPress={share} />
        <Button variant="ghost" label="Inviter une autre personne" onPress={() => setLink(null)} />
      </Card>
    );
  }

  return (
    <Card>
      <AppText variant="heading">Inviter quelqu’un</AppText>
      <AppText tone="secondary">
        La personne devra créer son compte (ou se connecter) avec cette adresse e-mail, puis ouvrir le lien.
      </AppText>
      {invite.isError && <Banner tone="danger" message={serverErrorMessage(invite.error)} />}
      <TextField
        label="Adresse e-mail de la personne"
        value={email}
        onChangeText={setEmail}
        error={error}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="off"
      />
      <ChoiceList
        label="Son rôle"
        value={role}
        onChange={setRole}
        choices={roles.map((r) => ({ value: r, label: ROLE_LABEL[r], description: ROLE_DESCRIPTION[r] }))}
      />
      <Button label="Créer le lien d’invitation" onPress={submit} loading={invite.isPending} />
    </Card>
  );
}

const styles = StyleSheet.create({
  member: { gap: Spacing.sm },
  confirm: { gap: Spacing.sm, paddingBottom: Spacing.sm },
  link: { fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), fontSize: 13 },
});
