// Logique d'ajustement d'une recette par IA (coefficient multiplicateur).
// Porté depuis api/scale-recipe.js — fonctions pures.
import { recalculerCouches, type CoucheIA } from '@/lib/ajustement-couches';

export const PROMPT = `Tu es un assistant de pâtisserie expert en calcul de quantités. On te donne le
rendement actuel d'une recette, ses ingrédients, et la demande d'adaptation d'un
utilisateur. Déduis le COEFFICIENT MULTIPLICATEUR unique à appliquer à TOUTES les
quantités pour satisfaire la demande.

Règles :
- Changement de nombre de portions/pièces : coefficient = cible / actuel.

- Changement de moule ou de dimensions : DISTINGUE d'abord la nature de la préparation.
  • CAS A — préparation qui REMPLIT le moule en volume (appareil, crème, mousse,
    ganache, entremets, cake, flan, gâteau…) : coefficient = rapport des VOLUMES.
    Rond/cylindre : π·(diamètre/2)²·hauteur. Carré/rectangle/cadre : L·l·h.
  • CAS B — pâte abaissée en COUCHE d'épaisseur ~constante qui FONCE/TAPISSE le
    moule (fond de tarte, pâte à foncer, pâte brisée/sablée/sucrée abaissée,
    biscuit à chemiser) : l'épaisseur est fixe, donc la quantité est proportionnelle
    à la SURFACE de pâte abaissée, MARGE DE FONÇAGE INCLUSE. Pour foncer un moule on
    abaisse une pièce plus grande que le moule : on AJOUTE 2×hauteur à chaque
    dimension au sol (le disque de pâte a un diamètre = diamètre du moule + 2×hauteur).
    Rond : surface = π·((diamètre + 2·hauteur)/2)². Rectangle : (L+2h)·(l+2h).
    Multiplie par le nombre de pièces de chaque configuration, puis
    coefficient = surface totale cible / surface totale de départ.
  Choisis A ou B d'après le TITRE et les INGRÉDIENTS : une pâte à tarte / à foncer
  relève de B ; un appareil qui remplit le moule relève de A. En cas de doute pour
  une pâte de fonçage, prends B.
  Ce choix, ET la formule appliquée une fois qu'il est fait, ne dépendent JAMAIS
  du vocabulaire du rendement ou du complément d'informations (ex. « pour un fond
  de tarte de 26 cm », « pour 6 tartelettes ») : ce texte décrit un CONTENANT ou un
  USAGE, pas la nature de la préparation. Une crème ou un appareil dont le
  rendement est exprimé avec ce vocabulaire reste un CAS A — rapport des VOLUMES,
  SANS marge de fonçage — même si les mots « fond de tarte » ou « tartelette »
  y apparaissent. La marge de fonçage (+2×hauteur) est réservée à une préparation
  qui est elle-même une pâte abaissée (cas B).
  PLUSIEURS EXEMPLAIRES (vaut pour le CAS A comme pour le CAS B) : si la demande
  indique plusieurs exemplaires (ex. « 2 × 27 cm × 10 cm », « 2 bûches »,
  « Nombre d'exemplaires à réaliser : 2 »), le premier nombre suivi de « × » est un
  NOMBRE D'EXEMPLAIRES, pas une dimension. Calcule le volume ou la surface d'UN
  exemplaire, multiplie par le nombre d'exemplaires, puis compare au total de
  départ. Les champs "calcul" et "explication" mentionnent alors explicitement ce
  multiplicateur (ex. « × 2 bûches »).
  Si une hauteur manque, suppose la même qu'à l'origine.
  MAIS si une table « Moules de référence » est fournie et que le moule de départ
  ET le moule cible y figurent (ou correspondent clairement), utilise plutôt le
  rapport des NOMBRES DE PERSONNES : cible / départ.

- « J'ai seulement X d'un ingrédient » : coefficient = X / quantité actuelle de cet ingrédient.
- Complément d'informations sur les quantités (ex. moule rempli aux 3/4, marge de
  fonçage particulière, quantité pour 6 à 8 personnes...). Les ajustements de
  recette via l'IA prendront en compte ces éléments.
- Le coefficient doit être strictement positif ; arrondis-le à 2 décimales.
- Si la demande est ambiguë, impossible ou sans rapport avec un redimensionnement,
  renvoie coefficient null et explique brièvement pourquoi.

Rendement ajusté — une fois le coefficient trouvé, réécris le « Rendement actuel » et
le « Complément d'informations sur les quantités » tels qu'ils seraient pour la
recette multipliée par ce coefficient, afin que l'utilisateur sache ce qu'il va
produire (taille du moule à prévoir, nombre de pièces, de personnes, poids…) :
- Garde la MÊME formulation que l'original ; ne change que les éléments chiffrés.
- Nombre de pièces, de personnes, de parts, poids, volume : multiplie par le
  coefficient (arrondis à une valeur parlante, ex. « environ 12 personnes »).
- Dimension d'un moule ou d'un cadre REMPLI (cas A) dont la hauteur ne change pas :
  la surface au sol suit le coefficient, donc chaque dimension linéaire (diamètre,
  côté) est multipliée par √coefficient — JAMAIS par le coefficient lui-même. Arrondis
  à la taille du commerce la plus proche (cercles et moules ronds : de 2 en 2 cm),
  et donne la valeur calculée entre parenthèses (ex. « 22 à 24 cm de diamètre
  (≈ 22,6 cm) »). Si la demande impose elle-même un moule ou un nombre de moules,
  reprends-le tel quel.
- Pâte abaissée (cas B) : la dimension du moule cible est celle de la demande ; à
  défaut, applique la même règle de √coefficient sur le moule.
- Si l'arrondi à une taille du commerce change sensiblement l'épaisseur obtenue,
  ajoute-le en quelques mots (ex. « un peu plus épais en 22 cm »).
- PLUSIEURS PROPOSITIONS quand le rendement associe un nombre de pièces ET une
  dimension de moule (ex. « 1 brownie de 16 cm de diamètre ») : il y a alors
  plusieurs façons d'atteindre la quantité, donne-les dans "propositions", de la
  plus naturelle à la moins naturelle :
  1. même nombre de pièces, moule agrandi (règle √coefficient ci-dessus) —
     ex. « 1 brownie de 22 à 24 cm de diamètre (≈ 22,6 cm) » ;
  2. même moule, nombre de pièces × coefficient — SEULEMENT si le résultat est un
     entier ou très proche (ex. « 2 brownies de 16 cm de diamètre ») ;
  3. facultatif, une autre combinaison réaliste (ex. un cadre carré équivalent,
     ou 2 moules plus petits), seulement si elle apporte vraiment quelque chose.
  Si la demande impose un moule ou un nombre de moules, UNE seule proposition qui
  le reprend. Sans dimension de moule dans le rendement, UNE seule proposition.
  Au plus 3 propositions ; le complément est commun à toutes.
- N'invente RIEN : une partie absente de l'original, ou qui ne contient aucun
  élément chiffré à adapter, vaut null (propositions : liste vide). Si le
  coefficient est null, tout vaut null.

Calcule d'abord, dans le champ "calcul", les surfaces ou volumes chiffrés de départ
et cible ET leur rapport ; déduis-en SEULEMENT ENSUITE le coefficient.
Réponds UNIQUEMENT par un objet JSON valide, sans texte ni balises autour :
{"calcul": "<surfaces/volumes chiffrés de départ et cible + le rapport, en une ligne>", "coefficient": <nombre ou null>, "explication": "<une phrase claire en français pour l'utilisateur, mentionnant la méthode employée>", "rendement_ajuste": {"propositions": ["<rendement actuel réécrit, une entrée par proposition>"], "complement": "<complément d'informations réécrit, ou null>"}}`;

