// Valeur d'un droit pour une formule : tiret, coche, plafond ou coût en
// crédits. Partagée par le tableau (bureau) et l'affichage téléphone.
import { formatRight, type Grid } from '@/lib/entitlements';
import type { LigneCout } from '@/lib/credits-ia';

export function ValeurDroit({
  right,
  fonction,
  cout,
  essai,
}: {
  right: Grid['rights'][string][string] | undefined;
  fonction: Grid['features'][number];
  cout: LigneCout | null;
  // Colonne d'un plan technique d'essai (plan inactif affiché parce que courant).
  essai: boolean;
}) {
  if (right?.value === 'NO' || (cout && !right)) {
    return <span className="text-on-surface-variant/50">—</span>;
  }
  if (cout && right) {
    return (
      <>
        <span className="font-semibold text-on-surface">{cout.texte}</span>
        <span className="mt-0.5 block text-xs font-normal text-on-surface-variant">{cout.precision}</span>
      </>
    );
  }
  if (right?.value === 'YES') {
    return <span className="material-symbols-outlined align-middle text-tertiary">check</span>;
  }
  return <span className="font-semibold text-on-surface">{formatRight(right, fonction, essai)}</span>;
}
