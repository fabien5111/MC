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

import { destinationInsertion, moveAt, swapAt } from '@/lib/photo-reorder';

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
  /**
   * Rang choisi par le membre dans la galerie du profil (toutes sources
   * confondues). `null` : jamais placée — elle passe en tête, la plus récente
   * d'abord, jusqu'à ce que le membre la range.
   */
  ordreProfil: number | null;
};

/**
 * Réunit les deux sources dans l'ordre du profil : d'abord les photos jamais
 * rangées (la plus récente d'abord), puis celles que le membre a placées, par
 * rang croissant. Stable à égalité.
 */
export function fusionnerGalerie(...listes: GaleriePhoto[][]): GaleriePhoto[] {
  return listes
    .flat()
    .map((p, i) => ({ p, i }))
    .sort((a, b) => {
      const oa = a.p.ordreProfil;
      const ob = b.p.ordreProfil;
      if (oa == null && ob == null) return a.p.date < b.p.date ? 1 : a.p.date > b.p.date ? -1 : a.i - b.i;
      if (oa == null) return -1;
      if (ob == null) return 1;
      return oa - ob || a.i - b.i;
    })
    .map((x) => x.p);
}

/**
 * Nouvel ordre après avoir déposé la photo `de` sur la photo `vers` : au centre
 * elles s'échangent, sur un bord elle s'insère avant ou après (comme les photos
 * d'étape). Clé inconnue ou identique : liste inchangée.
 */
export function reordonnerGalerie(liste: GaleriePhoto[], de: string, vers: string, zone: 'avant' | 'centre' | 'apres'): GaleriePhoto[] {
  const from = liste.findIndex((p) => p.cle === de);
  const cible = liste.findIndex((p) => p.cle === vers);
  if (from < 0 || cible < 0 || from === cible) return liste;
  if (zone === 'centre') return swapAt(liste, from, cible);
  return moveAt(liste, from, destinationInsertion(from, cible, zone));
}

/** Décale une photo d'un cran vers le début (-1) ou la fin (+1) — le geste du doigt. */
export function decalerGalerie(liste: GaleriePhoto[], cle: string, delta: -1 | 1): GaleriePhoto[] {
  const from = liste.findIndex((p) => p.cle === cle);
  return from < 0 ? liste : moveAt(liste, from, from + delta);
}

export type ChangementOrdre = { source: SourceGalerie; id: number; ordre: number };

/** Lignes à réécrire pour que la liste, dans cet ordre, devienne le rang du profil : seulement celles qui changent. */
export function changementsOrdre(liste: GaleriePhoto[]): ChangementOrdre[] {
  const sortie: ChangementOrdre[] = [];
  liste.forEach((p, i) => {
    if (p.ordreProfil !== i) sortie.push({ source: p.source, id: p.id, ordre: i });
  });
  return sortie;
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
