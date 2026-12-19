// Mode projet — relecture du projet par un chef « meilleur ouvrier de France »
// (revue MOF, 19/12/2026, sans ticket). Logique pure, testée : représentation
// du projet envoyée à l'IA, lecture de la revue rendue, texte des « points à
// vérifier ».
//
// Même démarche que la revue MOF des compétences `recette-jira` et
// `nouveau-composant` : le chef PROPOSE des ajustements numérotés, le membre
// choisit. Ici, rien n'est réécrit dans la recette : un ajustement retenu
// devient un « point à vérifier » sur l'étape qu'il concerne
// (`recipe_steps.points_a_verifier`), compté dans « Reste à faire » et rappelé
// dans les fournées d'essai. Le membre corrige lui-même.
//
// Module sans accès base : lu par la route, la lecture serveur et l'écran.
import { normSearch } from '@/lib/text-search';
import { NOTE_VERIF_MAX } from '@/lib/projects';

// ── Le projet, tel qu'il est envoyé au chef ─────────────────

export type IngredientRevue = { nom: string; quantite: string | null; unite: string | null; commentaire: string | null };

export type EtapeRevue = {
  /** Identifiant de l'étape en base (`recipe_steps.id`). */
  id: number;
  /** Repère court donné au chef (« P2E1 », « A1 ») : il le recopie dans ses ajustements. */
  ref: string;
  titre: string | null;
  description: string | null;
  sousEtapes: string[];
  /** Jour relatif à la dégustation (`day_offset`, 0 = jour J, -1 = la veille). */
  jour: number | null;
  preparation: number | null;
  cuisson: number | null;
  repos: number | null;
  temperature: number | null;
  conseils: string | null;
  ingredients: IngredientRevue[];
};

export type PreparationRevue = { nom: string; role: string | null; etapes: EtapeRevue[] };

/** Une étape d'une fournée d'essai, telle que le chef la lit. */
export type EtapeEssaiRevue = {
  /** Repère de l'étape actuelle du projet (« P2E1 »), `null` si elle n'a pas été retrouvée. */
  ref: string | null;
  titre: string | null;
  commentaire: string | null;
  /** « Quantité obtenue » (`batch_steps.ecart_produit_g`) : > 0 en trop, < 0 manquante, en grammes. */
  ecartG: number | null;
  sousEtapes: { texte: string; commentaire: string }[];
  /** Ingrédients dont la quantité réelle diffère de la prévue, ou commentés. */
  ingredients: { nom: string; prevu: number | null; reel: number | null; unite: string | null; commentaire: string | null }[];
};

/** Une fournée d'essai du projet (`batches`), avec ses constats. */
export type EssaiRevue = {
  date: string | null;
  statut: string;
  verdict: string | null;
  commentaireGlobal: string | null;
  etapes: EtapeEssaiRevue[];
};

export type ProjetRevue = {
  titre: string;
  intention: string | null;
  format: string | null;
  /** Moule en clair : forme, dimensions, nombre d'exemplaires (`null` hors moule). */
  moule?: string | null;
  parts: number | null;
  /** Fournées d'essai, la plus récente d'abord. */
  essais?: EssaiRevue[];
  description: string | null;
  preparations: PreparationRevue[];
  /** Étapes hors préparation (assemblage final). */
  assemblage: EtapeRevue[];
};

/** Repère d'une étape : « P<n° préparation>E<n° étape> », « A<n°> » pour l'assemblage. */
export function refEtape(preparation: number | null, etape: number): string {
  return preparation == null ? `A${etape + 1}` : `P${preparation + 1}E${etape + 1}`;
}

export function toutesLesEtapes(p: ProjetRevue): EtapeRevue[] {
  return [...p.preparations.flatMap((pr) => pr.etapes), ...p.assemblage];
}

const net = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

function jourTexte(j: number | null): string | null {
  if (j == null || j === 0) return j === 0 ? 'jour J' : null;
  return j < 0 ? `J${j}` : `J+${j}`;
}

function etapeEnTexte(e: EtapeRevue): string[] {
  const temps = [
    e.preparation ? `préparation ${e.preparation} min` : null,
    e.cuisson ? `cuisson ${e.cuisson} min` : null,
    e.temperature ? `${e.temperature} °C` : null,
    e.repos ? `repos ${e.repos} min` : null,
    jourTexte(e.jour),
  ].filter(Boolean);
  const lignes = [`[${e.ref}] ${net(e.titre) || 'Étape sans titre'}${temps.length ? ` (${temps.join(', ')})` : ''}`];
  for (const it of e.ingredients) {
    const qte = [net(it.quantite), net(it.unite)].filter(Boolean).join(' ');
    const com = net(it.commentaire);
    lignes.push(`  - ${qte ? `${qte} ` : ''}${net(it.nom)}${com ? ` (${com})` : ''}`);
  }
  if (e.sousEtapes.length) e.sousEtapes.forEach((s, i) => lignes.push(`  ${i + 1}. ${net(s)}`));
  else if (net(e.description)) lignes.push(`  ${net(e.description)}`);
  if (net(e.conseils)) lignes.push(`  Conseils : ${net(e.conseils)}`);
  return lignes;
}

