import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';

import { isRoleKey, ROLE_RANK, type RoleKey } from './roles';

export type Household = {
  id: string;
  name: string;
  role: RoleKey;
  createdAt: string | null;
  /** Fréquence de l'inventaire périodique en jours (null : pas de rappel). */
  inventoryEveryDays: number | null;
};
export type Member = { userId: string; role: RoleKey; displayName: string; joinedAt: string };
export type Invitation = { id: string; email: string; role: RoleKey; expiresAt: string };

function client() {
  if (!supabase) throw new Error('Serveur non configuré');
  return supabase;
}

const keys = {
  mine: (uid?: string) => ['households', uid] as const,
  members: (id: string) => ['household', id, 'members'] as const,
  invitations: (id: string) => ['household', id, 'invitations'] as const,
};

/** Foyers dont je suis membre actif, avec mon rôle (lu à travers la RLS). */
export function useMyHouseholds() {
  const { session } = useAuth();
  const uid = session?.user.id;
  return useQuery({
    queryKey: keys.mine(uid),
    enabled: !!supabase && !!uid,
    queryFn: async (): Promise<Household[]> => {
      const { data, error } = await client()
        .from('household_members')
        .select('role_key, households!inner(id, name, created_at, settings)')
        .eq('user_id', uid!)
        .eq('status', 'active');
      if (error) throw error;
      return (data ?? [])
        .map((row) => {
          const h = row.households as unknown as {
            id: string;
            name: string;
            created_at?: string;
            settings?: { inventory_every_days?: unknown } | null;
          };
          const every = Number(h.settings?.inventory_every_days);
          return {
            id: h.id,
            name: h.name,
            role: isRoleKey(row.role_key) ? row.role_key : 'viewer',
            createdAt: h.created_at ?? null,
            inventoryEveryDays: Number.isInteger(every) && every > 0 ? every : null,
          } as Household;
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    },
  });
}

export function useHousehold(id: string) {
  const mine = useMyHouseholds();
  return { ...mine, data: mine.data?.find((h) => h.id === id) };
}

export function useMembers(householdId: string) {
  return useQuery({
    queryKey: keys.members(householdId),
    enabled: !!supabase && !!householdId,
    queryFn: async (): Promise<Member[]> => {
      const { data, error } = await client()
        .from('household_members')
        .select('user_id, role_key, joined_at')
        .eq('household_id', householdId)
        .eq('status', 'active');
      if (error) throw error;
      const ids = (data ?? []).map((m) => m.user_id);
      const { data: profiles, error: pErr } = ids.length
        ? await client().from('profiles').select('id, display_name').in('id', ids)
        : { data: [], error: null };
      if (pErr) throw pErr;
      const names = new Map((profiles ?? []).map((p) => [p.id, p.display_name as string]));
      return (data ?? [])
        .map((m) => ({
          userId: m.user_id as string,
          role: (isRoleKey(m.role_key) ? m.role_key : 'viewer') as RoleKey,
          displayName: names.get(m.user_id) ?? 'Membre',
          joinedAt: m.joined_at as string,
        }))
        .sort((a, b) => ROLE_RANK[b.role] - ROLE_RANK[a.role] || a.displayName.localeCompare(b.displayName, 'fr'));
    },
  });
}

/** Invitations en attente (visibles seulement pour qui gère les membres). */
export function useInvitations(householdId: string, enabled: boolean) {
  return useQuery({
    queryKey: keys.invitations(householdId),
    enabled: !!supabase && enabled,
    queryFn: async (): Promise<Invitation[]> => {
      const { data, error } = await client()
        .from('household_invitations')
        .select('id, email, role_key, expires_at')
        .eq('household_id', householdId)
        .is('accepted_at', null)
        .is('revoked_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((i) => ({
        id: i.id,
        email: i.email,
        role: (isRoleKey(i.role_key) ? i.role_key : 'viewer') as RoleKey,
        expiresAt: i.expires_at,
      }));
    },
  });
}

export function useCreateHousehold() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (name: string): Promise<string> => {
      const { data, error } = await client().rpc('create_household', { p_name: name });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['households'] }),
  });
}

export function useCreateInvitation(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { email: string; role: Exclude<RoleKey, 'owner'> }): Promise<string> => {
      const { data, error } = await client().rpc('create_invitation', {
        p_household: householdId,
        p_email: input.email,
        p_role: input.role,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.invitations(householdId) }),
  });
}

export function useAcceptInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (code: string): Promise<string> => {
      const { data, error } = await client().rpc('accept_invitation', { p_token: code });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['households'] }),
  });
}

export function useRemoveMember(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await client().rpc('remove_member', { p_household: householdId, p_user: userId });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.members(householdId) });
      qc.invalidateQueries({ queryKey: ['households'] });
    },
  });
}
