// Identité facultative d'un profil : devise, ville, âge (logique PURE, testée).
// La date de naissance ne quitte jamais le serveur ni le propriétaire : seul
// l'âge calculé est affiché, et seulement à partir de `AGE_AFFICHAGE_MIN`.

export const DEVISE_MAX = 120;
export const VILLE_MAX = 60;
/** Âge minimal pour saisir une date de naissance (même seuil que l'attestation d'âge). */
export const AGE_SAISIE_MIN = 15;
/** Âge à partir duquel l'âge est montré sur le profil public (jamais celui d'un mineur). */
export const AGE_AFFICHAGE_MIN = 18;
const AGE_MAX = 110;

/** Texte libre facultatif : espaces réduits, borné ; vide → null. */
function nettoyer(valeur: string | null | undefined, max: number): string | null {
  const t = (valeur ?? '').replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, max) : null;
}

export const nettoyerDevise = (v: string | null | undefined) => nettoyer(v, DEVISE_MAX);
export const nettoyerVille = (v: string | null | undefined) => nettoyer(v, VILLE_MAX);

/** Âge révolu à `now` d'une date `AAAA-MM-JJ` ; null si la date est illisible ou future. */
export function ageDepuis(naissance: string | null | undefined, now: Date = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(naissance ?? '');
  if (!m) return null;
  const [a, mo, j] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(a, mo - 1, j));
  if (d.getUTCFullYear() !== a || d.getUTCMonth() !== mo - 1 || d.getUTCDate() !== j) return null;
  let age = now.getUTCFullYear() - a;
  const avant = now.getUTCMonth() + 1 < mo || (now.getUTCMonth() + 1 === mo && now.getUTCDate() < j);
  if (avant) age -= 1;
  return age >= 0 ? age : null;
}

/** Contrôle d'une saisie : message d'erreur, ou null si acceptable (vide accepté). */
export function erreurNaissance(naissance: string, now: Date = new Date()): string | null {
  if (!naissance) return null;
  const age = ageDepuis(naissance, now);
  if (age === null) return 'La date de naissance est invalide.';
  if (age < AGE_SAISIE_MIN) return `Il faut avoir au moins ${AGE_SAISIE_MIN} ans pour renseigner une date de naissance.`;
  if (age > AGE_MAX) return 'La date de naissance est invalide.';
  return null;
}

/** Âge à montrer sur le profil public : null sous 18 ans ou si la date est illisible. */
export function ageAffichable(naissance: string | null | undefined, now: Date = new Date()): number | null {
  const age = ageDepuis(naissance, now);
  return age !== null && age >= AGE_AFFICHAGE_MIN && age <= AGE_MAX ? age : null;
}

/** « Reims · 34 ans · Membre depuis … » : seules les parties présentes. */
export function ligneIdentite(parts: { ville?: string | null; age?: number | null; depuis?: string | null }): string {
  return [
    parts.ville || null,
    parts.age != null ? `${parts.age} ans` : null,
    parts.depuis ? `Membre depuis ${parts.depuis}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