const FORME_TEXTE: Record<string, string> = {
  cylindre: 'rond',
  pave: 'rectangulaire',
  'demi-cylindre': 'bûche (demi-cylindre)',
};

/**
 * Le moule en clair pour le chef : forme, dimensions avec leur nom (diamètre,
 * hauteur…), nombre d'exemplaires. `null` si rien d'exploitable : le chef doit
 * alors savoir que les dimensions sont inconnues, pas les deviner.
 */
export function mouleEnTexte(m: {
  nom: string | null;
  forme: string | null;
  dims: unknown;
  exemplaires: number | null;
}): string | null {
  const NOMS: Record<string, string> = {
    diametre: 'diamètre',
    hauteur: 'hauteur',
    longueur: 'longueur',
    largeur: 'largeur',
  };
  const dims =
    m.dims && typeof m.dims === 'object' && !Array.isArray(m.dims)
      ? Object.entries(m.dims as Record<string, unknown>)
          .map(([k, v]) => [k, Number(v)] as const)
          .filter(([, v]) => isFinite(v) && v > 0)
          .map(([k, v]) => `${NOMS[k] ?? k} ${String(v).replace('.', ',')} cm`)
      : [];
  const morceaux = [
    net(m.nom) || null,
    m.forme ? FORME_TEXTE[m.forme] ?? m.forme : null,
    dims.length ? dims.join(', ') : 'dimensions non renseignées',
    m.exemplaires && m.exemplaires > 1 ? `${m.exemplaires} exemplaires` : null,
  ].filter(Boolean);
  return morceaux.length ? morceaux.join(' — ') : null;
}

const VERDICT_TEXTE: Record<string, string> = {
  to_review: 'à revoir',
  ok: 'correct',
  validated: 'validé',
};
const STATUT_TEXTE: Record<string, string> = {
  planifiee: 'en cours',
  terminee: 'terminée',
  abandonnee: 'abandonnée',
};

const nombre = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');

/** Les fournées d'essai en texte : seulement ce qui a été constaté. */
export function essaisEnTexte(essais: EssaiRevue[]): string[] {
  const lignes: string[] = [];
  essais.forEach((e, i) => {
    const tete = [
      `ESSAI ${i + 1}`,
      e.date ? `du ${e.date}` : null,
      `(fournée ${STATUT_TEXTE[e.statut] ?? e.statut}${e.verdict ? `, verdict de l'auteur : ${VERDICT_TEXTE[e.verdict] ?? e.verdict}` : ''})`,
    ].filter(Boolean);
    lignes.push('', tete.join(' '));
    if (net(e.commentaireGlobal)) lignes.push(`  Bilan de l'auteur : ${net(e.commentaireGlobal)}`);
    for (const et of e.etapes) {
      const constats: string[] = [];
      if (net(et.commentaire)) constats.push(`    Commentaire : ${net(et.commentaire)}`);
      if (et.ecartG) {
        constats.push(
          `    Quantité obtenue : ${nombre(Math.abs(et.ecartG))} g ${et.ecartG > 0 ? 'EN TROP' : 'MANQUANTS'} par rapport au besoin`,
        );
      }
      for (const s of et.sousEtapes) constats.push(`    Sous-étape « ${net(s.texte)} » : ${net(s.commentaire)}`);
      for (const it of et.ingredients) {
        const u = net(it.unite);
        const ecart =
          it.reel != null && it.prevu != null && it.reel !== it.prevu
            ? `${nombre(it.reel)} ${u} utilisés au lieu de ${nombre(it.prevu)} ${u}`.replace(/\s+/g, ' ')
            : it.prevu != null
              ? `${nombre(it.prevu)} ${u} prévus`.replace(/\s+/g, ' ')
              : null;
        const com = net(it.commentaire);
        constats.push(`    ${net(it.nom)} : ${[ecart, com].filter(Boolean).join(' — ')}`);
      }
      if (!constats.length) continue;
      lignes.push(`  ${et.ref ? `[${et.ref}] ` : ''}${net(et.titre) || 'Étape sans titre'}${et.ref ? '' : " (étape qui n'existe plus dans le projet)"}`);
      lignes.push(...constats);
    }
  });
  return lignes;
}

