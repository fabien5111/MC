// Tutos vidéo (JEP-439) : logique pure, sans accès réseau ni base.
// Une vidéo est identifiée par son identifiant YouTube (11 caractères) : c'est
// lui qu'on enregistre, jamais l'adresse saisie. Titre et miniature en
// découlent (le titre est copié à l'enregistrement, la miniature se déduit).

export type TutoSection = { id: string; title: string; description: string | null; position: number };
export type Tuto = {
  id: string;
  section_id: string;
  youtube_id: string;
  youtube_title: string;
  /** Titre choisi par l'admin ; vide = titre YouTube. */
  title: string | null;
  author: string | null;
  duration_seconds: number | null;
  position: number;
  visible: boolean;
};

const ID_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;

/** Identifiant d'une vidéo YouTube depuis un lien (watch, youtu.be, shorts, embed, live) ; `null` sinon. */
export function idYoutube(brut: string): string | null {
  let u: URL;
  try {
    u = new URL(brut.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const hote = u.hostname.replace(/^www\./, '');
  let id: string | null = null;
  if (hote === 'youtu.be') id = u.pathname.slice(1).split('/')[0] || null;
  else if (hote === 'youtube.com' || hote === 'm.youtube.com' || hote === 'youtube-nocookie.com') {
    id = u.pathname === '/watch' ? u.searchParams.get('v') : (u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] ?? null);
  }
  return id && ID_YOUTUBE.test(id) ? id : null;
}

/** Miniature 16:9 sans bandes noires, déduite de l'identifiant (aucun appel à l'enregistrement). */
export const miniatureYoutube = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

export const lienYoutube = (id: string) => `https://www.youtube.com/watch?v=${id}`;

/** Lecteur intégré, sans cookie tant qu'on ne lit pas ; `autoplay` car il est ouvert par un clic. `suivi` active l'API JS (progression), `debut` reprend à une position. */
export const lecteurYoutube = (id: string, { debut = 0, suivi = false }: { debut?: number; suivi?: boolean } = {}) =>
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1` +
  (suivi ? '&enablejsapi=1' : '') +
  (debut > 0 ? `&start=${Math.floor(debut)}` : '');

export const titreAffiche = (t: Pick<Tuto, 'title' | 'youtube_title'>) => t.title?.trim() || t.youtube_title;

/** « 4:05 », « 1:02:30 » ; chaîne vide sans durée. */
export function dureeTexte(secondes: number | null | undefined): string {
  if (!secondes || secondes < 0) return '';
  const h = Math.floor(secondes / 3600);
  const m = Math.floor((secondes % 3600) / 60);
  const s = Math.floor(secondes % 60);
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Durée ISO 8601 de l'API YouTube (« PT1H2M30S ») en secondes ; `null` si illisible. */
export function dureeIsoEnSecondes(iso: string | null | undefined): number | null {
  const m = iso?.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return null;
  const [, j, h, mi, s] = m.map((x) => (x ? Number(x) : 0));
  const total = j * 86400 + h * 3600 + mi * 60 + s;
  return total > 0 ? total : null;
}

export type TutoSectionAvecVideos = TutoSection & { videos: Tuto[] };

/** Sections triées avec leurs vidéos visibles triées ; une section sans vidéo visible disparaît (`garderVides` pour l'admin). */
export function sectionsDeTutos(
  sections: TutoSection[],
  tutos: Tuto[],
  { garderVides = false, garderMasquees = false } = {},
): TutoSectionAvecVideos[] {
  const parPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position;
  return [...sections]
    .sort(parPosition)
    .map((s) => ({
      ...s,
      videos: tutos.filter((t) => t.section_id === s.id && (garderMasquees || t.visible)).sort(parPosition),
    }))
    .filter((s) => garderVides || s.videos.length > 0);
}

// ---------------------------------------------------------------------------
// Vidéo vue / en cours (lot 2) — membres connectés seulement
// ---------------------------------------------------------------------------

/** Part de la vidéo lue, en %, à partir de laquelle elle compte comme vue. */
export const SEUIL_VUE = 90;

export type VueTuto = {
  tuto_id: string;
  /** 0 à 100 ; mémoire de la lecture la plus avancée. */
  progress: number;
  /** Position de reprise en secondes (0 une fois la vidéo vue : on la rejoue depuis le début). */
  position_seconds: number;
  seen: boolean;
};

export type EtatVue = 'vue' | 'encours' | 'nouveau';

export function etatVue(v: VueTuto | undefined | null): EtatVue {
  if (v?.seen) return 'vue';
  return v && (v.progress > 0 || v.position_seconds > 0) ? 'encours' : 'nouveau';
}

/** Progression après une lecture : `seen` dès le seuil, jamais de recul sur la part la plus avancée. */
export function progressionApres(
  precedente: VueTuto | undefined | null,
  position: number,
  duree: number,
): Pick<VueTuto, 'progress' | 'position_seconds' | 'seen'> {
  const pos = Math.max(0, Number.isFinite(position) ? position : 0);
  const pct = duree > 0 ? Math.min(100, Math.round((pos / duree) * 100)) : 0;
  const seen = !!precedente?.seen || pct >= SEUIL_VUE;
  return {
    seen,
    progress: seen ? 100 : Math.max(precedente?.progress ?? 0, pct),
    // Vue : on repart du début ; sinon on reprend là où on s'est arrêté (sans les 5 premières secondes).
    position_seconds: seen ? 0 : pos < 5 ? 0 : Math.floor(pos),
  };
}

export function resumeVues(videos: Tuto[], vues: Record<string, VueTuto>): { vues: number; total: number } {
  return { vues: videos.filter((t) => vues[t.id]?.seen).length, total: videos.length };
}
