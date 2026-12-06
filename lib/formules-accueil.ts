// Bloc « Nos formules » de l'accueil — logique pure (testée), sans lecture de
// base : les formules et leurs prix viennent de la grille (`getGrid`), jamais
// de libellés écrits ici.
import type { GridPlan } from '@/lib/entitlements';

/**
 * Le bloc s'adresse à qui n'a pas encore de formule payante : le visiteur et le
 * membre en formule gratuite (`DEFAULT`). Un essai (`TRIAL`), un abonnement
 * payant (`PAID`) ou un accès offert (`GIFT`) donnent déjà accès aux fonctions
 * payantes : le bloc leur serait redondant.
 *
 * `typeAbonnement` : `undefined` = visiteur ; `null` = membre dont la formule
 * n'a pu être lue (on suppose la formule gratuite, qui est le cas général) ;
 * sinon le type de `subscriptions.type`.
 */
export function formulesAccueilVisibles(typeAbonnement: string | null | undefined): boolean {
  if (typeAbonnement === undefined) return true;
  return typeAbonnement === null || typeAbonnement === 'DEFAULT';
}

/** Formules proposées : actives, dans l'ordre de la grille. Aucune n'est mise en avant. */
export function formulesProposees(plans: GridPlan[]): GridPlan[] {
  return plans.filter((p) => p.active).sort((a, b) => a.orderIndex - b.orderIndex);
}

/**
 * Prix affiché sur une carte : « Gratuit », « 4,90 € / mois », ou `null` quand
 * la grille n'en expose pas (on ne montre jamais un prix inventé).
 */
export function prixFormule(plan: Pick<GridPlan, 'isDefault' | 'priceMonthly' | 'priceYearly' | 'currency'>): string | null {
  const { priceMonthly: mensuel, priceYearly: annuel } = plan;
  if (mensuel === 0 || (mensuel === null && annuel === null && plan.isDefault)) return 'Gratuit';
  const montant = (v: number) => {
    try {
      return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: plan.currency || 'EUR' }).format(v);
    } catch {
      return `${v.toFixed(2).replace('.', ',')} €`;
    }
  };
  if (mensuel !== null && mensuel > 0) return `${montant(mensuel)} / mois`;
  if (annuel !== null && annuel > 0) return `${montant(annuel)} / an`;
  return null;
}