/** Le projet en texte lisible, repères d'étape compris. */
export function projetEnTexte(p: ProjetRevue): string {
  const lignes: string[] = [`Dessert : ${net(p.titre) || 'sans nom'}`];
  if (net(p.intention)) lignes.push(`Intention de l'auteur : ${net(p.intention)}`);
  if (net(p.format)) lignes.push(`Format : ${net(p.format)}`);
  if (net(p.moule)) lignes.push(`Moule : ${net(p.moule)}`);
  if (p.parts) lignes.push(`Nombre de parts : ${p.parts}`);
  if (net(p.description)) lignes.push(`Description : ${net(p.description)}`);
  p.preparations.forEach((pr, i) => {
    lignes.push('', `PRÉPARATION ${i + 1} — ${net(pr.nom)}${pr.role ? ` (rôle : ${net(pr.role)})` : ''}`);
    if (!pr.etapes.length) lignes.push('  (pas encore de recette)');
    pr.etapes.forEach((e) => lignes.push(...etapeEnTexte(e)));
  });
  if (p.assemblage.length) {
    lignes.push('', 'ASSEMBLAGE');
    p.assemblage.forEach((e) => lignes.push(...etapeEnTexte(e)));
  }
  if (p.essais?.length) {
    lignes.push('', 'FOURNÉES D’ESSAI DÉJÀ RÉALISÉES (constats de l’auteur, la plus récente d’abord ; les quantités sont celles de la fournée, la recette a pu changer depuis)');
    lignes.push(...essaisEnTexte(p.essais));
  }
  return lignes.join('\n');
}

// ── La revue rendue ─────────────────────────────────────────

export const CATEGORIES_REVUE = ['correction', 'suggestion', 'a_verifier'] as const;
export type CategorieRevue = (typeof CATEGORIES_REVUE)[number];

export const LIBELLE_CATEGORIE: Record<CategorieRevue, string> = {
  correction: 'Corrections',
  suggestion: 'Suggestions',
  a_verifier: 'À vérifier',
};

export type ControleRevue = { point: string; ok: boolean; detail: string };

export type AjustementRevue = {
  numero: number;
  categorie: CategorieRevue;
  /** Étape concernée, `null` si aucune n'a pu être retrouvée (ajustement non reportable). */
  stepId: number | null;
  /** Ce que le chef a nommé : « Crémeux — étape 2 », « Montage »… */
  partie: string;
  champ: string;
  avant: string;
  apres: string;
  raison: string;
};

export type Revue = {
  verdict: string;
  controles: ControleRevue[];
  ajustements: AjustementRevue[];
  /** Points que le chef ne sait pas trancher, sans recommandation. */
  humain: string[];
};

/** Revue gardée sur le projet (`recipe_projects.derniere_revue`). */
export type RevueEnregistree = Revue & {
  date: string;
  modele: string;
  /** Numéros des ajustements déjà reportés en « points à vérifier ». */
  retenus: number[];
};

const texte = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

function categorie(v: unknown): CategorieRevue {
  const s = normSearch(typeof v === 'string' ? v : '').replace(/[^a-z]/g, '');
  if (s.startsWith('correct')) return 'correction';
  if (s.startsWith('sugg')) return 'suggestion';
  return 'a_verifier';
}

/**
 * Retrouve l'étape d'un ajustement : par son repère (« P2E1 »), sinon par le
 * nom de préparation cité (première étape de cette préparation), sinon `null`.
 */
export function etapeDeAjustement(p: ProjetRevue, ref: string, partie: string): number | null {
  const r = ref.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const parRef = toutesLesEtapes(p).find((e) => e.ref === r);
  if (parRef) return parRef.id;
  const cherche = normSearch(partie);
  if (!cherche) return null;
  const prep = p.preparations.find((pr) => pr.etapes.length && cherche.includes(normSearch(pr.nom)));
  if (prep) return prep.etapes[0].id;
  if (cherche.includes('assemblage') || cherche.includes('montage')) return p.assemblage[0]?.id ?? null;
  return null;
}

