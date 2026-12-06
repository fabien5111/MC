// Lignes d'une fonctionnalité de la grille, partagées par le tableau (bureau)
// et par l'affichage téléphone (`PlansMobile`) : une seule règle, jamais deux.
//
// JEP-405 : une fonction d'IA ne montre pas un plafond mensuel mais ce qu'elle
// COÛTE en crédits (une ligne par usage, fourchette quand un calcul précède
// l'imputation). Textes calculés depuis la grille de `lib/credits-ia.ts`,
// jamais saisis en base.
import { lignesCoutIA, type LigneCout } from '@/lib/credits-ia';
import type { Grid } from '@/lib/entitlements';

export type FonctionGrille = Grid['features'][number];

export type LigneFonction = {
  cle: string;
  label: string;
  cout: LigneCout | null;
  fonction: FonctionGrille;
};

export function lignesDeFonction(f: FonctionGrille): LigneFonction[] {
  const couts = lignesCoutIA(f.key);
  if (!couts) return [{ cle: f.key, label: f.label, cout: null, fonction: f }];
  return couts.map((c, i) => ({ cle: `${f.key}:${i}`, label: c.label ?? f.label, cout: c, fonction: f }));
}
