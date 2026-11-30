import { z } from 'zod';

/** Longueur minimale imposée aussi côté Supabase (réglage Auth). */
export const PASSWORD_MIN = 10;
/** Au-delà, bcrypt (utilisé par Supabase) ignore les caractères. */
export const PASSWORD_MAX = 72;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Saisissez votre adresse e-mail.')
  .pipe(z.email('Adresse e-mail invalide.'));

const newPassword = z
  .string()
  .min(PASSWORD_MIN, `Au moins ${PASSWORD_MIN} caractères.`)
  .max(PASSWORD_MAX, `${PASSWORD_MAX} caractères maximum.`)
  .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), 'Utilisez au moins une lettre et un chiffre.');

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Saisissez votre mot de passe.'),
});

export const signUpSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1, 'Indiquez votre prénom ou un pseudo.')
      .max(80, '80 caractères maximum.'),
    email,
    password: newPassword,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Les mots de passe ne correspondent pas.' });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Les mots de passe ne correspondent pas.' });

export type FieldErrors<T> = Partial<Record<keyof T & string, string>>;

export type Validation<T> = { ok: true; data: T } | { ok: false; errors: FieldErrors<T> };

/** Valide un formulaire et renvoie le premier message d'erreur de chaque champ. */
export function validate<S extends z.ZodType>(schema: S, values: unknown): Validation<z.output<S>> {
  const parsed = schema.safeParse(values);
  if (parsed.success) return { ok: true, data: parsed.data };
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? '');
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return { ok: false, errors: errors as FieldErrors<z.output<S>> };
}