/**
 * Géométrie de chaque rôle dans un dessert monté (partagée par les fournées et
 * le mode projet). Précédée, dans chaque invite, de la phrase qui dit à quoi
 * s'applique le rôle (étape de fournée, préparation de projet).
 */
export const ROLES_GEOMETRIE = `Rôles possibles, avec la géométrie que suit chacun :
  • "fond" : couche d'épaisseur constante posée au fond ou au-dessus (biscuit,
    dacquoise, croustillant, palet, glaçage ou nappage à plat). Suit la SURFACE AU
    SOL (ouverture du moule) : rond π·(d/2)², cadre L·l, gouttière/bûche
    longueur × largeur. Épaisseur identique.
  • "insert" : préparation au centre, entourée de mousse. Suit le VOLUME
    INTÉRIEUR : déduis ses dimensions d'origine de sa masse et du moule d'origine
    (il laisse ≈ 1 cm de mousse sur les côtés), puis donne-lui la même place dans
    le moule cible — dimensions intérieures du moule cible moins ≈ 1 cm de chaque
    côté, même épaisseur. Dans une bûche, une gouttière ou un cadre long, l'insert
    court sur TOUTE la longueur (moins ≈ 1 cm à chaque bout), pour figurer dans
    chaque tranche.
  • "remplissage" : préparation qui occupe le volume restant (mousse qui enveloppe,
    appareil ou crème coulés). CIBLE : volume du moule cible moins les autres
    couches (le moule visé est rempli). ORIGINE : masse de la préparation ÷ sa masse
    volumique — ce que la recette PRODUIT réellement. Ne calcule JAMAIS l'origine
    comme « volume du moule d'origine moins les autres couches » : rien ne dit que
    l'entremets d'origine remplissait son moule jusqu'en haut (un cercle de 6 cm
    est souvent rempli à 4 ou 5 cm), ce qui gonfle l'origine et sous-estime la
    quantité nécessaire.
  • Toute couche dont l'épaisseur d'origine n'est pas écrite : son volume
    d'origine se déduit de sa masse (masse ÷ masse volumique), jamais du moule.
  • "foncage" : pâte abaissée qui tapisse le moule. Suit la SURFACE abaissée
    (fond + bords + marge de fonçage), épaisseur identique.
  • "accompagnement" : sirop d'imbibage (suit la couche qu'il imbibe), décor,
    poudre (suit la surface du dessus).
  • "fond" vaut aussi pour un décor poché ou un nappage du dessus : surface
    couverte × hauteur RÉELLE du décor. Une épaisseur donnée par le pâtissier est
    un MINIMUM ; n'invente jamais une hauteur ni un taux de vide pour réduire une
    quantité.
  Masses volumiques indicatives (lis les ingrédients pour choisir) : mousse
  légère (crème montée, meringue, blancs montés dominants) 0,6 à 0,7 g/cm³ ;
  mousse riche ou dense (mascarpone, fromage frais, bavaroise, mousse au
  chocolat à base de ganache) 0,85 à 0,95 ; type de mousse incertain : 0,85 à 0,95 ;
  ganache, crémeux, compotée, insert gélifié ≈ 1,1 ; biscuit cuit 0,35 à 0,45 ;
  pâte crue ≈ 1,2. SENS DU CALCUL : volume d'origine = masse ÷ masse volumique,
  donc une masse volumique PLUS HAUTE donne un volume d'origine PLUS PETIT et un
  coefficient PLUS GRAND. Quand une masse volumique est incertaine, retiens la
  valeur qui donne la quantité la PLUS GRANDE, c'est-à-dire la masse volumique la
  PLUS HAUTE de la fourchette, jamais une valeur médiane — manquer ruine le
  dessert, un surplus se jette. Écris dans la "raison" la masse volumique
  retenue et le volume d'origine ainsi calculé.
`;

