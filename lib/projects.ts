// Mode projet — constantes et prédicats purs.
//
// `lib/projects.ts` (pur) / `lib/projects-data.ts` (accès base, server-only,
// à venir avec le parcours guidé) : même séparation que `ideas.ts` /
// `ideas-data.ts`, sans quoi le formulaire client tirerait `next/headers` et
// casserait le build.
//
// Une recette porte désormais DEUX axes indépendants, à ne jamais confondre :
//
//   `status`                  — modération : draft → pending → published / rejected
//   `kind` + `project_stage`  — mode projet
//
// Ils ne se recouvrent pas : une recette peut être un projet finalisé et non
// publié. En particulier, `status = 'draft'` (brouillon de modération, qui
// existe depuis toujours et s'affiche dans le carnet sous « Brouillons ») n'a
// rien à voir avec `project_stage = 'wizard'`.

import { arrondirQuantite, type SeuilsArrondi } from '@/lib/arrondi-unite';
import { ingredientKey } from '@/lib/ingredient-name';

export type RecipeKind = 'simple' | 'project';
export type ProjectStage = 'wizard' | 'ready' | 'dissolved';

// Marques portées par la ligne `recipes`. Volontairement souple (`string`
// plutôt que les unions ci-dessus) : c'est ce que rend la base, et un
// `project_stage` inconnu doit se comporter comme une recette ordinaire
// plutôt que faire échouer un rendu.
export type ProjectMarks = { kind?: string | null; project_stage?: string | null };

export const PROJECT_STAGE_LABELS: Record<ProjectStage, string> = {
  wizard: 'Projet en cours',
  ready: 'Projet',
  dissolved: 'Projet',
};

// Recette issue du mode projet, quel que soit son avancement. Porte la vue
// par composants et les crédits d'auteur (spec §8.4, §9).
export function isProjectRecipe(r: ProjectMarks | null | undefined): boolean {
  return r?.kind === 'project';
}

// **Le seul prédicat d'étanchéité.** Un projet en cours d'élaboration ne doit
// apparaître nulle part où l'on liste des recettes, hors de l'espace
// « Projets » du carnet (spec §10) : ni recherche, ni flux public, ni
// favoris, ni partage, ni sélecteur de sous-recette.
//
// Un projet `ready` ou `dissolved`, lui, est une recette ordinaire : carnet,
// recherche, partage, publication — il se comporte exactement comme les
// autres, et aucun filtre ne doit le distinguer. C'est ce qui réduit la
// surface du §10 à une poignée de points, et ce qui rend la validation d'un
// projet aussi simple qu'un changement d'état.
export function isProjectDraft(r: ProjectMarks | null | undefined): boolean {
  return r?.kind === 'project' && r?.project_stage === 'wizard';
}

// Projet validé (JEP-430) : devenu une recette ordinaire (`ready`, ou
// `dissolved` après un passage dans /creer), il reste visible dans la portée
// « Projets » du carnet avec l'étiquette « Projet validé », et sa page projet
// (`/projets/[id]`) garde ses fournées d'essai.
export function isProjectValidated(r: ProjectMarks | null | undefined): boolean {
  return r?.kind === 'project' && (r?.project_stage === 'ready' || r?.project_stage === 'dissolved');
}

// Rouvrir un projet validé (« Rouvrir le projet ») : l'erreur de validation se
// corrige en repassant le projet en cours (`ready` → `wizard`). Seul un projet
// `ready` se rouvre — un projet dissous par `/creer` n'a plus de composants à
// retrouver. Une recette publiée ou en attente de modération ne repasse pas en
// projet sous les yeux des visiteurs (ou du modérateur) : on la duplique, et la
// copie s'ouvre comme un projet en cours.
export type EtatReouverture = 'possible' | 'publiee' | 'moderation' | 'dissous' | 'aucun';
export function etatReouverture(r: ProjectMarks & { status?: string | null }): EtatReouverture {
  if (r.kind !== 'project') return 'aucun';
  if (r.project_stage === 'dissolved') return 'dissous';
  if (r.project_stage !== 'ready') return 'aucun';
  if (r.status === 'published') return 'publiee';
  if (r.status === 'pending') return 'moderation';
  return 'possible';
}

// Texte de la confirmation. `restaurees` : fournées envoyées dans la recette à
// la validation, qui redeviendront des essais ; `null` = inconnu (colonne
// `essai_leve_a_validation` absente), rien n'en est dit.
export function messageReouverture(restaurees: number | null): string {
  const lignes = [
    'Rouvrir ce projet ?',
    'La recette quitte « Mes recettes » et revient dans « Projets », en cours, jusqu’à sa prochaine validation. Ses fournées se lancent alors comme des essais.',
  ];
  if (restaurees && restaurees > 0) {
    lignes.push(
      restaurees > 1
        ? `Les ${restaurees} fournées envoyées dans la recette à la validation redeviendront des essais du projet.`
        : 'La fournée envoyée dans la recette à la validation redeviendra un essai du projet.',
    );
  }
  lignes.push('Vous pourrez valider de nouveau à tout moment : l’étape d’assemblage sera alors réécrite.');
  return lignes.join('\n\n');
}

export function messageDuplicationProjet(etat: 'publiee' | 'moderation'): string {
  const raison =
    etat === 'publiee'
      ? 'Cette recette est publiée : elle ne peut plus redevenir un projet en cours sans disparaître du site.'
      : 'Cette recette attend la validation d’un modérateur : elle ne peut pas redevenir un projet en cours.';
  return `${raison}\n\nPour la retravailler, dupliquez-la : la copie, privée et en brouillon, s’ouvre comme un projet en cours, avec ses préparations. La recette d’origine ne change pas.`;
}

// Fournée d'essai d'un projet (JEP-430) : `batches.essai_projet`, posée au
// lancement d'un essai et levée à la validation pour les fournées que le membre
// envoie dans la recette. Colonne posée par `psql` : absente (migration pas
// jouée), une fournée d'un projet en cours vaut essai — l'ancienne règle —, et
// toute autre fournée vaut fournée ordinaire.
export function estFourneeEssai(
  batch: { essai_projet?: boolean | null } | object,
  recetteEnCours: boolean,
): boolean {
  if ('essai_projet' in batch) return (batch as { essai_projet?: boolean | null }).essai_projet === true;
  return recetteEnCours;
}

// Fournées d'essai pré-cochées dans « Valider le projet » (JEP-430) : celles
// dont l'essai a été jugé « Validée » — le membre a déjà dit qu'elles
// représentent la recette. Les autres restent des essais par défaut.
export function selectionInitialeEssais(essais: { id: number; verdict: string | null }[]): number[] {
  return essais.filter((e) => e.verdict === 'validated').map((e) => e.id);
}

// Nom d'une fournée d'ESSAI d'un projet en cours, partout où elle s'affiche
// (planning par jour, cartes « En cuisine », en-tête de la fournée) : préfixé
// « [Projet] » pour ne pas la confondre avec une recette ordinaire du même nom.
// Affichage seul — jamais écrit en base (`batches.recipe_title` reste le titre).
export const PREFIXE_PROJET = '[Projet] ';
export function titreAvecProjet(titre: string, recette: ProjectMarks | null | undefined): string {
  return titre && isProjectDraft(recette) ? PREFIXE_PROJET + titre : titre;
}

