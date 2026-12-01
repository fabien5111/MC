// Galerie de réalisations d'un profil public (JEP-420) — logique PURE.
// Deux sources, une seule grille : les photos de fournée que le membre a
// choisi de montrer (`batch_photos.publiee`) et son portfolio
// (`portfolio_photos`, photos sans fournée). Lecture :
// `lib/galerie-profil-data.ts` ; écriture : `lib/galerie-profil-client.ts`.

/** Photos du portfolio au plus, pour toutes les formules (arbitrage du 01/12/2026). */
export const PORTFOLIO_MAX = 24;
/** Photos de la galerie lues au plus (public comme propriétaire). */
export const GALERIE_MAX = 120;
/** Photos de la bande d'aperçu posée avant les onglets. */
export const BANDE_MAX = 8;

export type SourceGalerie = 'fournee' | 'portfolio';

export type GaleriePhoto = {
  /** Clé stable d'affichage : « f-12 » (fournée) ou « p-3 » (portfolio). */
  cle: string;
  id: number;
  source: SourceGalerie;
  url: string;
  thumb_url: string | null;
  legende: string | null;
  /** Date ISO servant au tri (date de la fournée si connue, sinon dépôt). */
  date: string;
  /** Date de la fournée (aaaa-mm-jj), affichée sous la photo ; `null` pour un portfolio. */
  dateFournee: string | null;
  /** Recette d'origine, seulement si le lecteur peut la lire (publique, partagée avec lui ou la sienne : c'est la RLS des recettes qui tranche). */
  recette: { id: string; titre: string } | null;
  /** Photo de fournée visible sur le profil public (toujours vrai côté public). */
  publiee: boolean;
  /** Rang dans le portfolio (0 pour une photo de fournée). */
  ordre: number;
};

/** Réunit les deux sources, la plus récente d'abord (stable à date égale). */
export function fusionnerGalerie(...listes: GaleriePhoto[][]): GaleriePhoto[] {
  return listes
    .flat()
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (a.p.date < b.p.date ? 1 : a.p.date > b.p.date ? -1 : a.i - b.i))
    .map((x) => x.p);
}

/** Places libres dans le portfolio. */
export function placesPortfolio(nombre: number): number {
  return Math.max(0, PORTFOLIO_MAX - nombre);
}

/** Dernier ordre + 1 : une photo ajoutée va en fin de portfolio. */
export function ordreSuivantPortfolio(photos: readonly { order_index: number }[]): number {
  return photos.reduce((m, p) => Math.max(m, p.order_index), -1) + 1;
}

/** Message affiché quand le plafond est atteint. */
export function messagePortfolioPlein(): string {
  return `${PORTFOLIO_MAX} photos au plus dans votre portfolio. Supprimez-en une pour en ajouter.`;
}

/** Nombre de photos de fournée visibles, pour le compteur du propriétaire. */
export function compterPubliees(photos: readonly Pick<GaleriePhoto, 'publiee'>[]): number {
  return photos.filter((p) => p.publiee).length;
}
