// Réglages d'affichage du profil public d'un pâtissier (JEP-420) — logique PURE,
// importable côté serveur comme côté client. Même doctrine que le carnet et la
// recherche : l'URL est le seul état de l'écran (rechargement, partage de lien
// et retour arrière restituent la même vue). Un réglage par défaut n'est jamais
// écrit dans l'adresse.

export const PROFIL_ONGLETS = ['recettes', 'realisations'] as const;
export type ProfilOnglet = (typeof PROFIL_ONGLETS)[number];

export const PROFIL_TRIS = ['recent', 'note', 'alpha'] as const;
export type ProfilTri = (typeof PROFIL_TRIS)[number];

export const PROFIL_TRI_LABELS: Record<ProfilTri, string> = {
  recent: 'Plus récentes',
  note: 'Mieux notées',
  alpha: 'Ordre alphabétique',
};

/** Seuils de note proposés (la recette doit avoir au moins cette moyenne). */
export const PROFIL_NOTES_MIN = [3, 4, 4.5] as const;

/** Même seuil que la recherche avancée : en deçà, le terme est ignoré. */
export const PROFIL_MIN_QUERY_LENGTH = 3;
export const PROFIL_QUERY_MAX = 60;

export type ProfilParams = {
  onglet: ProfilOnglet;
  q: string;
  cat: string;
  diff: number | null;
  note: number | null;
  tri: ProfilTri;
};

export const EMPTY_PROFIL_PARAMS: ProfilParams = {
  onglet: 'recettes',
  q: '',
  cat: '',
  diff: null,
  note: null,
  tri: 'recent',
};

type SearchParams = Record<string, string | string[] | undefined>;

function un(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? '';
}

/** Lit l'adresse : toute valeur inconnue retombe sur le défaut, jamais d'erreur. */
export function parseProfilParams(sp: SearchParams): ProfilParams {
  const onglet = un(sp.onglet);
  const tri = un(sp.tri);
  const diff = Number.parseInt(un(sp.diff), 10);
  const note = Number.parseFloat(un(sp.note).replace(',', '.'));
  const cat = un(sp.cat).trim();
  return {
    onglet: (PROFIL_ONGLETS as readonly string[]).includes(onglet) ? (onglet as ProfilOnglet) : 'recettes',
    q: un(sp.q).trim().slice(0, PROFIL_QUERY_MAX),
    cat: /^[a-z0-9-]{1,60}$/i.test(cat) ? cat : '',
    diff: Number.isInteger(diff) && diff > 0 ? diff : null,
    note: (PROFIL_NOTES_MIN as readonly number[]).includes(note) ? note : null,
    tri: (PROFIL_TRIS as readonly string[]).includes(tri) ? (tri as ProfilTri) : 'recent',
  };
}

/** Chaîne de requête (avec « ? » ou vide), sans aucun réglage par défaut. */
export function profilParamsToQuery(p: ProfilParams): string {
  const u = new URLSearchParams();
  if (p.onglet !== 'recettes') u.set('onglet', p.onglet);
  if (p.q.trim()) u.set('q', p.q.trim());
  if (p.cat) u.set('cat', p.cat);
  if (p.diff != null) u.set('diff', String(p.diff));
  if (p.note != null) u.set('note', String(p.note));
  if (p.tri !== 'recent') u.set('tri', p.tri);
  const s = u.toString();
  return s ? `?${s}` : '';
}

/** Terme réellement appliqué : vide tant qu'il compte moins de 3 caractères. */
export function termeEffectif(q: string): string {
  const t = q.trim();
  return t.length >= PROFIL_MIN_QUERY_LENGTH ? t : '';
}

/** Nombre de réglages de filtre actifs (l'onglet n'en est pas un). */
export function filtresActifs(p: ProfilParams): number {
  return [termeEffectif(p.q) !== '', p.cat !== '', p.diff != null, p.note != null, p.tri !== 'recent'].filter(Boolean).length;
}

export function noteLabel(n: number): string {
  return `${String(n).replace('.', ',')} et plus`;
}