// Projet dont les étapes ont été ré-enregistrées par l'éditeur classique.
// `CreerForm` fait un `delete` + `insert` complet à chaque sauvegarde : tous
// les `recipe_steps.component_id` disparaissent, et avec eux la vue par
// composants. Les composants eux-mêmes — donc les crédits d'auteur — sont
// conservés : §9 est un engagement vis-à-vis d'auteurs tiers, pas un confort
// d'affichage, et il ne doit pas suffire d'ouvrir puis d'enregistrer une
// recette pour la blanchir de ses emprunts.
export function isProjectDissolved(r: ProjectMarks | null | undefined): boolean {
  return r?.kind === 'project' && r?.project_stage === 'dissolved';
}

// ── Format visé (étape 2) ─────────────────────────────────────────────────
//
// Les quatre formats de la spec, exprimés dans le modèle DÉJÀ en place plutôt
// que dans un vocabulaire parallèle : `recipes.measure_type` +
// `mold_type_id` + `mold_dims`, exactement ce que `BatchWidget` lit pour
// calculer les coefficients surface/volume d'un ajustement. Un format rangé
// ailleurs couperait le mode projet de toute la machinerie de mise à
// l'échelle (cf. CLAUDE.md « Mode projet »).
//
// `forme` renvoie aux formes du référentiel `mold_types` (colonne `forme`),
// ce qui permet de proposer les moules pertinents et rien d'autre.
export type ProjectFormat = 'round' | 'rectangular' | 'log' | 'individual' | 'free';

// `countLabel` : tout format en moule se réalise en N exemplaires (JEP-254,
// point 3) — deux entremets ronds, trois bûches — et plus seulement les
// empreintes individuelles. Le nombre est porté par `recipes.yield_qty`,
// exactement ce que `componentScaleProposal` multiplie déjà (rapport des
// nombres de pièces).
export const PROJECT_FORMATS: Record<
  ProjectFormat,
  {
    label: string;
    hint: string;
    forme: string | null;
    dims: { key: string; label: string }[];
    countLabel: string | null;
  }
> = {
  round: {
    label: 'Cercle ou moule rond',
    hint: 'Entremets, tarte, gâteau rond',
    forme: 'cylindre',
    dims: [
      { key: 'diametre', label: 'Diamètre' },
      { key: 'hauteur', label: 'Hauteur' },
    ],
    countLabel: 'Nombre de gâteaux',
  },
  rectangular: {
    label: 'Cadre ou moule rectangulaire',
    hint: 'Entremets à trancher, tarte rectangulaire',
    forme: 'rectangulaire',
    dims: [
      { key: 'longueur', label: 'Longueur' },
      { key: 'largeur', label: 'Largeur' },
      { key: 'hauteur', label: 'Hauteur' },
    ],
    countLabel: 'Nombre de gâteaux',
  },
  // Gouttière à bûche : demi-cylindre couché, que `moldMetrics` sait déjà
  // mesurer à partir de sa longueur et de sa largeur (diamètre de la
  // gouttière) — même forme que le référentiel `mold_types`.
  log: {
    label: 'Bûche',
    hint: 'Gouttière ou moule à bûche',
    forme: 'demi-cylindre',
    dims: [
      { key: 'longueur', label: 'Longueur' },
      { key: 'largeur', label: 'Largeur' },
    ],
    countLabel: 'Nombre de bûches',
  },
  individual: {
    label: 'Empreintes individuelles',
    hint: 'Petits gâteaux, dômes, tartelettes',
    forme: null,
    dims: [
      { key: 'diametre', label: 'Diamètre unitaire' },
      { key: 'hauteur', label: 'Hauteur' },
    ],
    countLabel: 'Nombre d’empreintes',
  },
  free: {
    label: 'Format libre',
    hint: 'Nombre de parts seulement',
    forme: null,
    dims: [],
    countLabel: null,
  },
};

