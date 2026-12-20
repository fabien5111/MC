// Ajustement d'un dessert à plusieurs couches (20/12/2026) — logique pure.
//
// L'écran « Lancer une fournée » envoie à `/api/scale-recipe` les étapes de la
// recette (titre, mode d'ajustement, ingrédients, texte du montage) pour que
// l'IA rende un coefficient PAR PRÉPARATION quand le moule change de forme, de
// hauteur ou de taille : fond, insert et remplissage ne suivent pas la même
// géométrie (cf. `REGLES_COUCHES`, lib/ai/scale-recipe.ts).
//
// Clé d'une étape = son `order_index` en texte : celui de la recette à la
// création, celui de `batch_steps` en modification — les deux coïncident pour
// les étapes issues de la recette (`materializeBatch` le recopie), ce qui
// permet de réappliquer les coefficients en modifiant l'ajustement.
import type { CoefsEtapes } from '@/lib/recipe-plan';

/** Étape telle qu'envoyée à l'IA. */
export type EtapeIA = {
  cle: string;
  titre: string;
  mode: string | null;
  texte: string | null;
  ingredients: { nom: string; quantite: string; unite: string }[];
};

type EtapeRecette = {
  order_index: number | null;
  title: string | null;
  description: string | null;
  sous_etapes?: string[] | null;
};
type GroupeRecette = {
  order_index: number | null;
  scaling_mode: string | null;
  ingredients?: { name: string; quantity: string | null; unit: string | null; order_index: number | null }[] | null;
};

function texteEtape(description: string | null, sousEtapes: string[]): string | null {
  const t = [description, ...sousEtapes].filter((x) => x && x.trim()).join(' ; ');
  return t ? t.slice(0, 600) : null;
}

/** Étapes d'une recette (création d'une fournée). */
export function etapesDeRecette(steps: EtapeRecette[] | null | undefined, groupes: GroupeRecette[] | null | undefined): EtapeIA[] {
  const parOrdre = new Map<number, GroupeRecette>();
  (groupes || []).forEach((g) => parOrdre.set(g.order_index ?? 0, g));
  return [...(steps || [])]
    .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
    .map((s, i) => {
      const ordre = s.order_index ?? i;
      const g = parOrdre.get(ordre);
      return {
        cle: String(ordre),
        titre: (s.title || '').trim() || `Étape ${i + 1}`,
        mode: g?.scaling_mode ?? null,
        texte: texteEtape(s.description, Array.isArray(s.sous_etapes) ? s.sous_etapes : []),
        ingredients: [...(g?.ingredients || [])]
          .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
          .map((it) => ({ nom: it.name, quantite: it.quantity ?? '', unite: it.unit ?? '' })),
      };
    });
}

type EtapeFournee = {
  id: number;
  order_index: number;
  title: string | null;
  description: string | null;
  scaling_mode: string | null;
  batch_substeps?: { texte: string | null }[] | null;
};
type LigneFournee = {
  batch_step_id: number | null;
  name: string;
  base_quantity: number | null;
  unit: string | null;
  added: boolean;
  removed: boolean;
  order_index: number;
};

/**
 * Étapes d'une fournée existante (modification de l'ajustement) : quantités
 * d'ORIGINE (`base_quantity`), comme `recetteDeLaFournee` ; les lignes ajoutées
 * à la main ou retirées n'entrent pas dans le calcul.
 */
export function etapesDeFournee(steps: EtapeFournee[], lignes: LigneFournee[]): EtapeIA[] {
  return [...steps]
    .sort((a, b) => a.order_index - b.order_index)
    .map((s, i) => ({
      cle: String(s.order_index),
      titre: (s.title || '').trim() || `Étape ${i + 1}`,
      mode: s.scaling_mode,
      texte: texteEtape(
        s.description,
        (s.batch_substeps || []).map((x) => x.texte || ''),
      ),
      ingredients: lignes
        .filter((l) => l.batch_step_id === s.id && !l.added && !l.removed && Number(l.base_quantity) > 0)
        .sort((a, b) => a.order_index - b.order_index)
        .map((l) => ({ nom: l.name, quantite: String(l.base_quantity), unite: l.unit ?? '' })),
    }));
}

/** Même règle que la route (`estDessertACouches`) : deux étapes à ingrédients au moins. */
export function aPlusieursPreparations(etapes: EtapeIA[]): boolean {
  return etapes.filter((e) => e.ingredients.length > 0).length >= 2;
}

/** Multiplie tous les coefficients par étape (perte de réalisation). */
export function multiplierCoefs(coefs: CoefsEtapes | null, m: number): CoefsEtapes | null {
  if (!coefs) return null;
  return Object.fromEntries(Object.entries(coefs).map(([k, v]) => [k, Math.round(v * m * 1e6) / 1e6]));
}

/** Empreinte comparable de coefficients par étape (`''` = aucun). */
export function empreinteCoefs(coefs: CoefsEtapes | null | undefined): string {
  if (!coefs) return '';
  return Object.keys(coefs)
    .sort()
    .map((k) => `${k}:${Math.round(coefs[k] * 1000) / 1000}`)
    .join('|');
}