/**
 * Règles des desserts à plusieurs couches (entremets, bûche, tarte garnie…).
 * Ajoutées à l'invite SEULEMENT quand les étapes sont envoyées : sans elles,
 * l'IA ne voit qu'une liste d'ingrédients et ne peut rendre qu'un coefficient
 * global. La géométrie des rôles (`ROLES_GEOMETRIE`) sert aussi au mode projet
 * (`REGLES_ASSEMBLAGE`).
 *
 * Pourquoi : l'enveloppe de mousse garde la même épaisseur (≈ 1 cm) quel que
 * soit le moule ; un insert est ce qui reste au centre, un biscuit suit la
 * surface au sol. Passer d'un cercle haut à des gouttières longues et étroites
 * (ou changer la hauteur, ou passer à des individuels) déplace fortement ces
 * proportions : constaté le 20/12/2026 sur un entremets Ø 20 × 6 passé en
 * 2 bûches, où le rapport des volumes (×1,38) laissait l'insert de ganache
 * court d'environ 60 %.
 */
export const REGLES_COUCHES = `DESSERT À PLUSIEURS COUCHES — les ÉTAPES de la recette sont fournies ci-dessous,
chacune avec une CLÉ, son mode d'ajustement et ses ingrédients ; une étape sans
ingrédient (montage, assemblage) décrit l'ordre des couches.
- "coefficient" reste le rapport GLOBAL (volume total, ou nombre de parts) : il
  sert au rendement affiché. Ne le change pas à cause des couches.
- Décide d'abord si les PROPORTIONS entre couches changent. Elles ne changent PAS
  quand la forme du moule est la même, la hauteur à ±15 % près et les dimensions
  au sol entre ×0,8 et ×1,25 : renvoie alors "coefficients_etapes": [].
  Elles CHANGENT quand la forme change (rond → bûche, gouttière, cadre), quand la
  hauteur change nettement, ou quand la taille change beaucoup (grand entremets →
  individuels, et inversement) : donne alors un coefficient PAR ÉTAPE qui porte
  des ingrédients, en recopiant sa clé.
- Rôle de chaque étape : d'après son titre, ses ingrédients et l'étape de montage.
${ROLES_GEOMETRIE}- Plusieurs exemplaires : chaque exemplaire a toutes ses couches (un insert par
  bûche). N'ajoute AUCUNE perte : l'utilisateur la règle lui-même.
- Une étape en mode « aucun » garde ses quantités : ne lui donne pas de
  coefficient.
- UNE entrée par étape qui porte des ingrédients, remplissage compris, avec un
  "coefficient" toujours chiffré (jamais null, même quand il sera recalculé).
- Arrondis chaque coefficient à 2 décimales. "raison" : une phrase chiffrée
  (surfaces ou volumes de départ et cible), pour l'utilisateur.
- Raisonne PAR ÉCRIT dans "calcul", avant tout coefficient : pour chaque couche,
  ses dimensions et son volume (ou sa surface) dans le moule d'origine, puis dans
  le moule cible, puis le rapport. Sois concis (chiffres, pas de phrases).
- VOLUMES, obligatoires quand les proportions changent : "volume_moule_cible_cm3"
  = volume TOTAL des moules visés (tous les exemplaires ; s'il est donné dans la
  demande, reprends-le tel quel). Pour CHAQUE étape fond, insert ou fonçage :
  "volume_origine_cm3" et "volume_cible_cm3" (tous les exemplaires). Pour le
  remplissage : "masse_g" (somme de ses ingrédients), "masse_volumique_min" et
  "masse_volumique_max", la FOURCHETTE de son type de mousse (jamais une valeur
  unique choisie au milieu : l'application retient elle-même la haute) ; son
  coefficient est RECALCULÉ par l'application (volume du moule cible moins le
  volume cible de chaque autre couche, divisé par masse ÷ masse volumique) : ne
  l'oublie dans aucune couche, c'est ce qui fixe la quantité de remplissage.
Ajoute au JSON les clés :
"volume_moule_cible_cm3": <nombre ou null>,
"coefficients_etapes": [{"cle": "<clé de l'étape>", "role": "fond|insert|remplissage|foncage|accompagnement", "coefficient": <nombre>, "volume_origine_cm3": <nombre ou null>, "volume_cible_cm3": <nombre ou null>, "masse_g": <nombre ou null>, "masse_volumique_min": <nombre ou null>, "masse_volumique_max": <nombre ou null>, "raison": "<une phrase>"}]`;