// Nombre d'exemplaires du projet (bûches, gâteaux, empreintes), porté par
// `recipes.yield_qty` — jamais `servings`, qui est le nombre de PARTS. Même
// lecture que la page projet : 1 par défaut si la valeur est absente ou
// invalide.
export function nombreExemplaires(yieldQty: string | number | null | undefined): number {
  const n = parseInt(String(yieldQty ?? '1'), 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

// Phrase transmise à l'IA d'ajustement quand le projet compte plusieurs
// exemplaires : dans le libellé du format (« 2 × 27 cm × 10 cm »), le nombre
// se confondait avec une dimension. Le nom vient du `countLabel` du format
// (« Nombre de bûches » → « bûches ») ; à défaut, « exemplaires ». `null`
// pour un seul exemplaire (rien à préciser).
export function phraseExemplairesIA(nombre: number, format: ProjectFormat | null | undefined): string | null {
  if (!Number.isFinite(nombre) || nombre <= 1) return null;
  const libelle = format ? PROJECT_FORMATS[format]?.countLabel : null;
  const nom = libelle ? libelle.replace(/^Nombre\s+(de\s+|d['’]\s*)/i, '').trim() : '';
  return (
    `Nombre d’exemplaires à réaliser : ${nombre}${nom ? ` ${nom}` : ''}. ` +
    'Les dimensions indiquées sont celles d’UN exemplaire ; la quantité calculée doit couvrir l’ENSEMBLE des exemplaires.'
  );
}

export const PROJECT_FORMAT_KEYS = Object.keys(PROJECT_FORMATS) as ProjectFormat[];

export function isProjectFormat(v: unknown): v is ProjectFormat {
  return typeof v === 'string' && v in PROJECT_FORMATS;
}

// Format affiché à l'étape 2, relu depuis ce que porte la recette. Le format
// n'a pas de colonne propre (il vit sur `recipes`, cf. CLAUDE.md) : il se
// déduit de la forme du moule choisi, sinon des dimensions saisies. Seule
// ambiguïté restante, sans moule choisi : un rond en plusieurs exemplaires se
// relit comme des empreintes individuelles — mêmes dimensions, même calcul
// (cf. `projectTargetForme`), seul le libellé diffère.
export function deduceProjectFormat(p: {
  measure_type: string | null;
  forme: string | null;
  dims: Record<string, unknown>;
  count: number;
}): ProjectFormat {
  if (p.measure_type !== 'mold') return 'free';
  if (p.forme === 'cylindre') return 'round';
  if (p.forme === 'rectangulaire' || p.forme === 'oblong') return 'rectangular';
  if (p.forme === 'demi-cylindre') return 'log';
  if (p.forme) return 'individual';
  if (p.dims.longueur != null) return p.dims.hauteur != null ? 'rectangular' : 'log';
  return p.count > 1 ? 'individual' : 'round';
}

// Forme géométrique de la cible pour le calcul des coefficients : celle du
// moule choisi, sinon celle qu'implique le format. Sans ce repli, un projet
// « cercle Ø 20 » dont le moule du référentiel n'était pas précisé ne
// donnait aucune proposition d'après le format.
export function projectTargetForme(p: {
  measure_type: string | null;
  forme: string | null;
  dims: Record<string, unknown>;
  count: number;
}): string | null {
  if (p.forme) return p.forme;
  const f = deduceProjectFormat(p);
  if (f === 'individual') return 'cylindre';
  return PROJECT_FORMATS[f].forme;
}

// Colonnes de `recipes` écrites pour un format visé — partagé par l'étape 2
// et par la création du projet (/api/projet), qui y pose la proposition de
// l'IA.
export function projectFormatPayload(input: {
  format: ProjectFormat;
  title: string;
  servings: number;
  dims: Record<string, number>;
  count: number | null;
  moldTypeId: number | null;
}): Record<string, unknown> {
  const title = input.title.trim() || 'Nouveau projet';
  if (input.format === 'free') {
    return {
      title,
      servings: input.servings,
      measure_type: 'units',
      yield_qty: String(input.servings),
      yield_unit: 'pers',
      yield_desc: null,
      mold_type_id: null,
      mold_dims: null,
    };
  }
  const keys = PROJECT_FORMATS[input.format].dims.map((d) => d.key);
  const dims = Object.fromEntries(Object.entries(input.dims).filter(([k, v]) => keys.includes(k) && v > 0));
  const nb = input.count && input.count > 0 ? Math.round(input.count) : 1;
  return {
    title,
    servings: input.servings,
    measure_type: 'mold',
    yield_qty: String(nb),
    yield_unit: null,
    yield_desc: formatYieldDesc(input.format, dims, nb),
    mold_type_id: input.moldTypeId,
    mold_dims: Object.keys(dims).length ? dims : null,
  };
}

// Empreinte du format ENREGISTRÉ d'un projet : tout ce qui change ce que
// « pour ce format » veut dire pour les quantités (type, moule, dimensions,
// nombre de pièces, parts). Posée sur chaque préparation à l'« Appliquer » de
// son ajustement (`recipe_project_components.scale_format_key`) et comparée au
// format courant : une différence = les quantités ont été calculées pour un
// AUTRE format. Pure et stable (clés triées, nombres normalisés).
export function projectFormatKey(p: {
  measure_type?: string | null;
  mold_type_id?: number | null;
  mold_dims?: unknown;
  yield_qty?: string | null;
  servings?: number | null;
}): string {
  const dims =
    p.mold_dims && typeof p.mold_dims === 'object' && !Array.isArray(p.mold_dims)
      ? Object.entries(p.mold_dims as Record<string, unknown>)
          .map(([k, v]) => [k, Number(v)] as [string, number])
          .filter(([, v]) => isFinite(v) && v > 0)
          .sort(([a], [b]) => a.localeCompare(b))
      : [];
  return JSON.stringify([
    p.measure_type ?? '',
    p.mold_type_id ?? '',
    dims,
    String(p.yield_qty ?? '').trim(),
    p.servings ?? '',
  ]);
}

// Une préparation dont les quantités ont été calculées pour un autre format
// que le format courant. Prudent : sans empreinte (ajustement antérieur à la
// colonne, ou colonne absente), on ne dit rien — mieux vaut se taire qu'alerter
// à tort ; et une préparation non résolue ou sans contenu n'a pas de quantités.
export function quantitiesStale(
  c: { resolved: boolean; stepCount: number; scaleFormatKey?: string | null },
  currentKey: string,
): boolean {
  return c.resolved && c.stepCount > 0 && !!c.scaleFormatKey && c.scaleFormatKey !== currentKey;
}

// Description lisible du format, écrite dans `recipes.yield_desc` — la même
// que celle composée par l'éditeur classique (`composeMoldDesc`), pour qu'une
// recette de projet et une recette saisie à la main affichent leur rendement
// de la même façon.
export function formatYieldDesc(
  format: ProjectFormat,
  dims: Record<string, number>,
  count: number | null,
): string | null {
  const keys = PROJECT_FORMATS[format].dims.map((d) => d.key);
  const parts = keys.filter((k) => dims[k] != null).map((k) => (k === 'diametre' ? 'Ø ' : '') + dims[k] + ' cm');
  const txt = parts.length ? parts.join(' × ') : null;
  if (!txt) return null;
  return count && count > 1 ? `${count} × ${txt}` : txt;
}

// ── Composants (étapes 3 et 4) ────────────────────────────────────────────

// Rôles proposés à la saisie et attendus de l'IA. Liste courte et ordonnée du
// bas vers le haut d'un assemblage : elle sert autant à guider la proposition
// qu'à filtrer les recettes suggérées pour un composant (spec §5,
// « Pertinence »). Le champ reste du texte libre en base — un rôle inattendu
// s'affiche tel quel plutôt que d'être perdu.
export const COMPONENT_ROLES = [
  'Fond',
  'Biscuit',
  'Crème',
  'Insert',
  'Mousse',
  'Glaçage',
  'Garniture',
  'Décor',
] as const;

// Rôle d'une étape d'assemblage ou de montage, ajoutée par « Ajouter une
// étape d'assemblage » (JEP-403) : une préparation sans recette ni ingrédient.
// Hors de `COMPONENT_ROLES` pour ne pas être proposée par l'IA. Un projet qui
// en porte une n'a plus besoin de la section d'assemblage automatique écrite à
// la validation (`writeAssemblyStep`).
export const ROLE_ASSEMBLAGE = 'Assemblage';

// À quoi sert le rôle : affiché en infobulle à côté de la liste (JEP-403).
// Longueur maximale d'une note « points à vérifier » (JEP-403). Portée de 500 à
// 2 000 le 19/12/2026 : les ajustements du chef IA remplissaient la note dès le
// deuxième. La colonne est un `text` sans contrainte : seul le code borne.
export const NOTE_VERIF_MAX = 2000;

export const ROLE_AIDE =
  'Facultatif. Le rôle aide l’IA à proposer une recette de base et à ajuster les quantités (un insert, une garniture ne se dosent pas comme un fond). Il n’a pas d’autre effet.';

// Modes d'ajustement proposés à l'étape 3 (JEP-254, point 4) — les valeurs
// de `ingredient_groups.scaling_mode`, avec les libellés de l'éditeur
// classique (CreerForm) pour qu'un même choix se lise pareil partout.
// La valeur vide laisse le mode de la recette d'origine.
export const COMPONENT_SCALING_MODES: { value: string; label: string; title?: string }[] = [
  { value: '', label: 'Selon la recette d’origine', title: 'Information récupérée de la recette d’origine' },
  { value: 'simple', label: 'Volume (appareil, crème, mousse…)' },
  { value: 'foncage', label: 'Recouvre une surface (pâte, glaçage…)' },
  { value: 'aucun', label: 'Pas d’ajustement' },
];

// Plafond du nombre de composants. Ce n'est pas un arbitrage produit (la
// spec laisse la question ouverte) mais un garde-fou : il borne ce qu'une
// réponse d'IA peut produire et ce qu'une boucle d'ajout peut écrire. Douze
// préparations dépassent déjà largement l'entremets le plus construit.
export const MAX_COMPONENTS = 12;

export const COMPONENT_SOURCE_KINDS = ['own', 'favorite', 'followed', 'community', 'ai_generated', 'manual'] as const;
export type ComponentSourceKind = (typeof COMPONENT_SOURCE_KINDS)[number];

export const COMPONENT_SOURCE_LABELS: Record<ComponentSourceKind, string> = {
  own: 'Mon carnet',
  favorite: 'Mes favoris',
  followed: 'Mes abonnements',
  community: 'Communauté',
  ai_generated: 'Proposée par l’IA',
  manual: 'Saisie à la main',
};

// Portées du sélecteur de recettes, partagées par « Remplacer un ingrédient
// par une recette » et la résolution d'une préparation du mode projet. Même
// cases, même libellés, mêmes valeurs côté `/api/recipes/picker`.
//   mine     — mes recettes qui ne sont pas des brouillons
//   draft    — mes brouillons (un projet en cours n'en fait jamais partie)
//   fav      — mes favoris
//   followed — recettes publiées des pâtissiers que je suis (« abonnements »)
//   all      — toutes les recettes publiées
export const PICKER_SCOPES = ['mine', 'draft', 'fav', 'followed', 'all'] as const;
export type PickerScope = (typeof PICKER_SCOPES)[number];
export const PICKER_SCOPE_LABELS: Record<PickerScope, string> = {
  mine: 'Mes recettes',
  draft: 'Mes brouillons',
  fav: 'Mes favoris',
  followed: 'Mes abonnements',
  all: 'Toutes les recettes',
};
// Crédit d'auteur enregistré sur un composant selon la portée qui a trouvé la
// recette — mes recettes ET mes brouillons sont « Mon carnet ».
export const PICKER_SCOPE_KIND: Record<PickerScope, ComponentSourceKind> = {
  mine: 'own',
  draft: 'own',
  fav: 'favorite',
  followed: 'followed',
  all: 'community',
};

// Position d'un composant : `numeric` en base, pour intercaler sans
// renuméroter (même raison que `batch_steps.order_index`). L'ajout se fait
// donc toujours après le dernier, sans toucher aux autres.
export function nextComponentPosition(positions: number[]): number {
  return positions.length ? Math.max(...positions) + 1 : 1;
}

// ── Contenu d'un composant ────────────────────────────────────────────────
//
// Forme intermédiaire, produite par les TROIS chemins de résolution d'un
// composant — copie d'une recette existante, génération IA, saisie à la
// main — et consommée par un seul écrivain (`lib/projects-write.ts`). Sans
// ce pivot, chaque source réinventerait son insertion dans `recipe_steps` /
// `ingredient_groups` / `ingredients`, avec trois occasions de désynchroniser
// l'appariement étape ↔ groupe.
export type ComponentIngredientDraft = {
  name: string;
  quantity: string | null;
  unit: string | null;
  comment: string | null;
  allergen: string | null;
  ref_id: number | null;
  // Quantité d'origine (`ingredients.base_quantity`) quand la ligne est relue
  // depuis la base : la réécriture d'un composant la conserve, sans quoi
  // modifier une préparation déjà ajustée ferait de la quantité ajustée la
  // nouvelle référence (un second ajustement multiplierait deux fois).
  // `undefined` = ligne neuve (copie, IA, saisie) : base = quantité saisie.
  // `null` = ligne modifiée à la main : elle sort du recalcul global.
  base_quantity?: number | null;
};

// Photo d'une étape, telle que la porte le brouillon. `url` est l'URL du
// stockage, ou une data-URL fraîche tant que l'écran ne l'a pas déposée
// (le dépôt se fait côté navigateur, avant l'écriture — cf. ComponentResolver).
export type ComponentStepPhoto = { url: string; original_url: string | null; ai_retouched: boolean };

// Ustensile d'une préparation, recopié de la recette source à la copie
// (`recipe_project_components.utensils`). La source ne dit pas quelle étape
// utilise quel ustensile : ils sont donc portés par la préparation, jamais
// par une étape.
export type ComponentUtensil = { name: string; ref_id: number | null; comment: string | null };

// Clé de rapprochement de deux ustensiles : le référentiel quand il est
// connu, sinon le nom normalisé (même règle que les ingrédients : casse,
// accents, pluriel).
function utensilKeys(u: { name: string; ref_id: number | null }): string[] {
  const nom = `nom:${ingredientKey(u.name)}`;
  return u.ref_id != null ? [`ref:${u.ref_id}`, nom] : [nom];
}

// Ustensiles à AJOUTER à la liste globale de la recette : ceux de `incoming`
// absents de `existing` (même référentiel ou même nom normalisé), sans
// doublon entre eux. Rien n'est jamais retiré — les ajouts faits à la main
// restent intacts.
export function utensilsToAdd<T extends { name: string; ref_id: number | null }>(
  existing: { name: string; ref_id: number | null }[],
  incoming: T[],
): T[] {
  const vus = new Set<string>(existing.flatMap(utensilKeys));
  const out: T[] = [];
  for (const u of incoming) {
    if (!u.name?.trim()) continue;
    const cles = utensilKeys(u);
    if (cles.some((k) => vus.has(k))) continue;
    cles.forEach((k) => vus.add(k));
    out.push(u);
  }
  return out;
}

// Ustensiles propres à UNE étape (`recipe_steps.utensils`, jsonb). Relus de
// façon défensive : la colonne est ajoutée à la main et son contenu n'est
// jamais garanti. Nom nettoyé, lignes vides et doublons (même clé de
// rapprochement que la liste globale) écartés, ordre conservé.
export function nettoyerUstensilsEtape(raw: unknown): ComponentUtensil[] {
  if (!Array.isArray(raw)) return [];
  const vus = new Set<string>();
  const out: ComponentUtensil[] = [];
  for (const it of raw) {
    if (!it || typeof it !== 'object') continue;
    const o = it as { name?: unknown; ref_id?: unknown; comment?: unknown };
    const name = typeof o.name === 'string' ? o.name.trim() : '';
    if (!name) continue;
    const ref_id = typeof o.ref_id === 'number' ? o.ref_id : null;
    const cles = utensilKeys({ name, ref_id });
    if (cles.some((k) => vus.has(k))) continue;
    cles.forEach((k) => vus.add(k));
    const comment = typeof o.comment === 'string' && o.comment.trim() ? o.comment.trim() : null;
    out.push({ name, ref_id, comment });
  }
  return out;
}

export type ComponentStepDraft = {
  title: string | null;
  // Mode d'échelle du groupe d'ingrédients de l'étape (`aucun`, `foncage`…).
  // Repris de la recette source et jamais deviné : c'est lui qui décide
  // qu'une pâte à foncer suive la surface et un appareil le volume
  // (`scalingCoef`). Le perdre à la copie ferait recalculer de travers tout
  // ce qui n'est pas proportionnel au volume.
  scaling_mode: string | null;
  description: string | null;
  sous_etapes: string[] | null;
  prep_time: number | null;
  cook_time: number | null;
  wait_time: number | null;
  cook_temp: number | null;
  tips: string | null;
  day_offset: number | null;
  // JEP-19 : l'étape peut être faite en amont. Absent des propositions de l'IA.
  can_prepare_ahead?: boolean;
  // Précisions sur la préparation à l'avance (conservation…).
  advance_note?: string | null;
  // Ustensiles nécessaires à cette étape. À l'enregistrement, ceux qui
  // manquent sont ajoutés à la liste globale de la recette (jamais retirés).
  // Absent des propositions de l'IA et des copies.
  utensils?: ComponentUtensil[];
  ingredients: ComponentIngredientDraft[];
  // Photos de l'étape. Absentes des copies et des propositions de l'IA ;
  // relues par `readComponentDraft` pour qu'une modification du composant
  // ne les efface pas (ses étapes sont supprimées puis réécrites).
  photos?: ComponentStepPhoto[];
  // Note « points à vérifier » de l'étape (JEP-403, mode projet seulement) :
  // relue et réécrite pour survivre à la réécriture des étapes d'une
  // préparation. Colonne posée à la main : lue et écrite à part, échec ignoré.
  points_a_verifier?: string | null;
  // Étape du projet relue par `readComponentDraft` : sert à rattacher les
  // retours des fournées d'essai dans la fenêtre d'édition (JEP-381).
  // Jamais écrit (les étapes sont supprimées puis réinsérées).
  etape_id?: number | null;
};

// Recette source telle que la lit le sélecteur, réduite à ce que la copie
// exige. Volontairement structurellement compatible avec `RecipeSource`
// (lib/recipe-plan.ts) : c'est la même lecture, pour une écriture différente.
export type CopyableRecipe = {
  ingredient_groups: {
    order_index: number | null;
    scaling_mode?: string | null;
    ingredients: (ComponentIngredientDraft & { order_index?: number | null })[];
  }[];
  recipe_steps: {
    title: string | null;
    description: string | null;
    sous_etapes: unknown;
    prep_time: number | null;
    cook_time: number | null;
    wait_time: number | null;
    cook_temp: number | null;
    tips: string | null;
    day_offset: number | null;
    can_prepare_ahead?: boolean | null;
    advance_note?: string | null;
    order_index: number | null;
  }[];
};

// Copie figée d'une recette dans un composant (spec §3.2). Reproduit
// l'appariement étape ↔ groupe d'ingrédients du modèle (par `order_index`,
// cf. `materializeBatch`) : sans ça, les ingrédients d'une étape se
// retrouveraient rattachés à une autre.
//
// Aucun coefficient n'est appliqué ici : les quantités sont reprises telles
// quelles, la mise à l'échelle est l'objet d'un lot séparé.
export function planComponentCopy(recipe: CopyableRecipe): ComponentStepDraft[] {
  const groupsByOrder = new Map<number, { scaling_mode?: string | null; ingredients: ComponentIngredientDraft[] }>();
  (recipe.ingredient_groups || []).forEach((g) =>
    groupsByOrder.set(g.order_index ?? 0, g as { scaling_mode?: string | null; ingredients: ComponentIngredientDraft[] }),
  );

  return [...(recipe.recipe_steps || [])]
    .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
    .map((s, i) => {
      const group = groupsByOrder.get(s.order_index ?? i);
      const sous = Array.isArray(s.sous_etapes) ? (s.sous_etapes as unknown[]).map((x) => String(x)).filter(Boolean) : null;
      return {
        title: s.title,
        scaling_mode: group?.scaling_mode ?? null,
        description: s.description,
        sous_etapes: sous && sous.length ? sous : null,
        prep_time: s.prep_time,
        cook_time: s.cook_time,
        wait_time: s.wait_time,
        cook_temp: s.cook_temp,
        tips: s.tips,
        day_offset: s.day_offset,
        can_prepare_ahead: s.can_prepare_ahead === true,
        advance_note: s.can_prepare_ahead === true ? s.advance_note ?? null : null,
        ingredients: [...(group?.ingredients || [])].map((it) => ({
          name: it.name,
          quantity: it.quantity ?? null,
          unit: it.unit ?? null,
          comment: it.comment ?? null,
          allergen: it.allergen ?? null,
          ref_id: it.ref_id ?? null,
        })),
      };
    });
}

// ── Quantités (étape 5) ───────────────────────────────────────────────────
//
// La mise à l'échelle n'est PAS redéveloppée ici (spec §6.1) : le calcul est
// exactement celui d'une fournée — rapport des volumes ou des surfaces entre
// le moule de la recette source et le format visé (`moldMetrics`), puis
// application par groupe d'ingrédients selon son `scaling_mode`
// (`scalingCoef`). Une pâte à foncer suit la surface, un appareil suit le
// volume ; c'est déjà vrai pour toute fournée, ça doit l'être ici.

// Format d'une recette, réduit à ce dont le calcul a besoin. Vaut pour la
// source (la recette copiée) comme pour la cible (le projet).
export type ScalableFormat = {
  measure_type: string | null;
  forme: string | null;
  dims: Record<string, number>;
  // Nombre de moules ou d'empreintes (`recipes.yield_qty` en mode moule).
  count: number;
  yieldQty: number | null;
  yieldUnit: string | null;
};

export type ScaleProposal = {
  factor: number;
  moldCoefs: { surface: number; volume: number } | null;
  // Justification en une phrase (spec §6.4). Une proposition qu'on ne peut
  // pas expliquer n'est pas corrigeable intelligemment.
  reason: string;
};

const round3 = (x: number) => Math.round(x * 1000) / 1000;
const fr1 = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',');

function dimsTexte(forme: string | null, dims: Record<string, number>): string {
  const keys = forme === 'cylindre' ? ['diametre', 'hauteur'] : ['longueur', 'largeur', 'hauteur'];
  const parts = keys.filter((k) => dims[k] != null).map((k) => (k === 'diametre' ? 'Ø ' : '') + dims[k] + ' cm');
  return parts.join(' × ');
}

// Une quantité exprimée en poids ou en volume ne se compare pas à un nombre de
// parts ou de pièces : « 630 g » contre « 8 parts » donnait ×0,01, un
// coefficient absurde écrit ensuite dans les quantités. Seules les unités
// CONNUES de masse / volume sont refusées ; une unité vide ou inattendue garde
// l'ancien comportement (rapport direct), faute de pouvoir trancher.
const UNITES_MASSE_VOLUME = new Set(['mg', 'g', 'gr', 'gramme', 'kg', 'kilo', 'kilogramme', 'ml', 'cl', 'dl', 'l', 'litre']);

export function uniteMasseVolume(unit: string | null | undefined): boolean {
  const u = (unit ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.\s]/g, '')
    .replace(/s$/, '');
  return UNITES_MASSE_VOLUME.has(u);
}

// Motif pour lequel la recette d'origine et le format visé ne se comparent pas,
// ou `null`. Affiché tel quel à l'utilisateur, qui est renvoyé vers
// l'ajustement par IA ou la saisie du coefficient.
export function scaleIncompatibility(source: ScalableFormat, target: ScalableFormat): string | null {
  if (source.measure_type === 'mold' && target.measure_type === 'mold') return null;
  if (uniteMasseVolume(source.yieldUnit) && !uniteMasseVolume(target.yieldUnit)) {
    const qte = source.yieldQty ? `${fr1(source.yieldQty)} ${source.yieldUnit ?? ''}`.trim() : (source.yieldUnit ?? '');
    return `La recette d’origine est donnée en poids ou en volume (${qte}) : elle ne se convertit pas en parts ou en moule. Utilisez « Ajuster avec l’IA » ou saisissez le coefficient.`;
  }
  return null;
}

// Coefficient proposé pour un composant, ou `null` quand la géométrie ne
// permet pas de trancher (recette source sans moule renseigné, composant
// proposé par l'IA ou saisi à la main). Dans ce cas l'écran bascule sur
// l'ajustement par IA en texte libre — /api/scale-recipe, déjà en place — ou
// sur la saisie directe du coefficient.
//
// `metrics` est injecté (et non importé) pour garder ce module pur et sans
// dépendance vers lib/recipe-view : l'appelant passe `moldMetrics`.
export function componentScaleProposal(
  source: ScalableFormat,
  target: ScalableFormat,
  metrics: (forme: string | null, dims: Record<string, number>) => { volume: number | null; surface: number | null },
): ScaleProposal | null {
  if (scaleIncompatibility(source, target)) return null;
  // Deux recettes exprimées en moule : rapport des volumes et des surfaces,
  // multiplié par le rapport des nombres de pièces. C'est le calcul de
  // `BatchWidget`, à l'identique.
  if (source.measure_type === 'mold' && target.measure_type === 'mold') {
    const src = metrics(source.forme, source.dims);
    const tgt = metrics(target.forme, target.dims);
    const nRatio = (target.count || 1) / (source.count || 1);
    const coefVol = src.volume && tgt.volume ? (nRatio * tgt.volume) / src.volume : null;
    const coefSurf = src.surface && tgt.surface ? (nRatio * tgt.surface) / src.surface : null;
    if (!coefVol && !coefSurf && nRatio === 1) return null;
    const moldCoefs = {
      surface: round3(coefSurf ?? nRatio),
      volume: round3(coefVol ?? nRatio),
    };
    const srcTxt = dimsTexte(source.forme, source.dims) || 'moule d’origine';
    const tgtTxt = dimsTexte(target.forme, target.dims) || 'format visé';
    const nTxt = nRatio !== 1 ? `, ${fr1(target.count || 1)} pièce(s) contre ${fr1(source.count || 1)}` : '';
    return {
      factor: moldCoefs.volume,
      moldCoefs,
      reason: `${srcTxt} → ${tgtTxt}${nTxt} : volume ×${fr1(moldCoefs.volume)}, surface ×${fr1(moldCoefs.surface)}.`,
    };
  }

  // Recette source exprimée en nombre de pièces ou de personnes, projet dont
  // on connaît le nombre de parts : rapport direct.
  if (source.measure_type === 'units' && source.yieldQty && source.yieldQty > 0 && target.yieldQty && target.yieldQty > 0) {
    const factor = round3(target.yieldQty / source.yieldQty);
    if (!factor || !isFinite(factor)) return null;
    const u = source.yieldUnit || '';
    return {
      factor,
      moldCoefs: null,
      reason: `Recette pour ${fr1(source.yieldQty)} ${u}, projet pour ${fr1(target.yieldQty)} : ×${fr1(factor)}.`.replace('  ', ' '),
    };
  }

  return null;
}

// Quantité mise à l'échelle d'une ligne, à partir de sa valeur de base. Rendue
// en texte (la colonne `ingredients.quantity` est du texte, comme partout
// ailleurs dans l'application), virgule décimale française.
//
// `base` à `null` = ligne non recalculable : quantité non chiffrée
// (« 1 pincée »), ou ligne modifiée à la main — qu'un changement de
// coefficient ne doit plus jamais toucher (même doctrine que les lignes
// `added` d'une fournée, que `rescaleBatchIngredients` laisse intactes).
//
// Base (quantité à coefficient 1) d'une ligne d'ingrédient d'une préparation :
// celle qui est enregistrée, sinon la quantité actuellement affichée. `null` =
// ligne non chiffrée (« 1 pincée »), jamais recalculée. Pur et testé : c'est ce
// qui décide si « Appliquer » touche une ligne.
//
// On ne divise PAS par le coefficient en vigueur : l'en-tête peut déjà afficher
// ×0,1 (enregistré par un « Appliquer » antérieur qui ignorait la ligne) alors
// que la quantité est restée celle de l'auteur — diviser reconstituait alors
// une base fausse (3000 g) et le nouvel ajustement ne changeait plus rien.
// Ce que le membre voit devient la référence, comme pour une ligne retouchée.
export function baseDeLigne(l: { quantity?: string | null; baseQuantity: number | null }): number | null {
  if (l.baseQuantity != null && isFinite(l.baseQuantity)) return l.baseQuantity;
  // Lecture stricte : « 1 pincée » n'est pas le nombre 1.
  const texte = String(l.quantity ?? '').trim().replace(',', '.');
  const actuelle = texte === '' ? NaN : Number(texte);
  return isFinite(actuelle) ? actuelle : null;
}

// Lignes « retouchées à la main » d'une préparation (JEP-403) : celles qu'un
// nouveau coefficient ne doit pas écraser sans demander. Deux sources :
// - le drapeau `quantity_manual` (la base est conservée : l'origine reste
//   affichable) ;
// - l'ancien marquage, sans drapeau : base effacée alors que la préparation a
//   été ajustée et que `manually_adjusted` est posé (sans la dernière condition,
//   une préparation jamais ajustée marquerait toutes ses lignes). Ces lignes-là
//   ont perdu leur origine.
// Une ligne non chiffrée (« 1 pincée ») n'est jamais « manuelle ».
export function lignesManuelles<L extends { quantity?: string | null; baseQuantity: number | null; quantityManual?: boolean }>(
  c: { manuallyAdjusted: boolean; lines: L[] },
): L[] {
  const chiffree = (l: L) => {
    const t = String(l.quantity ?? '').trim().replace(',', '.');
    return t !== '' && isFinite(Number(t));
  };
  const preparationAjustee = c.lines.some((x) => x.baseQuantity != null);
  return c.lines.filter(
    (l) =>
      chiffree(l) &&
      (l.quantityManual === true || (c.manuallyAdjusted && preparationAjustee && l.baseQuantity == null)),
  );
}

// Coefficient effectif d'une ligne quand on applique le coefficient d'UNE
// préparation du mode projet. Même calcul que `scalingCoef`
// (`lib/recipe-plan.ts`), sauf pour « aucun » : ici, le coefficient est un
// choix explicite du pâtissier pour adapter la recette de base à SON dessert,
// il s'applique donc à toutes les lignes. « Aucun » garde son sens pour les
// fournées futures de la recette validée (changement de moule), où
// `scalingCoef` laisse l'étape fixe. Avec une proposition d'après le format
// (`moldCoefs`), « aucun » prend le coefficient proposé tel quel.
export function coefPreparation(
  mode: string | null | undefined,
  factor: number,
  moldCoefs?: { surface: number; volume: number } | null,
): number {
  if (moldCoefs && mode !== 'aucun') {
    return mode === 'foncage' ? (moldCoefs.surface ?? moldCoefs.volume) : (moldCoefs.volume ?? moldCoefs.surface);
  }
  return factor;
}

// JEP-389 : au-delà du seuil de son unité (`units.round_from`), la quantité
// calculée s'arrondit à l'unité. À coefficient 1 rien n'est calculé : la valeur
// de l'auteur reste telle quelle.
export function scaledQuantityText(base: number | null, coef: number, unit?: string | null, seuils?: SeuilsArrondi | null): string | null {
  if (base == null) return null;
  const q = coef === 1 ? Math.round(base * 100) / 100 : arrondirQuantite(base * coef, unit, seuils);
  return String(q).replace('.', ',');
}

// ── Validation (spec §8) ──────────────────────────────────────────────────

// Raisons qui empêchent de valider un projet — vide si la validation est
// possible. Toujours calculé côté client ET reposé côté serveur au moment de
// l'insertion : un projet reste modifiable depuis plusieurs onglets, la
// vérification affichée peut être périmée de quelques secondes.
export function projectValidationBlockers(project: {
  measure_type: string | null;
  components: { name: string; resolved: boolean }[];
}): string[] {
  const blockers: string[] = [];
  if (!project.measure_type) blockers.push('Le format du projet n’est pas renseigné.');
  if (!project.components.length) blockers.push('Le projet n’a aucun composant.');
  const nonResolus = project.components.filter((c) => !c.resolved);
  if (nonResolus.length) {
    blockers.push(
      `${nonResolus.length} composant${nonResolus.length > 1 ? 's ne sont' : ' n’est'} pas résolu${
        nonResolus.length > 1 ? 's' : ''
      } : ${nonResolus.map((c) => c.name).join(', ')}.`,
    );
  }
  return blockers;
}

// ── Format visé : validation de la saisie ─────────────────────────────────
//
// Contrôle et mise en forme partagés par l'étape 2 du parcours actuel et par
// le bloc « Format » de la v2 : les deux écrans doivent refuser et écrire
// exactement la même chose, sans quoi un projet ouvert dans l'un se lirait
// de travers dans l'autre. Rend soit un message à afficher, soit les colonnes
// de `recipes` à écrire (`projectFormatPayload`).
export function buildProjectFormatUpdate(input: {
  format: ProjectFormat;
  title: string;
  servings: string;
  count: string;
  dims: Record<string, string>;
  moldTypeId: string;
}): { error: string } | { payload: Record<string, unknown> } {
  const nb = parseInt(input.count, 10);
  const countLabel = PROJECT_FORMATS[input.format].countLabel;
  if (countLabel && !(nb > 0)) return { error: `Indiquez le nombre à réaliser (${countLabel.toLowerCase()}).` };
  const parsedDims: Record<string, number> = {};
  for (const d of PROJECT_FORMATS[input.format].dims) {
    const v = parseFloat((input.dims[d.key] ?? '').replace(',', '.'));
    if (!isNaN(v) && v > 0) parsedDims[d.key] = v;
  }
  // Nombre de parts facultatif pour un format en moule (JEP-403) : vide, il
  // est estimé d'après le moule (`estimerParts`). Seul le format libre, qui
  // n'a rien d'autre pour se décrire, l'exige.
  const saisies = parseInt(input.servings, 10);
  const parts = saisies > 0 ? saisies : estimerParts(input.format, parsedDims, nb > 0 ? nb : 1);
  if (!(parts && parts > 0)) {
    return {
      error:
        input.format === 'free'
          ? 'Indiquez le nombre de parts visé.'
          : 'Indiquez le nombre de parts, ou les dimensions du moule pour qu’il soit estimé.',
    };
  }
  return {
    payload: projectFormatPayload({
      format: input.format,
      title: input.title,
      servings: parts,
      dims: parsedDims,
      count: nb > 0 ? nb : 1,
      moldTypeId: input.format !== 'free' && input.moldTypeId ? Number(input.moldTypeId) : null,
    }),
  };
}

// Nombre de parts estimé d'après le moule (JEP-403), quand le membre ne l'a
// pas saisi. Repères du métier : une part d'entremets ou de tarte occupe
// environ 40 cm² (Ø 20 cm → 8 parts, Ø 24 cm → 11), une tranche de bûche
// environ 3 cm de long ; une empreinte individuelle est une part. Multiplié par
// le nombre d'exemplaires. `null` sans dimension utile (ou format libre) :
// l'estimation ne s'invente pas.
export const SURFACE_PART_CM2 = 40;
export const TRANCHE_BUCHE_CM = 3;
export function estimerParts(format: ProjectFormat, dims: Record<string, number>, count: number): number | null {
  const n = count > 0 ? count : 1;
  let parUnite: number | null = null;
  if (format === 'round' && dims.diametre > 0) parUnite = (Math.PI * (dims.diametre / 2) ** 2) / SURFACE_PART_CM2;
  else if (format === 'rectangular' && dims.longueur > 0 && dims.largeur > 0)
    parUnite = (dims.longueur * dims.largeur) / SURFACE_PART_CM2;
  else if (format === 'log' && dims.longueur > 0) parUnite = dims.longueur / TRANCHE_BUCHE_CM;
  else if (format === 'individual') parUnite = 1;
  if (parUnite == null) return null;
  return Math.max(1, Math.round(parUnite * n));
}

// ── Mode projet v2 : blocs de la page verticale ───────────────────────────
//
// La page projet (`/projets/[id]`) présente le projet comme la recette qu'il deviendra : une seule colonne,
// où les blocs propres au projet (« Atelier projet ») s'intercalent entre
// ceux de la recette. Un bloc pas encore atteint reste VISIBLE mais grisé,
// avec ce qui le débloque — on voit d'emblée toute la recette à venir.
//
// L'état se déduit de ce que porte la base, jamais de `wizard_step` : cette
// colonne reste la propriété du parcours actuel, que la v2 n'écrit pas (un
// projet ouvert dans la v2 ne doit pas changer d'étape dans l'autre vue).
export const PROJECT_V2_BLOCKS = [
  'intention',
  'format',
  'structure',
  'identite',
  'etapes',
  'ingredients',
  'organisation',
  'conseils',
  'degustation',
  'validation',
] as const;
export type ProjectV2Block = (typeof PROJECT_V2_BLOCKS)[number];

// Blocs « Atelier projet » : fond plus clair, et ils disparaissent une fois
// le projet validé — il ne reste alors que la recette.
export const PROJECT_V2_ATELIER: ReadonlySet<ProjectV2Block> = new Set(['intention', 'structure', 'validation']);

export type ProjectV2BlockState = { unlocked: boolean; lockedReason: string | null };

export function projectV2BlockStates(project: {
  measure_type: string | null;
  servings: number | null;
  // Intention saisie : suffit, avec le format, à ouvrir la structure (qui
  // remonte juste sous l'intention, avant que le format soit posé).
  intent?: string | null;
  components: { resolved: boolean }[];
}): Record<ProjectV2Block, ProjectV2BlockState> {
  const formatPose = !!project.measure_type && (project.servings ?? 0) > 0;
  const unResolu = project.components.some((c) => c.resolved);
  const tousResolus = project.components.length > 0 && project.components.every((c) => c.resolved);
  const etat = (unlocked: boolean, reason: string): ProjectV2BlockState => ({
    unlocked,
    lockedReason: unlocked ? null : reason,
  });
  const apresRecette = 'Disponible dès qu’une préparation a sa recette.';
  return {
    intention: etat(true, ''),
    identite: etat(true, ''),
    format: etat(true, ''),
    structure: etat(formatPose || !!project.intent?.trim(), 'Disponible dès qu’une intention ou un format est renseigné.'),
    etapes: etat(unResolu, apresRecette),
    ingredients: etat(unResolu, apresRecette),
    organisation: etat(unResolu, apresRecette),
    conseils: etat(unResolu, apresRecette),
    degustation: etat(unResolu, apresRecette),
    validation: etat(tousResolus, 'Disponible quand toutes les préparations ont leur recette.'),
  };
}

// Découpe le rendement d'une recette d'origine en lignes lisibles : une phrase
// par ligne (point suivi d'une majuscule), et la « perte de réalisation » à
// part, même quand la source l'a collée à la phrase précédente. Texte inchangé.
export function lignesRendement(texte: string): string[] {
  return texte
    .split(/(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-ÞŒ])|\s+(?=Perte de réalisation)/)
    .map((l) => l.trim())
    .filter(Boolean);
}

// ── Reste à faire (v2) ────────────────────────────────────────────────────

// Empreinte courte et stable d'un contenu (djb2, en base 36). Ce n'est pas de
// la sécurité : juste de quoi reconnaître « ce que j'ai vérifié n'a pas bougé ».
export function empreinteContenu(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

type EtapeContenu = {
  title: string | null;
  description: string | null;
  sous_etapes: string[] | null;
  prep_time: number | null;
  cook_time: number | null;
  wait_time: number | null;
  cook_temp: number | null;
  tips: string | null;
  day_offset: number | null;
};

// Empreinte du contenu des étapes d'UNE préparation (texte, temps, jour,
// astuces). « Étapes relues » est valable tant qu'elle ne change pas : toute
// écriture sur les étapes la fait bouger, sans qu'aucun chemin d'écriture ait
// à penser à décocher quoi que ce soit.
export function empreinteEtapes(steps: EtapeContenu[]): string {
  return empreinteContenu(
    JSON.stringify(
      steps.map((s) => [
        s.title ?? '',
        s.description ?? '',
        s.sous_etapes ?? [],
        s.prep_time ?? null,
        s.cook_time ?? null,
        s.wait_time ?? null,
        s.cook_temp ?? null,
        s.tips ?? '',
        s.day_offset ?? null,
      ]),
    ),
  );
}

// Empreinte des quantités d'UNE préparation : lignes (nom, quantité, unité,
// commentaire) et coefficient appliqué.
export function empreinteQuantites(
  lines: { name: string; quantity: string | null; unit: string | null; comment: string | null }[],
  scaleFactor: number | null,
): string {
  return empreinteContenu(
    JSON.stringify([scaleFactor ?? null, lines.map((l) => [l.name, l.quantity ?? '', l.unit ?? '', l.comment ?? ''])]),
  );
}

export type TodoEtat = 'fait' | 'afaire' | 'arefaire';
export type TodoItem = {
  id: string;
  groupe: string;
  libelle: string;
  etat: TodoEtat;
  // Bloc vers lequel mène le clic (`bloc-<clé>`).
  ancre: string;
  // Point à cocher à la main : la préparation et la vérification concernées.
  verif?: { componentId: number; type: 'etapes' | 'quantites'; cle: string };
  // Case non cochable pour l'instant (quantités calculées pour un autre
  // format : il faut d'abord les recalculer).
  bloque?: boolean;
};

// Ce qui reste à faire sur un projet. Deux sortes de points : ceux que la base
// permet de constater seule (intention, format, recettes choisies,
// quantités à jour) et ceux que seul le membre peut confirmer (« étapes
// relues », « quantités vérifiées »), qui ne valent que tant que le contenu
// vérifié n'a pas changé depuis (empreinte). Sans colonne (`verifsDispo`
// faux), les points manuels ne sont pas proposés.
export function projectTodo(input: {
  intent: string | null;
  titleSet: boolean;
  measure_type: string | null;
  formatKey: string;
  verifsDispo: boolean;
  components: {
    id: number;
    name: string;
    resolved: boolean;
    stepCount: number;
    scaleFormatKey: string | null;
    checkedStepsKey: string | null;
    checkedQuantitiesKey: string | null;
    cleEtapes: string;
    cleQuantites: string;
    // Aucun ingrédient (étape d'assemblage, JEP-403) : pas de quantités à vérifier.
    sansIngredient?: boolean;
    // Étapes portant une note « points à vérifier » (JEP-403) : chacune est un
    // point à faire, jusqu'à ce que la note soit effacée.
    notes?: { stepId: number; titre: string }[];
    // Étapes portant des conseils du chef IA à toque pleine (19/12/2026) :
    // un point à faire par étape, jusqu'à ce que chacun soit marqué traité.
    conseils?: { stepId: number; titre: string; nombre: number }[];
  }[];
  // Conseils actifs posés sur une étape d'assemblage (hors préparation).
  conseilsAssemblage?: { stepId: number; titre: string; nombre: number }[];
  // Conseils actifs dont l'étape n'existe plus (bloc de la relecture).
  conseilsSansEtape?: number;
}): TodoItem[] {
  const out: TodoItem[] = [];
  out.push({
    id: 'intention',
    groupe: 'Le projet',
    libelle: 'Intention décrite',
    etat: input.intent?.trim() ? 'fait' : 'afaire',
    ancre: 'bloc-intention',
  });
  out.push({
    id: 'nom',
    groupe: 'Le projet',
    libelle: 'Dessert nommé',
    etat: input.titleSet ? 'fait' : 'afaire',
    ancre: 'bloc-identite',
  });
  out.push({
    id: 'format',
    groupe: 'Le projet',
    libelle: 'Format défini',
    etat: input.measure_type ? 'fait' : 'afaire',
    ancre: 'bloc-format',
  });
  out.push({
    id: 'preparations',
    groupe: 'Le projet',
    libelle: 'Préparations ajoutées',
    etat: input.components.length > 0 ? 'fait' : 'afaire',
    ancre: 'bloc-structure',
  });
  const libelleConseils = (n: number) => `${n > 1 ? `${n} conseils` : 'Conseil'} du chef IA`;
  if (input.conseilsSansEtape) {
    out.push({
      id: 'conseils-sans-etape',
      groupe: 'Le projet',
      libelle: `${libelleConseils(input.conseilsSansEtape)} dont l’étape a changé`,
      etat: 'afaire',
      ancre: 'revue-mof',
    });
  }
  for (const k of input.conseilsAssemblage ?? []) {
    out.push({
      id: `conseil-${k.stepId}`,
      groupe: 'Assemblage',
      libelle: `${libelleConseils(k.nombre)} — ${k.titre}`,
      etat: 'afaire',
      ancre: `etape-${k.stepId}`,
    });
  }
  for (const c of input.components) {
    for (const k of c.conseils ?? []) {
      out.push({
        id: `conseil-${k.stepId}`,
        groupe: c.name,
        libelle: `${libelleConseils(k.nombre)} — ${k.titre}`,
        etat: 'afaire',
        ancre: `etape-${k.stepId}`,
      });
    }
    for (const n of c.notes ?? []) {
      out.push({
        id: `note-${n.stepId}`,
        groupe: c.name,
        libelle: `Point à vérifier — ${n.titre}`,
        etat: 'afaire',
        ancre: `etape-${n.stepId}`,
      });
    }
    out.push({
      id: `recette-${c.id}`,
      groupe: c.name,
      libelle: 'Recette choisie',
      etat: c.resolved ? 'fait' : 'afaire',
      ancre: `prep-${c.id}-recette`,
    });
    if (!c.resolved || c.stepCount === 0) continue;
    const perimee = quantitiesStale(c, input.formatKey);
    if (input.verifsDispo && c.sansIngredient) {
      const etapes = c.checkedStepsKey == null ? 'afaire' : c.checkedStepsKey === c.cleEtapes ? 'fait' : 'arefaire';
      out.push({
        id: `etapes-${c.id}`,
        groupe: c.name,
        libelle: etapes === 'arefaire' ? 'Étapes à relire (modifiées depuis)' : 'Étapes relues',
        etat: etapes,
        ancre: `prep-${c.id}-etapes`,
        verif: { componentId: c.id, type: 'etapes', cle: c.cleEtapes },
      });
    } else if (input.verifsDispo) {
      const quantites =
        perimee || (c.checkedQuantitiesKey != null && c.checkedQuantitiesKey !== c.cleQuantites)
          ? 'arefaire'
          : c.checkedQuantitiesKey == null
            ? 'afaire'
            : 'fait';
      out.push({
        id: `quantites-${c.id}`,
        groupe: c.name,
        libelle: perimee
          ? 'Quantités à recalculer (format modifié)'
          : quantites === 'arefaire'
            ? 'Quantités à revérifier (modifiées depuis)'
            : 'Quantités vérifiées',
        etat: quantites,
        ancre: `prep-${c.id}-quantites`,
        verif: { componentId: c.id, type: 'quantites', cle: c.cleQuantites },
        bloque: perimee,
      });
      const etapes = c.checkedStepsKey == null ? 'afaire' : c.checkedStepsKey === c.cleEtapes ? 'fait' : 'arefaire';
      out.push({
        id: `etapes-${c.id}`,
        groupe: c.name,
        libelle: etapes === 'arefaire' ? 'Étapes à relire (modifiées depuis)' : 'Étapes relues',
        etat: etapes,
        ancre: `prep-${c.id}-etapes`,
        verif: { componentId: c.id, type: 'etapes', cle: c.cleEtapes },
      });
    } else if (perimee) {
      out.push({
        id: `quantites-${c.id}`,
        groupe: c.name,
        libelle: 'Quantités à recalculer (format modifié)',
        etat: 'arefaire',
        ancre: `prep-${c.id}-quantites`,
      });
    }
  }
  return out;
}

// Libellés des points du « Reste à faire » pas encore faits — ce qu'on rappelle
// avant de lancer une fournée d'essai. « Le projet » n'est pas répété devant les
// points généraux ; une préparation précède le sien (« Ganache — Étapes relues »).
export function pointsRestants(todo: TodoItem[]): string[] {
  return todo
    .filter((i) => i.etat !== 'fait')
    .map((i) => (i.groupe === 'Le projet' ? i.libelle : `${i.groupe} — ${i.libelle}`));
}
