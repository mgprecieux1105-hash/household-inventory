import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { publicEnv } from './env';
import { sessionStorage } from './session-storage';

/**
 * Client Supabase unique de l'app. Il n'utilise que la clé publishable :
 * toute autorisation est vérifiée par PostgreSQL (RLS + fonctions).
 * null tant que la configuration est absente (l'écran d'accueil le signale).
 */
export const supabase: SupabaseClient | null = publicEnv.ok
  ? createClient(publicEnv.env.EXPO_PUBLIC_SUPABASE_URL, publicEnv.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        storage: sessionStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: Platform.OS === 'web',
      },
    })
  : null;

// Sur mobile, on ne rafraîchit le jeton que lorsque l'app est au premier plan.
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