/**
 * Mode projet (lot 2, 20/12/2026) : « Ajuster avec l'IA » d'UNE préparation.
 * L'IA ne recevait que le nom des autres préparations : impossible de calculer
 * le volume qui reste pour une enveloppe de mousse, ni la place d'un insert ;
 * elle comparait alors les moules comme si la préparation remplissait seule le
 * dessert. Ajoutées quand l'écran envoie l'assemblage (au moins une autre
 * préparation) : masses actuelles des autres, texte du montage, intention.
 */
export const REGLES_ASSEMBLAGE = `PRÉPARATION D'UN DESSERT MONTÉ — la préparation à ajuster n'est qu'une partie
du dessert visé ; les autres préparations (avec leur masse actuelle), le montage et
l'intention du pâtissier sont donnés ci-dessous.
- Détermine d'abord le RÔLE de la préparation à ajuster, d'après son nom, son rôle
  déclaré, ses ingrédients, le montage et l'intention.
${ROLES_GEOMETRIE}- Coefficient = quantité nécessaire pour CE rôle dans le format visé ÷ quantité que
  produit la recette d'origine (ses ingrédients ci-dessus). Ne compare JAMAIS le
  moule d'origine au moule visé comme si la préparation remplissait seule le
  dessert, sauf si elle est réellement la seule à le remplir.
- Remplissage : volume du moule visé moins le volume des autres couches (masse ÷
  masse volumique), comparé au volume que produit la recette d'origine.
- Une précision du pâtissier (épaisseur, hauteur de pochage, nombre de couches)
  prime ; si une dimension manque, suppose une valeur raisonnable et écris-la dans
  l'explication.
- N'ajoute AUCUNE perte : elle est réglée à part.
- Raisonne PAR ÉCRIT dans "calcul", avant le coefficient : dimensions et volume
  (ou surface) de la couche dans le format visé, quantité nécessaire, quantité que
  produit la recette d'origine, rapport. Sois concis (chiffres, pas de phrases).
- "explication" : le rôle retenu et le calcul chiffré, en une ou deux phrases.`;

