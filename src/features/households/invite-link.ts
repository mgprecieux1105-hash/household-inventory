/**
 * Lien d'invitation : le code est placé après « # » pour qu'il ne soit
 * jamais envoyé au serveur web (ni journalisé). Il n'est valable qu'une
 * fois, 7 jours, et seulement pour l'adresse invitée (vérifié en base).
 */
export function buildInviteLink(base: string, code: string): string {
  return `${base.replace(/\/+$/, '')}/rejoindre#invitation=${code}`;
}

/** Extrait un code d'invitation d'un lien complet ou d'un code collé seul. */
export function parseInviteCode(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  const match = trimmed.match(/[#?&](?:invitation|code)=([0-9a-f]{48})\b/i) ?? trimmed.match(/^([0-9a-f]{48})$/i);
  return match ? match[1].toLowerCase() : null;
}
