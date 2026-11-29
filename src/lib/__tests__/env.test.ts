import { describe, expect, it } from '@jest/globals';

import { parsePublicEnv } from '../env';

describe('parsePublicEnv', () => {
  it('accepte une configuration valide', () => {
    const r = parsePublicEnv({
      EXPO_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_0123456789abcdef',
    });
    expect(r.ok).toBe(true);
  });

  it('signale les variables manquantes', () => {
    const r = parsePublicEnv({});
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.missing).toEqual(['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY']);
  });

  it('refuse une clé secrète embarquée dans l’app', () => {
    const r = parsePublicEnv({
      EXPO_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_0123456789abcdef0123',
    });
    expect(r.ok).toBe(false);
  });
});