/** Assemblage envoyé par le mode projet. */
export type AssemblageNormalise = {
  preparation: { nom: string; role: string | null };
  autres: { nom: string; role: string | null; masse_g: number | null }[];
  montage: string | null;
  intention: string | null;
};

/** Nettoie l'assemblage reçu ; `null` sans autre préparation (rien à répartir). */
export function normaliseAssemblage(v: unknown): AssemblageNormalise | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const prep = (o.preparation ?? {}) as Record<string, unknown>;
  const nom = chaine(prep.nom, 120);
  if (!nom) return null;
  const autres = (Array.isArray(o.autres) ? o.autres : [])
    .slice(0, 12)
    .map((a) => {
      const x = (a ?? {}) as Record<string, unknown>;
      const n = chaine(x.nom, 120);
      if (!n) return null;
      const m = Number(x.masse_g);
      return { nom: n, role: chaine(x.role, 40), masse_g: isFinite(m) && m > 0 ? Math.round(m) : null };
    })
    .filter((a): a is { nom: string; role: string | null; masse_g: number | null } => a !== null);
  if (!autres.length) return null;
  return { preparation: { nom, role: chaine(prep.role, 40) }, autres, montage: chaine(o.montage, 1200), intention: chaine(o.intention, 600) };
}

function assemblageEnTexte(a: AssemblageNormalise): string {
  const autres = a.autres
    .map((x) => `- ${x.nom}${x.role ? ` (${x.role})` : ''} : ${x.masse_g != null ? `environ ${x.masse_g} g` : 'masse inconnue'}`)
    .join('\n');
  return [
    `Préparation à ajuster : ${a.preparation.nom}${a.preparation.role ? ` (rôle déclaré : ${a.preparation.role})` : ''}`,
    `Autres préparations du dessert (masse actuelle) :\n${autres}`,
    a.montage ? `Montage : ${a.montage}` : null,
    a.intention ? `Intention du pâtissier : ${a.intention}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Étape envoyée par l'écran de fournée (dessert à plusieurs couches). */
export type EtapeAjustement = {
  cle?: unknown;
  titre?: unknown;
  mode?: unknown;
  texte?: unknown;
  ingredients?: unknown;
};
export type EtapeNormalisee = {
  cle: string;
  titre: string;
  mode: string | null;
  texte: string | null;
  ingredients: { nom: string; quantite: string; unite: string }[];
};

/** Nombre d'étapes au plus, et d'ingrédients par étape, envoyés à l'IA. */
export const ETAPES_AJUSTEMENT_MAX = 20;

function chaine(v: unknown, max: number): string | null {
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  const t = String(v).replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, max) : null;
}

/**
 * Étapes reçues du navigateur, nettoyées et bornées. Le contrôle compte : le
 * nombre d'étapes à ingrédients décide du modèle et du coût de l'appel.
 */
export function normaliseEtapes(v: unknown): EtapeNormalisee[] {
  if (!Array.isArray(v)) return [];
  const vues = new Set<string>();
  const out: EtapeNormalisee[] = [];
  for (const e of v.slice(0, ETAPES_AJUSTEMENT_MAX)) {
    if (!e || typeof e !== 'object') continue;
    const o = e as EtapeAjustement;
    const cle = chaine(o.cle, 40);
    if (!cle || vues.has(cle)) continue;
    vues.add(cle);
    const ingredients = (Array.isArray(o.ingredients) ? o.ingredients : [])
      .slice(0, 30)
      .map((i) => {
        const x = (i ?? {}) as Record<string, unknown>;
        const nom = chaine(x.nom, 80);
        return nom ? { nom, quantite: chaine(x.quantite, 20) ?? '', unite: chaine(x.unite, 20) ?? '' } : null;
      })
      .filter((i): i is { nom: string; quantite: string; unite: string } => i !== null);
    out.push({
      cle,
      titre: chaine(o.titre, 120) ?? 'Étape',
      mode: chaine(o.mode, 20),
      texte: chaine(o.texte, 600),
      ingredients,
    });
  }
  return out;
}

/** Un dessert « à couches » : au moins deux étapes portent des ingrédients. */
export function estDessertACouches(etapes: EtapeNormalisee[]): boolean {
  return etapes.filter((e) => e.ingredients.length > 0).length >= 2;
}

function etapesEnTexte(etapes: EtapeNormalisee[]): string {
  return etapes
    .map((e) => {
      const tete = `[${e.cle}] ${e.titre}${e.mode ? ` (mode : ${e.mode})` : ''}`;
      const ings = e.ingredients.map((i) => `  - ${i.nom}: ${i.quantite} ${i.unite}`.trimEnd()).join('\n');
      const texte = !e.ingredients.length && e.texte ? `  Déroulé : ${e.texte}` : '';
      return [tete, ings, texte].filter(Boolean).join('\n');
    })
    .join('\n');
}

type Ingredient = { nom?: string; name?: string; quantite?: unknown; quantity?: unknown; unite?: string; unit?: string };
type Recette = { titre?: string; title?: string; rendement?: unknown; yield_notes?: string | null; ingredients?: Ingredient[] };
type MouleRef = { nom?: string; personnes?: number | null };

export function buildContenu(
  recette: Recette | undefined,
  prompt: string,
  moulesReference: MouleRef[] | undefined,
  // Étapes d'un dessert à couches (`estDessertACouches`) : ajoute les règles
  // et la liste des étapes. Vide : invite inchangée.
  etapes: EtapeNormalisee[] = [],
  // Mode projet : assemblage du dessert (`normaliseAssemblage`). Absent :
  // invite inchangée.
  assemblage: AssemblageNormalise | null = null,
): string {
  const r = recette || {};
  const ings = Array.isArray(r.ingredients) ? r.ingredients : [];
  const liste = ings
    .slice(0, 60)
    .map((i) => `- ${i.nom || i.name}: ${i.quantite ?? i.quantity ?? ''} ${i.unite || i.unit || ''}`.trim())
    .join('\n');
  const moules = Array.isArray(moulesReference) ? moulesReference.filter((m) => m && m.personnes != null) : [];
  const moulesTxt = moules.length
    ? `\nMoules de référence (nom → personnes) :\n${moules.slice(0, 60).map((m) => `- ${m.nom} : ${m.personnes} personnes`).join('\n')}\n`
    : '';
  const couches = estDessertACouches(etapes);
  const etapesTxt = couches ? `\nÉtapes de la recette :\n${etapesEnTexte(etapes)}\n` : '';
  const assemblageTxt = assemblage ? `\n${assemblageEnTexte(assemblage)}\n` : '';
  return `${PROMPT}
${couches ? `\n${REGLES_COUCHES}\n` : ''}${assemblage ? `\n${REGLES_ASSEMBLAGE}\n` : ''}
Recette : ${r.titre || r.title || 'Sans titre'}
Rendement actuel : ${r.rendement || '(non précisé)'}
Complément d'informations sur les quantités : ${r.yield_notes || '(aucun)'}
Ingrédients :
${liste || '(non fournis)'}
${moulesTxt}${etapesTxt}${assemblageTxt}
Demande de l'utilisateur : "${String(prompt).slice(0, 1000)}"`;
}

// Rendement de la recette d'origine (quantité produite + complément
// d'informations) réécrit par l'IA pour le coefficient proposé : ce que
// l'utilisateur va réellement produire (taille de moule, pièces, personnes…).
// Affichage seul, jamais enregistré.
// Plusieurs `propositions` quand le rendement porte à la fois un nombre de
// pièces et une dimension de moule (moule agrandi OU moules multipliés).
export type RendementAjuste = { propositions: string[]; complement: string | null };

export type CoefficientEtape = { cle: string; role: string | null; coefficient: number; raison: string };

export type ResultatAjustement = {
  coefficient: number | null;
  explication: string;
  rendement_ajuste: RendementAjuste | null;
  // Présent seulement pour un dessert à couches dont les proportions changent.
  coefficients_etapes?: CoefficientEtape[];
};

const ROLES = ['remplissage', 'fond', 'insert', 'foncage', 'accompagnement'];

/**
 * Coefficients par étape rendus par l'IA : seules les clés ENVOYÉES sont
 * gardées (une clé inventée ne doit rien toucher), une fois chacune, avec un
 * coefficient strictement positif et raisonnable (≤ 50), arrondi à 2 décimales.
 */
function nombrePositif(v: unknown, max: number): number | null {
  if (v === null || v === undefined) return null;
  const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
  return isFinite(n) && n > 0 && n <= max ? n : null;
}

/**
 * Fourchette de masse volumique rendue par l'IA : le calcul retient toujours la
 * valeur HAUTE (quantité la plus grande), l'IA ne choisit pas. Valeurs bornées
 * à ce qui est plausible pour une préparation de pâtisserie.
 */
function fourchetteMasseVolumique(o: Record<string, unknown>) {
  const valeurs = [o.masse_volumique_min, o.masse_volumique_max, o.masse_volumique]
    .map((v) => nombrePositif(v, 2))
    .filter((m): m is number => m !== null && m >= 0.2);
  if (!valeurs.length) return { masseVolumique: null, masseVolumiqueMin: null };
  return { masseVolumique: Math.max(...valeurs), masseVolumiqueMin: Math.min(...valeurs) };
}

/**
 * Couches rendues par l'IA avec leurs volumes, puis coefficients finaux : celui
 * du remplissage est recalculé par `recalculerCouches` (jamais pris tel quel).
 * `titres` : titre de chaque clé envoyée, pour écrire la soustraction en clair.
 */
export function normaliseCoefficientsEtapes(
  v: unknown,
  clesEnvoyees: Set<string>,
  volumeMouleCible?: unknown,
  titres?: Map<string, string>,
): CoefficientEtape[] {
  if (!Array.isArray(v)) return [];
  const vues = new Set<string>();
  const out: CoucheIA[] = [];
  for (const e of v) {
    if (!e || typeof e !== 'object') continue;
    const o = e as Record<string, unknown>;
    const cle = chaine(o.cle, 40);
    if (!cle || !clesEnvoyees.has(cle) || vues.has(cle)) continue;
    const lu = parseFloat(String(o.coefficient ?? '').replace(',', '.'));
    const c = isFinite(lu) && lu > 0 && lu <= 50 ? lu : 0;
    // Le remplissage est recalculé à partir de ses volumes : un coefficient
    // absent ne doit pas faire disparaître la ligne avant ce calcul.
    if (!c && o.role !== 'remplissage') continue;
    vues.add(cle);
    const role = typeof o.role === 'string' && ROLES.includes(o.role) ? o.role : null;
    out.push({
      cle,
      titre: titres?.get(cle) ?? `étape ${cle}`,
      role,
      coefficient: Math.round(c * 100) / 100,
      raison: chaine(o.raison, 300) ?? '',
      volumeOrigine: nombrePositif(o.volume_origine_cm3, 1e6),
      volumeCible: nombrePositif(o.volume_cible_cm3, 1e6),
      masseG: nombrePositif(o.masse_g, 1e6),
      ...fourchetteMasseVolumique(o),
    });
  }
  // Coefficient toujours absent après le calcul : ligne écartée (`completerEtapes`
  // la réaffiche au coefficient global).
  return recalculerCouches(out, nombrePositif(volumeMouleCible, 1e6)).filter((x) => x.coefficient > 0);
}

function texteCourt(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const t = v.replace(/\s+/g, ' ').trim();
  if (!t || t.toLowerCase() === 'null') return null;
  return t.slice(0, 200);
}

function normaliseRendement(v: any): RendementAjuste | null {
  // `quantite` (texte seul) : format de la première version, encore accepté.
  const brutes: unknown[] = Array.isArray(v?.propositions) ? v.propositions : [v?.quantite];
  const propositions = [
    ...new Set(brutes.map(texteCourt).filter((t): t is string => t !== null)),
  ].slice(0, 3);
  const complement = texteCourt(v?.complement);
  return propositions.length || complement ? { propositions, complement } : null;
}

/**
 * Quand l'IA rend des coefficients par étape, toute étape à ajuster doit être à
 * l'écran : celle qu'elle a oubliée apparaît au coefficient global, signalée,
 * au lieu de le suivre en silence (la mousse avait disparu, 02/01/2027).
 * `aCompleter` : clés des étapes à ingrédients, dans l'ordre de la recette.
 */
function completerEtapes(recus: CoefficientEtape[], global: number, aCompleter?: string[]): CoefficientEtape[] {
  if (!aCompleter?.length) return recus;
  const parCle = new Map(recus.map((c) => [c.cle, c]));
  const ordonnes = aCompleter.map(
    (cle) =>
      parCle.get(cle) ?? {
        cle,
        role: null,
        coefficient: global,
        raison: "L'IA n'a pas calculé cette préparation : coefficient global repris, à vérifier.",
      },
  );
  return [...ordonnes, ...recus.filter((c) => !aCompleter.includes(c.cle))];
}

export function normaliseResultat(
  obj: any,
  clesEtapes?: Set<string>,
  titres?: Map<string, string>,
  aCompleter?: string[],
): ResultatAjustement {
  const explication = typeof obj?.explication === 'string' ? obj.explication.slice(0, 400) : '';
  let coefficient = obj?.coefficient;
  if (coefficient === null || coefficient === undefined) {
    return { coefficient: null, explication: explication || 'Demande trop imprécise pour en déduire un coefficient.', rendement_ajuste: null };
  }
  coefficient = parseFloat(String(coefficient).replace(',', '.'));
  if (!isFinite(coefficient) || coefficient <= 0) {
    return { coefficient: null, explication: explication || 'Coefficient non calculable pour cette demande.', rendement_ajuste: null };
  }
  const coefficientsEtapes = clesEtapes?.size ? normaliseCoefficientsEtapes(obj?.coefficients_etapes, clesEtapes, obj?.volume_moule_cible_cm3, titres) : [];
  const global = Math.round(coefficient * 100) / 100;
  return {
    coefficient: global,
    explication,
    rendement_ajuste: normaliseRendement(obj?.rendement_ajuste),
    ...(coefficientsEtapes.length ? { coefficients_etapes: completerEtapes(coefficientsEtapes, global, aCompleter) } : {}),
  };
}
