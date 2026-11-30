/** Forme minimale d'une erreur Supabase Auth (AuthError). */
type AuthLikeError = { code?: string; status?: number; name?: string; message?: string } | null | undefined;

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-mail ou mot de passe incorrect.',
  email_not_confirmed: 'Confirmez d’abord votre adresse : ouvrez le lien reçu par e-mail.',
  user_already_exists: 'Un compte existe déjà avec cette adresse.',
  email_exists: 'Un compte existe déjà avec cette adresse.',
  weak_password: 'Mot de passe trop faible. Choisissez-en un plus long.',
  same_password: 'Le nouveau mot de passe doit être différent de l’ancien.',
  signup_disabled: 'Les inscriptions sont fermées. Demandez une invitation.',
  email_address_invalid: 'Adresse e-mail refusée par le serveur.',
  over_email_send_rate_limit: 'Trop d’e-mails envoyés. Réessayez dans une heure.',
  over_request_rate_limit: 'Trop de tentatives. Réessayez dans quelques minutes.',
  session_not_found: 'Votre session a expiré. Reconnectez-vous.',
  otp_expired: 'Ce lien a expiré. Demandez-en un nouveau.',
};

export const NETWORK_ERROR = 'Serveur injoignable. Vérifiez votre connexion internet.';
export const GENERIC_ERROR = 'Une erreur est survenue. Réessayez.';

/** Traduit une erreur d'authentification en message clair, sans détail technique. */
export function authErrorMessage(error: AuthLikeError): string {
  if (!error) return GENERIC_ERROR;
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code];
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) return NETWORK_ERROR;
  if (error.status === 429) return MESSAGES.over_request_rate_limit;
  return GENERIC_ERROR;
}
