import { Banner } from '@/components/ui';

import { useAuth } from './auth-provider';

/** Prévient si l'app n'a pas l'adresse du serveur (configuration incomplète). */
export function ServerBanner() {
  const { configured } = useAuth();
  if (configured) return null;
  return <Banner tone="danger" message="Connexion au serveur non configurée : la connexion est impossible pour le moment." />;
}
