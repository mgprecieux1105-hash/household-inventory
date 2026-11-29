import { z } from 'zod';

/**
 * Variables publiques embarquées dans l'app (préfixe EXPO_PUBLIC_).
 * Ne JAMAIS y mettre de secret : elles sont lisibles par n'importe qui.
 * La clé publishable Supabase est conçue pour être publique ; la sécurité
 * repose sur la RLS côté base.
 */
const schema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(20)
    .refine((v) => !v.startsWith('sb_secret_'), 'Une clé secrète ne doit jamais être embarquée dans l’app'),
});

export type PublicEnv = z.infer<typeof schema>;

export type EnvResult = { ok: true; env: PublicEnv } | { ok: false; missing: string[] };

export function parsePublicEnv(source: Record<string, string | undefined>): EnvResult {
  const parsed = schema.safeParse(source);
  if (parsed.success) return { ok: true, env: parsed.data };
  return { ok: false, missing: parsed.error.issues.map((i) => i.path.join('.') || i.message) };
}

// Les accès doivent être littéraux pour que Expo puisse les remplacer au build.
export const publicEnv = parsePublicEnv({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});
