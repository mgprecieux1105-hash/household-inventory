import { NETWORK_ERROR, GENERIC_ERROR } from '@/features/auth/errors';

type PgLikeError = { code?: string; message?: string; name?: string } | null | undefined;

/**
 * Codes levés volontairement par nos fonctions SQL : leur message est rédigé
 * en français pour l'utilisateur et ne contient aucun détail technique.
 */
const USER_FACING_CODES = new Set(['42501', '22023', '23505', 'P0002']);

export function serverErrorMessage(error: PgLikeError): string {
  if (!error) return GENERIC_ERROR;
  if (error.code && USER_FACING_CODES.has(error.code) && error.message) {
    const msg = error.message.trim();
    return /[.!?]$/.test(msg) ? msg : `${msg}.`;
  }
  if (error.name === 'TypeError' || /fetch|network/i.test(error.message ?? '')) return NETWORK_ERROR;
  return GENERIC_ERROR;
}
