import { Platform } from 'react-native';

/** Adresse publique de la version web (cible des liens envoyés par e-mail). */
export const PRODUCTION_WEB_URL = 'https://household-inventory-one.vercel.app';

/**
 * Base des liens de confirmation et de réinitialisation. Sur le web on reste
 * sur le site courant ; sur mobile, les liens ouvrent la version web.
 */
export function authRedirectBase(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin;
  return PRODUCTION_WEB_URL;
}
