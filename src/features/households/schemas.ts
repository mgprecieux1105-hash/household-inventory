import { z } from 'zod';

export const householdNameSchema = z.object({
  name: z.string().trim().min(1, 'Donnez un nom au foyer.').max(80, '80 caractères maximum.'),
});

export const invitationSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Saisissez l’adresse e-mail de la personne.')
    .pipe(z.email('Adresse e-mail invalide.')),
  role: z.enum(['admin', 'member', 'viewer']),
});
