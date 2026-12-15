/** Référentiels de l'inventaire (identiques aux contraintes de la base). */

export const CATEGORIES = {
  fruits_legumes: 'Fruits et légumes',
  viandes_poissons: 'Viandes et poissons',
  produits_laitiers: 'Produits laitiers',
  epicerie: 'Épicerie',
  boulangerie: 'Boulangerie',
  surgeles: 'Surgelés',
  boissons: 'Boissons',
  hygiene: 'Hygiène',
  entretien: 'Entretien',
  autre: 'Autre',
} as const;
export type Category = keyof typeof CATEGORIES;

export const LOCATIONS = {
  frigo: 'Frigo',
  congelateur: 'Congélateur',
  placard: 'Placard',
  cave: 'Cave',
  autre: 'Autre',
} as const;
export type Location = keyof typeof LOCATIONS;

export const UNITS = {
  piece: { label: 'Pièce', one: 'pièce', many: 'pièces', step: 1 },
  paquet: { label: 'Paquet', one: 'paquet', many: 'paquets', step: 1 },
  boite: { label: 'Boîte', one: 'boîte', many: 'boîtes', step: 1 },
  bouteille: { label: 'Bouteille', one: 'bouteille', many: 'bouteilles', step: 1 },
  g: { label: 'g', one: 'g', many: 'g', step: 100 },
  kg: { label: 'kg', one: 'kg', many: 'kg', step: 0.5 },
  ml: { label: 'ml', one: 'ml', many: 'ml', step: 100 },
  l: { label: 'L', one: 'L', many: 'L', step: 0.5 },
} as const;
export type Unit = keyof typeof UNITS;

const numberFr = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 3 });

/** « 3 bouteilles », « 1 pièce », « 250 g ». */
export function formatQuantity(quantity: number, unit: Unit): string {
  const u = UNITS[unit];
  return `${numberFr(quantity)} ${quantity > 1 ? u.many : u.one}`;
}

/** Pas du bouton +/− : 1 pour les unités comptées, plus large pour les poids et volumes. */
export const stepFor = (unit: Unit) => UNITS[unit].step;

/** Lit un nombre saisi à la française (virgule acceptée). null si vide, NaN si invalide. */
export function parseNumberFr(input: string): number | null {
  const v = input.trim().replace(/\s/g, '').replace(',', '.');
  if (!v) return null;
  return /^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN;
}

/** « 10/12/2026 » → « 2026-12-10 ». null si vide, undefined si invalide. */
export function parseDateFr(input: string): string | null | undefined {
  const v = input.trim();
  if (!v) return null;
  const m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (!m) return undefined;
  const [, d, mo, y] = m;
  const year = y.length === 2 ? 2000 + Number(y) : Number(y);
  const date = new Date(Date.UTC(year, Number(mo) - 1, Number(d)));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== Number(mo) - 1 || date.getUTCDate() !== Number(d)) {
    return undefined;
  }
  return date.toISOString().slice(0, 10);
}

/** « 2026-12-10 » → « 10/12/2026 ». */
export function formatDateFr(iso: string | null): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export type ExpiryStatus = 'expired' | 'soon' | 'ok' | 'none';

/** Expiré, bientôt (≤ 3 jours) ou correct, par rapport à la date du jour. */
export function expiryStatus(iso: string | null, today = new Date()): ExpiryStatus {
  if (!iso) return 'none';
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = iso.split('-').map(Number);
  const days = (Date.UTC(y, m - 1, d) - t) / 86_400_000;
  if (days < 0) return 'expired';
  if (days <= 3) return 'soon';
  return 'ok';
}

export function expiryLabel(iso: string | null, today = new Date()): string | null {
  if (!iso) return null;
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = iso.split('-').map(Number);
  const days = Math.round((Date.UTC(y, m - 1, d) - t) / 86_400_000);
  if (days < -1) return `périmé depuis ${-days} jours`;
  if (days === -1) return 'périmé depuis hier';
  if (days === 0) return 'périme aujourd’hui';
  if (days === 1) return 'périme demain';
  if (days <= 7) return `périme dans ${days} jours`;
  return `à consommer avant le ${new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' })}`;
}

/** Normalise pour la recherche : minuscules, sans accents. */
export const searchKey = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export const isLowStock = (item: { quantity: number; minQuantity: number | null }) =>
  item.minQuantity !== null && item.quantity <= item.minQuantity;

/** Motifs des mouvements de stock (identiques à la contrainte de la base). */
export const MOVEMENT_REASONS = {
  creation: 'Ajout initial',
  ajout: 'Ajout',
  consommation: 'Consommé',
  correction: 'Correction',
  perte: 'Jeté',
  courses: 'Courses',
  inventaire: 'Inventaire',
} as const;
export type MovementReason = keyof typeof MOVEMENT_REASONS;