/** Lit la réponse de l'IA (déjà décodée en JSON), sans jamais lever. */
export function normaliserRevue(raw: unknown, projet: ProjetRevue): Revue {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const controles: ControleRevue[] = (Array.isArray(o.controles) ? o.controles : [])
    .slice(0, 20)
    .map((c) => {
      const x = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
      return { point: texte(x.point, 120), ok: normSearch(texte(x.statut, 20)) === 'ok', detail: texte(x.detail, 600) };
    })
    .filter((c) => c.point);

  const vus = new Set<number>();
  const ajustements: AjustementRevue[] = [];
  for (const a of (Array.isArray(o.ajustements) ? o.ajustements : []).slice(0, 25)) {
    const x = (a && typeof a === 'object' ? a : {}) as Record<string, unknown>;
    const apres = texte(x.apres, 400);
    const raison = texte(x.raison, 500);
    if (!apres && !raison) continue;
    let numero = Math.round(Number(x.numero));
    if (!Number.isFinite(numero) || numero < 1 || vus.has(numero)) numero = Math.max(0, ...vus) + 1;
    vus.add(numero);
    const partie = texte(x.partie, 120);
    ajustements.push({
      numero,
      categorie: categorie(x.categorie),
      stepId: etapeDeAjustement(projet, texte(x.etape, 12), partie),
      partie,
      champ: texte(x.champ, 80),
      avant: texte(x.avant, 400),
      apres,
      raison,
    });
  }
  ajustements.sort((a, b) => a.numero - b.numero);

  return {
    verdict: texte(o.verdict, 400) || 'Revue sans verdict.',
    controles,
    ajustements,
    humain: (Array.isArray(o.humain) ? o.humain : []).map((h) => texte(h, 400)).filter(Boolean).slice(0, 10),
  };
}

/** Relit une revue enregistrée (colonne jsonb), `null` si illisible. */
export function lireRevueEnregistree(v: unknown): RevueEnregistree | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Partial<RevueEnregistree>;
  if (typeof o.verdict !== 'string' || !Array.isArray(o.ajustements) || typeof o.date !== 'string') return null;
  return {
    verdict: o.verdict,
    controles: Array.isArray(o.controles) ? o.controles : [],
    ajustements: o.ajustements,
    humain: Array.isArray(o.humain) ? o.humain : [],
    date: o.date,
    modele: typeof o.modele === 'string' ? o.modele : '',
    retenus: Array.isArray(o.retenus) ? o.retenus.filter((n): n is number => typeof n === 'number') : [],
  };
}

// ── Points à vérifier ───────────────────────────────────────

/**
 * Texte du point à vérifier né d'un ajustement retenu : ce qu'il faut changer,
 * sans la raison (19/12/2026). La note sert de liste de contrôle ; la raison
 * complète reste dans la relecture gardée sur le projet, que la ligne cite.
 */
export function texteAjustement(a: AjustementRevue): string {
  const champ = a.champ ? `${a.champ} : ` : '';
  const valeur = a.avant ? `${a.avant} → ${a.apres}` : a.apres;
  return `Chef IA n° ${a.numero} — ${champ}${valeur}${a.raison ? ' (détail dans la relecture)' : ''}`;
}

/**
 * Ajoute un ajustement à la note existante d'une étape, sur une nouvelle ligne,
 * en tenant le plafond de la colonne (`NOTE_VERIF_MAX`). Un ajout déjà présent
 * n'est pas répété ; un ajout trop long est tronqué (« … »). `null` = plus
 * aucune place dans la note.
 */
export function ajouterAuPoint(
  existant: string | null,
  ajout: string,
  max = NOTE_VERIF_MAX,
): { texte: string; tronque: boolean } | null {
  const base = (existant ?? '').trim();
  const a = ajout.trim();
  if (base.includes(a)) return { texte: base, tronque: false };
  const sep = base ? '\n' : '';
  const place = max - base.length - sep.length;
  if (place < 20) return null;
  if (a.length <= place) return { texte: base + sep + a, tronque: false };
  return { texte: base + sep + a.slice(0, place - 1).trimEnd() + '…', tronque: true };
}

/** Compte les ajustements déjà écrits dans un flux JSON partiel (progression). */
export function ajustementsDansFlux(partiel: string): number {
  const i = partiel.indexOf('"ajustements"');
  if (i < 0) return 0;
  return (partiel.slice(i).match(/"numero"\s*:/g) ?? []).length;
}

/**
 * Avancement estimé de la relecture, de 0 à 0,95 (1 n'est atteint qu'à la
 * réponse). Pendant que le chef réfléchit, l'API n'envoie rien : la barre suit
 * le temps écoulé et ralentit sans s'arrêter (≈ 60 % à 90 s). Dès qu'il rédige,
 * elle repart du point atteint et avance avec les ajustements écrits.
 */
export function progressionRevue(ecouleMs: number, redaction: boolean, ajustements: number): number {
  const lecture = 0.7 * (1 - Math.exp(-Math.max(0, ecouleMs) / 75_000));
  if (!redaction) return lecture;
  const depart = Math.max(lecture, 0.6);
  return depart + (0.95 - depart) * (1 - Math.exp(-Math.max(0, ajustements) / 5));
}
