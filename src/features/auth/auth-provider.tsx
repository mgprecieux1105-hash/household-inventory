import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { cancelAllReminders } from '@/features/notifications/scheduler';
import { supabase } from '@/lib/supabase';
import { queryPersister } from '@/providers/query-provider';

type AuthState = {
  /** false si l'app n'a pas l'adresse du serveur (variables absentes). */
  configured: boolean;
  /** Vrai tant que la session enregistrée n'a pas été relue. */
  loading: boolean;
  session: Session | null;
  /** Vrai après ouverture d'un lien « mot de passe oublié » valide. */
  recovering: boolean;
  endRecovery: () => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(!!supabase);
  const [session, setSession] = useState<Session | null>(null);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSession(data.session);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      // Aucune donnée d'un compte ne doit rester en cache pour le suivant.
      if (event === 'SIGNED_OUT') {
        queryClient.clear();
        // Le cache hors ligne aussi : le compte suivant ne doit rien en hériter.
        queryPersister.removeClient();
        cancelAllReminders().catch(() => {});
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [queryClient]);

  const value = useMemo<AuthState>(
    () => ({
      configured: !!supabase,
      loading,
      session,
      recovering,
      endRecovery: () => setRecovering(false),
      signOut: async () => {
        // scope local : déconnecte cet appareil seulement.
        await supabase?.auth.signOut({ scope: 'local' });
      },
    }),
    [loading, session, recovering],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>');
  return ctx;
}
