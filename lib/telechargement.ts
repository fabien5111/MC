// Téléchargement d'une photo du site par son propriétaire (19/12/2026, sans
// ticket). Logique pure, partagée par la route `/api/stockage/telecharger` et
// la visionneuse (`StepPhotoGallery`).
//
// Pourquoi une route serveur : les photos sont sur Swift, un autre domaine que
// le site. Un `<a download>` vers une autre origine est ignoré par les
// navigateurs (la photo s'ouvre au lieu de se télécharger), et la relire en
// `fetch` dans le navigateur ramènerait le piège CORS + cache décrit dans
// CLAUDE.md (§ « Ne jamais recharger une image déjà sur Swift dans un canvas »).

/** Préfixes de `jp-photos` qu'on accepte de servir : photos de recette (en-tête,
 * étapes, avis) et photos de réalisation (fournées, portfolio). Jamais
 * `jp-contact` (données personnelles), jamais une adresse libre (SSRF). */
export const PREFIXES_TELECHARGEABLES = ['recettes/', 'realisations/'] as const;

export const ROUTE_TELECHARGEMENT = '/api/stockage/telecharger';

/** Clé d'objet acceptable : un des préfixes, sans remontée ni caractère de contrôle. */
export function cleTelechargeable(cle: string | null | undefined): cle is string {
  if (!cle) return false;
  if (cle.includes('..') || cle.includes('\\') || /[\u0000-\u001f]/.test(cle)) return false;
  return PREFIXES_TELECHARGEABLES.some((p) => cle.startsWith(p) && cle.length > p.length);
}

/** Une photo déjà déposée (adresse http) — une data-URL pas encore enregistrée
 * n'a rien à télécharger côté serveur. */
export function estAdresseDistante(url: string | null | undefined): url is string {
  return !!url && /^https?:\/\//.test(url);
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Nom proposé au téléchargement : « tarte-au-citron.jpg ». Sans accents ni
 * caractère spécial, 60 caractères au plus ; « photo » à défaut. */
export function nomFichierTelechargement(base: string | null | undefined, mime: string): string {
  const nettoye = (base ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  const ext = EXTENSIONS[mime.split(';')[0].trim().toLowerCase()] ?? 'jpg';
  return `${nettoye || 'photo'}.${ext}`;
}

/** Adresse de la route pour une photo donnée. `nom` : base du nom de fichier
 * (titre de la recette, légende…), facultatif. */
export function lienTelechargement(url: string, nom?: string | null): string {
  const p = new URLSearchParams({ url });
  if (nom && nom.trim()) p.set('nom', nom.trim().slice(0, 120));
  return `${ROUTE_TELECHARGEMENT}?${p.toString()}`;
}
