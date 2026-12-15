import { Banner } from '@/components/ui';
import { useOnline, usePendingChanges } from '@/lib/use-online';

/** Bandeau affiché hors ligne, ou tant que des gestes attendent d'être envoyés. */
export function OfflineBanner() {
  const online = useOnline();
  const pending = usePendingChanges();
  if (online && pending === 0) return null;
  const waiting = pending
    ? `${pending} modification${pending > 1 ? 's' : ''} en attente, envoyée${pending > 1 ? 's' : ''} au retour du réseau.`
    : '';
  if (!online) {
    return (
      <Banner
        tone="info"
        message={`Hors ligne : vous voyez les dernières données connues. ${waiting || 'Les +/−, les coches de courses et les comptages restent possibles.'}`}
      />
    );
  }
  return <Banner tone="info" message={`Envoi en cours : ${waiting}`} />;
}
