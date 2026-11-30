import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import { useAuth } from './auth-provider';

export type Profile = { id: string; display_name: string };

/** Profil de l'utilisateur connecté (lu à travers la RLS). */
export function useProfile() {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: ['profile', userId],
    enabled: !!supabase && !!userId,
    queryFn: async (): Promise<Profile> => {
      const { data, error } = await supabase!
        .from('profiles')
        .select('id, display_name')
        .eq('id', userId!)
        .single();
      if (error) throw error;
      return data;
    },
  });
}

/** Foyers dont l'utilisateur est membre (lu à travers la RLS). */
export function useMyHouseholds() {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: ['households', userId],
    enabled: !!supabase && !!userId,
    queryFn: async () => {
      const { data, error } = await supabase!.from('households').select('id, name').order('name');
      if (error) throw error;
      return data as { id: string; name: string }[];
    },
  });
}
