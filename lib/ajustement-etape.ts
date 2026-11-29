// Ajustement des quantités d'une étape depuis l'éditeur de recette, SANS
// fournée (JEP-435). Logique pure : calcul du coefficient selon la façon de
// saisir, et aperçu ligne à ligne. L'écran (`AjusteurQuantitesEtape`) fournit
// la masse de l'étape (par le référentiel) et applique le résultat au
// formulaire ; rien n'est écrit avant « Enregistrer ».
import { arrondiQuantite, nombre } from './batch-lecons';
import type { SeuilsArrondi } from './arrondi-unite';

// Trois façons de dire ce qu'on veut :
// - `ecart`  : « 50 g en trop » ou « 30 g manquants » sur ce qui a été obtenu ;
// - `poids`  : le poids qu'on veut obtenir ;
// - `coefficient` : un coefficient saisi directement.
export type ModeAjustement = 'ecart' | 'poids' | 'coefficient';
export type SensEcart = 'trop' | 'manque';

// Au-delà de ces bornes le coefficient est probablement une faute de frappe :
// on l'accepte, mais l'écran le signale.
export const COEF_SUSPECT_MIN = 0.5;
export const COEF_SUSPECT_MAX = 1.5;

export function coefficientAjustement(p: {
  mode: ModeAjustement;
  // Texte saisi (virgule ou point).
  valeur: string;
  sens: SensEcart;
  // Masse actuelle de l'étape, en grammes (référentiel). Inutile en mode coefficient.
  masse: number;
}): number | null {
  const v = nombre(p.valeur);
  if (v == null || !(v >= 0)) return null;
  let coef: number;
  if (p.mode === 'coefficient') {
    coef = v;
  } else {
    if (!(p.masse > 0)) return null;
    // Même règle que les fournées (`coefficientEcart`) : cible = masse − écart.
    coef = p.mode === 'poids' ? v / p.masse : (p.masse - (p.sens === 'trop' ? v : -v)) / p.masse;
  }
  if (!(coef > 0) || !isFinite(coef)) return null;
  return Math.round(coef * 1000) / 1000;
}

// Coefficient suspect : très éloigné de ×1.
export function coefficientSuspect(coef: number): boolean {
  return coef < COEF_SUSPECT_MIN || coef > COEF_SUSPECT_MAX;
}

export type LigneApercu = { nom: string; unite: string; avant: number | null; apres: number | null };

// Quantité d'une ligne après coefficient. Une quantité non chiffrée
// (« 1 pincée ») reste telle quelle (`null`).
export function quantiteAjustee(qty: string, unite: string | null, coef: number, seuils?: SeuilsArrondi | null): number | null {
  const q = nombre(qty);
  return q == null ? null : arrondiQuantite(q * coef, unite, seuils);
}

export function apercuAjustement(
  lignes: { name: string; qty: string; unit: string }[],
  coef: number,
  seuils?: SeuilsArrondi | null,
): LigneApercu[] {
  return lignes
    .filter((l) => l.name.trim() || nombre(l.qty) != null)
    .map((l) => ({
      nom: l.name.trim() || 'Ingrédient',
      unite: l.unit,
      avant: nombre(l.qty),
      apres: quantiteAjustee(l.qty, l.unit, coef, seuils),
    }));
}

// Nombre de lignes dont la quantité changera réellement.
export function lignesChiffrees(lignes: { qty: string }[]): number {
  return lignes.filter((l) => nombre(l.qty) != null).length;
}
