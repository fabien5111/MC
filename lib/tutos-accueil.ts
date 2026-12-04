// Mise en avant des tutos sur l'accueil : logique pure, sans réseau ni base.
//
// Visiteur : trois vignettes. Membre connecté : un bandeau, que le membre peut
// masquer définitivement. Le masquage est porté par le COMPTE (métadonnées
// d'authentification, comme l'attestation d'âge), pas par le navigateur : il
// suit le membre d'un appareil à l'autre, sans migration de base.
import { etatVue, sectionsDeTutos, type Tuto, type TutoSection, type VueTuto } from '@/lib/tutos';

export const CLE_TUTOS_ACCUEIL_MASQUE = 'tutos_accueil_masque';

/** Vrai si le membre a masqué le bandeau (métadonnées du compte). */
export function tutosAccueilMasque(meta: Record<string, unknown> | null | undefined): boolean {
  return meta?.[CLE_TUTOS_ACCUEIL_MASQUE] === true;
}

/** Les `n` premiers tutos visibles, dans l'ordre des sections puis des positions. */
export function premiersTutos(sections: TutoSection[], tutos: Tuto[], n = 3): Tuto[] {
  return sectionsDeTutos(sections, tutos)
    .flatMap((s) => s.videos)
    .slice(0, n);
}

/** Le tuto commencé et non terminé le plus avancé ; `null` sans suivi ou sans tuto en cours. */
export function tutoEnCours(
  sections: TutoSection[],
  tutos: Tuto[],
  vues: Record<string, VueTuto> | null,
): { tuto: Tuto; progression: number } | null {
  if (!vues) return null;
  const visibles = sectionsDeTutos(sections, tutos).flatMap((s) => s.videos);
  let meilleur: { tuto: Tuto; progression: number } | null = null;
  for (const t of visibles) {
    const v = vues[t.id];
    if (etatVue(v) !== 'encours') continue;
    const progression = Math.max(0, Math.min(100, Math.round(v.progress)));
    if (!meilleur || progression > meilleur.progression) meilleur = { tuto: t, progression };
  }
  return meilleur;
}
