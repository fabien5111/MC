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

/**
 * Couche telle que rendue par l'IA, avec ses volumes (cm³). Le coefficient du
 * REMPLISSAGE n'est jamais pris tel quel : il est recalculé ici (21/12/2026).
 * Deux appels de l'IA sur la même demande (entremets Ø 20 × 6 → 2 bûches) avaient
 * rendu ×1,64 puis ×3,39 pour la mousse : la soustraction « volume du moule −
 * toutes les autres couches », refaite de tête, oubliait une couche d'un appel à
 * l'autre (le biscuit au second).
 */
export type CoucheIA = {
  cle: string;
  titre: string;
  role: string | null;
  coefficient: number;
  raison: string;
  volumeOrigine: number | null;
  volumeCible: number | null;
  masseG: number | null;
  /** Valeur HAUTE de la fourchette donnée par l'IA : c'est elle qui sert au calcul. */
  masseVolumique: number | null;
  /** Bas de la fourchette, pour l'explication seulement. */
  masseVolumiqueMin?: number | null;
};

/** Rôles qui occupent du volume dans le moule (ce que le remplissage ne peut pas prendre). */
const ROLES_OCCUPANTS = new Set(['fond', 'insert', 'foncage']);

const arrondi2 = (n: number) => Math.round(n * 100) / 100;
const cm3 = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} cm³`;
const nb = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

/**
 * Coefficients finaux des couches :
 * - fond, insert, fonçage dont les deux volumes sont connus : volume cible ÷
 *   volume d'origine (cohérent avec le volume que le remplissage leur laisse) ;
 * - remplissage : (volume du moule cible − volume cible de CHAQUE couche
 *   occupante) ÷ volume d'origine, celui-ci = masse ÷ masse volumique quand l'IA
 *   les donne. Plusieurs remplissages se partagent le volume au prorata de leur
 *   volume d'origine. La raison écrit la soustraction en entier ;
 * - accompagnement, ou donnée manquante : le coefficient de l'IA reste.
 * Volume restant nul ou négatif, ou volume du moule inconnu : rien n'est
 * recalculé pour le remplissage (le coefficient de l'IA reste).
 */
export function recalculerCouches(
  couches: CoucheIA[],
  volumeMouleCible: number | null,
): { cle: string; role: string | null; coefficient: number; raison: string }[] {
  const finales = couches.map((c) => {
    if (c.role && ROLES_OCCUPANTS.has(c.role) && c.volumeOrigine && c.volumeCible) {
      return { ...c, coefficient: arrondi2(c.volumeCible / c.volumeOrigine) };
    }
    return { ...c };
  });

  const remplissages = finales.filter((c) => c.role === 'remplissage');
  const occupantes = finales.filter((c) => c.role && ROLES_OCCUPANTS.has(c.role) && c.volumeCible);
  const origineDe = (c: CoucheIA) =>
    c.masseG && c.masseVolumique ? c.masseG / c.masseVolumique : c.volumeOrigine;

  if (volumeMouleCible && remplissages.length && remplissages.every((c) => origineDe(c))) {
    const occupe = occupantes.reduce((s, c) => s + (c.volumeCible as number), 0);
    const reste = volumeMouleCible - occupe;
    const origineTotale = remplissages.reduce((s, c) => s + (origineDe(c) as number), 0);
    if (reste > 0 && origineTotale > 0) {
      const soustraction = [
        cm3(volumeMouleCible),
        ...occupantes.map((c) => `${cm3(c.volumeCible as number)} (${c.titre})`),
      ].join(' − ');
      for (const r of remplissages) {
        const origine = origineDe(r) as number;
        const part = remplissages.length > 1 ? (reste * origine) / origineTotale : reste;
        const coef = arrondi2(part / origine);
        if (!(coef > 0 && coef <= 50)) continue;
        r.coefficient = coef;
        const detailOrigine =
          r.masseG && r.masseVolumique
            ? `${nb(r.masseG)} g ÷ ${nb(r.masseVolumique)}` +
              (r.masseVolumiqueMin && r.masseVolumiqueMin < r.masseVolumique
                ? ` (valeur haute de ${nb(r.masseVolumiqueMin)} à ${nb(r.masseVolumique)})`
                : '') +
              ` = ${cm3(origine)}`
            : cm3(origine);
        r.raison =
          `Volume à remplir : ${soustraction} = ${cm3(reste)}` +
          (remplissages.length > 1 ? ` (part de cette préparation : ${cm3(part)})` : '') +
          ` ; origine ${detailOrigine} ; coefficient ${nb(part)} ÷ ${nb(Math.round(origine))} = ×${nb(coef)}.`;
      }
    }
  }
  return finales.map(({ cle, role, coefficient, raison }) => ({ cle, role, coefficient, raison }));
}
