// Mode projet — écriture du contenu d'un composant dans la recette du projet.
//
// Pourquoi ces étapes vivent dans `recipe_steps` / `ingredient_groups` /
// `ingredients` et non dans un instantané JSON : le moteur de fournée
// (`materializeBatch`) lit les tables relationnelles. Une copie rangée
// ailleurs lui serait invisible, et lancer une fournée d'essai sur un projet
// — tout l'intérêt du modèle — exigerait un second moteur (cf. CLAUDE.md
// « Mode projet »).
//
// Deux invariants du modèle sont tenus ici, et nulle part ailleurs :
//
//  1. **Une étape ↔ un groupe d'ingrédients**, appariés par `order_index`,
//     le groupe portant le titre de l'étape. C'est ainsi que l'éditeur écrit
//     une recette (`CreerForm`) et que la fournée la relit ; s'en écarter
//     rattacherait les ingrédients d'une étape à une autre.
//  2. **Un composant occupe un bloc contigu d'`order_index`**, de
//     `k × BLOCK` à `k × BLOCK + n`, où `k` est le rang du composant. Un
//     bloc par composant évite de renuméroter tout le projet à chaque
//     rattachement : seul un déplacement ou une suppression de composant
//     redistribue les blocs (`resequenceProjectSteps`).
import type { createClient } from '@/lib/supabase/client';
import { ROLE_ASSEMBLAGE, baseDeLigne, empreinteEtapes, nettoyerUstensilsEtape, utensilsToAdd, type ComponentStepDraft, type ComponentUtensil } from '@/lib/projects';
import { fixOeufLigature } from '@/lib/text';
import { noteAvance } from '@/lib/recipe-view';

type Supabase = ReturnType<typeof createClient>;

// Taille d'un bloc d'étapes par composant. Cent étapes pour une seule
// préparation n'existe pas en pâtisserie ; le cap est là pour que le calcul
// d'index ne puisse pas déborder sur le bloc suivant.
const BLOCK = 100;
export const MAX_STEPS_PER_COMPONENT = BLOCK;

// Quantité saisie → nombre, ou `null` si elle n'est pas chiffrée
// (« 1 pincée », « QS »). Même lecture souple que lib/recipe-plan.ts.
function numify(v: unknown): number | null {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return isNaN(n) ? null : n;
}

type StepRow = { id: number; order_index: number | null; component_id: number | null };
type GroupRow = { id: number; order_index: number | null; scaling_mode: string | null };

// Étapes du projet et groupes d'ingrédients, appariés par `order_index`.
async function readLayout(supabase: Supabase, recipeId: string) {
  const [stepsRes, groupsRes] = await Promise.all([
    supabase.from('recipe_steps').select('id, order_index, component_id').eq('recipe_id', recipeId),
    supabase.from('ingredient_groups').select('id, order_index, scaling_mode').eq('recipe_id', recipeId),
  ]);
  if (stepsRes.error) throw stepsRes.error;
  if (groupsRes.error) throw groupsRes.error;
  return {
    steps: (stepsRes.data ?? []) as StepRow[],
    groups: (groupsRes.data ?? []) as GroupRow[],
  };
}

// Supprime tout le contenu d'un composant : ses étapes, et les groupes
// d'ingrédients qui leur font face (les ingrédients partent en cascade avec
// leur groupe). Sert au remplacement d'une source comme à l'annulation.
export async function clearComponentContent(supabase: Supabase, recipeId: string, componentId: number) {
  const { steps, groups } = await readLayout(supabase, recipeId);
  const mine = steps.filter((s) => s.component_id === componentId);
  if (!mine.length) return;

  const indexes = new Set(mine.map((s) => s.order_index ?? -1));
  const groupIds = groups.filter((g) => indexes.has(g.order_index ?? -1)).map((g) => g.id);

  const { error: stepErr } = await supabase
    .from('recipe_steps')
    .delete()
    .in('id', mine.map((s) => s.id));
  if (stepErr) throw stepErr;

  if (groupIds.length) {
    const { error: groupErr } = await supabase.from('ingredient_groups').delete().in('id', groupIds);
    if (groupErr) throw groupErr;
  }
}

// Relit le contenu déjà enregistré d'un composant, dans la forme éditable
// (`ComponentStepDraft[]`) — celle que produisent aussi la proposition de
// l'IA et la saisie à la main. Sert à « Consulter » (JEP-254) : pour une
// source « Proposée par l'IA » ou « Saisie à la main », il n'y a pas de
// recette séparée à ouvrir dans un nouvel onglet (contrairement à « Mon
// carnet » / « Favoris » / « Suivis », cf. `source_recipe_id`) — c'est ici,
// dans le projet, qu'est le seul exemplaire du contenu.
export async function readComponentDraft(
  supabase: Supabase,
  recipeId: string,
  componentId: number,
): Promise<ComponentStepDraft[]> {
  const { steps, groups } = await readLayout(supabase, recipeId);
  const mine = steps
    .filter((s) => s.component_id === componentId)
    .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
  if (!mine.length) return [];

  const { data: stepDetails, error: stepErr } = await supabase
    .from('recipe_steps')
    .select(
      'id, order_index, title, description, sous_etapes, prep_time, cook_time, wait_time, cook_temp, tips, day_offset, can_prepare_ahead, advance_note, utensils, step_photos(url, original_url, order_index, ai_retouched)',
    )
    .in('id', mine.map((s) => s.id));
  if (stepErr) throw stepErr;

  const groupByOrder = new Map(groups.map((g) => [g.order_index ?? -1, g]));
  const groupIds = mine.map((s) => groupByOrder.get(s.order_index ?? -1)?.id).filter((id): id is number => id != null);
  const { data: ingRows, error: ingErr } =
    groupIds.length > 0
      ? await supabase
          .from('ingredients')
          .select('*')
          .in('group_id', groupIds)
      : { data: [], error: null };
  if (ingErr) throw ingErr;

  type StepDetail = {
    id: number;
    order_index: number | null;
    title: string | null;
    description: string | null;
    sous_etapes: string[] | null;
    prep_time: number | null;
    cook_time: number | null;
    wait_time: number | null;
    cook_temp: number | null;
    tips: string | null;
    day_offset: number | null;
    can_prepare_ahead?: boolean | null;
    advance_note?: string | null;
    utensils?: unknown;
    step_photos: { url: string; original_url: string | null; order_index: number | null; ai_retouched: boolean }[] | null;
  };
  // `*` et non une liste : `base_quantity` est absente des types générés
  // (cf. lib/projects-data.ts), une liste explicite ne compilerait pas.
  type IngRow = {
    group_id: number | null;
    name: string;
    quantity: string | null;
    unit: string | null;
    comment: string | null;
    allergen: string | null;
    ref_id: number | null;
    order_index: number | null;
    base_quantity?: number | null;
  };
  const details = new Map(((stepDetails ?? []) as unknown as StepDetail[]).map((d) => [d.id, d]));
  const ingByGroup = new Map<number, IngRow[]>();
  for (const it of (ingRows ?? []) as unknown as IngRow[]) {
    if (it.group_id == null) continue;
    const l = ingByGroup.get(it.group_id) ?? [];
    l.push(it);
    ingByGroup.set(it.group_id, l);
  }

  // Notes « points à vérifier » (JEP-403) : colonne posée à la main, lue à
  // part pour qu'une base sans elle continue de fonctionner.
  const notes = new Map<number, string | null>();
  const { data: noteRows, error: noteErr } = await supabase
    .from('recipe_steps')
    .select('id, points_a_verifier' as never)
    .in('id', mine.map((s) => s.id));
  if (!noteErr) {
    for (const n of (noteRows ?? []) as unknown as { id: number; points_a_verifier: string | null }[]) notes.set(n.id, n.points_a_verifier);
  }

  return mine.map((s) => {
    const d = details.get(s.id);
    const groupe = groupByOrder.get(s.order_index ?? -1);
    const ingredients = groupe
      ? [...(ingByGroup.get(groupe.id) ?? [])]
          .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
          .map((it) => ({
            name: it.name,
            quantity: it.quantity,
            unit: it.unit,
            comment: it.comment,
            allergen: it.allergen,
            ref_id: it.ref_id,
            base_quantity: it.base_quantity ?? null,
          }))
      : [];
    return {
      title: d?.title ?? null,
      // Relu sur le groupe d'ingrédients : sans lui, enregistrer une
      // préparation modifiée effaçait le mode venu de la recette source.
      scaling_mode: groupe?.scaling_mode ?? null,
      description: d?.description ?? null,
      sous_etapes: d?.sous_etapes ?? null,
      prep_time: d?.prep_time ?? null,
      cook_time: d?.cook_time ?? null,
      wait_time: d?.wait_time ?? null,
      cook_temp: d?.cook_temp ?? null,
      tips: d?.tips ?? null,
      day_offset: d?.day_offset ?? null,
      can_prepare_ahead: d?.can_prepare_ahead === true,
      advance_note: d?.advance_note ?? null,
      utensils: nettoyerUstensilsEtape(d?.utensils),
      ingredients: ingredients.length ? ingredients : [{ name: '', quantity: '', unit: null, comment: null, allergen: null, ref_id: null }],
      photos: [...(d?.step_photos ?? [])]
        .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
        .map((p) => ({ url: p.url, original_url: p.original_url, ai_retouched: p.ai_retouched })),
      points_a_verifier: notes.get(s.id) ?? null,
      etape_id: s.id,
    };
  });
}

// Écrit le contenu d'un composant — quelle que soit sa provenance : copie
// d'une recette existante, proposition de l'IA ou saisie à la main. Un seul
// écrivain pour les trois sources, sinon chacune aurait sa façon d'apparier
// étapes et groupes, avec autant d'occasions de la rompre.
//
// Le contenu précédent du composant est remplacé, jamais complété : changer
// la recette source d'un composant, c'est le refaire.
export async function writeComponentContent(
  supabase: Supabase,
  recipeId: string,
  componentId: number,
  componentIndex: number,
  steps: ComponentStepDraft[],
) {
  await clearComponentContent(supabase, recipeId, componentId);

  const base = componentIndex * BLOCK;
  const retenues = steps.slice(0, MAX_STEPS_PER_COMPONENT);

  for (let i = 0; i < retenues.length; i++) {
    const st = retenues[i];
    const order = base + i;
    const titre = (st.title || '').trim() || null;

    const { data: stepRow, error: stepErr } = await supabase
      .from('recipe_steps')
      .insert({
        recipe_id: recipeId,
        component_id: componentId,
        step_number: order + 1,
        order_index: order,
        title: titre,
        description: st.description,
        sous_etapes: st.sous_etapes,
        prep_time: st.prep_time,
        cook_time: st.cook_time,
        wait_time: st.wait_time,
        cook_temp: st.cook_temp,
        tips: st.tips,
        day_offset: st.day_offset,
        // Écrite seulement si cochée, comme dans CreerForm.
        ...(st.can_prepare_ahead ? { can_prepare_ahead: true } : {}),
        ...(st.can_prepare_ahead && noteAvance(st.advance_note) ? { advance_note: noteAvance(st.advance_note) } : {}),
        // Écrite seulement si l'étape en a : sans la colonne (migration pas
        // jouée), une étape sans ustensile s'enregistre quand même.
        ...(nettoyerUstensilsEtape(st.utensils).length ? { utensils: nettoyerUstensilsEtape(st.utensils) } : {}),
      } as never)
      .select('id')
      .single();
    if (stepErr || !stepRow) throw stepErr ?? new Error('Étape refusée');

    // Note « points à vérifier » (JEP-403) : à part, échec ignoré (colonne
    // posée à la main, peut manquer).
    const note = (st.points_a_verifier ?? '').trim();
    if (note) {
      await supabase
        .from('recipe_steps')
        .update({ points_a_verifier: note } as never)
        .eq('id', (stepRow as { id: number }).id);
    }

    // Photos : déjà déposées sur le stockage par l'écran appelant — ce module
    // sert aussi côté serveur, il n'a pas à téléverser quoi que ce soit.
    const photos = (st.photos ?? []).filter((p) => p.url);
    if (photos.length) {
      const { error: photoErr } = await supabase.from('step_photos').insert(
        photos.map((p, pi) => ({
          step_id: (stepRow as { id: number }).id,
          url: p.url,
          original_url: p.original_url,
          order_index: pi,
          ai_retouched: p.ai_retouched,
        })) as never,
      );
      if (photoErr) throw photoErr;
    }

    const lignes = st.ingredients.filter((it) => (it.name || '').trim());
    if (!lignes.length) continue;

    // Groupe d'ingrédients face à l'étape : même `order_index`, même titre —
    // l'appariement du modèle (cf. en-tête).
    const { data: groupRow, error: groupErr } = await supabase
      .from('ingredient_groups')
      .insert({
        recipe_id: recipeId,
        name: titre || `Étape ${i + 1}`,
        order_index: order,
        // Repris de la recette source : c'est ce mode qui décide, à
        // l'ajustement, qu'une pâte à foncer suive la surface et un appareil
        // le volume (`scalingCoef`).
        scaling_mode: st.scaling_mode,
      } as never)
      .select('id')
      .single();
    if (groupErr || !groupRow) throw groupErr ?? new Error('Groupe refusé');

    const { error: ingErr } = await supabase.from('ingredients').insert(
      lignes.map((it, ii) => ({
        group_id: groupRow.id,
        name: fixOeufLigature(it.name.trim()),
        quantity: it.quantity,
        // Valeur de base, figée à la copie : c'est elle que multiplie tout
        // ajustement ultérieur. Sans elle, changer deux fois le coefficient
        // multiplierait deux fois — la dérive silencieuse que
        // `batch_ingredients.base_quantity` évite déjà côté fournée.
        base_quantity: it.base_quantity !== undefined ? it.base_quantity : numify(it.quantity),
        unit: it.unit,
        comment: it.comment,
        allergen: it.allergen,
        ref_id: it.ref_id,
        order_index: ii,
      })) as never,
    );
    if (ingErr) throw ingErr;
  }

  // Les ustensiles d'étape alimentent la liste globale de la recette (ceux qui
  // y manquent seulement, rien n'y est jamais retiré).
  await ajouterUstensilsGlobaux(
    supabase,
    recipeId,
    retenues.flatMap((st) => nettoyerUstensilsEtape(st.utensils)),
  );
}

// Mode d'ajustement choisi pour un composant à l'étape 3 (JEP-254, point 4) :
// posé sur la ligne du composant — qui le garde tant qu'il n'a pas de recette
// — ET sur les groupes d'ingrédients de ses étapes s'il en a déjà. C'est le
// `scaling_mode` des groupes que lit tout le calcul des quantités
// (`scalingCoef`, fournées comprises) : le composant n'en est que la mémoire.
// `null` rend la main à la recette d'origine pour les copies à venir, sans
// toucher aux groupes déjà écrits.
export async function setComponentScalingMode(
  supabase: Supabase,
  recipeId: string,
  componentId: number,
  mode: string | null,
) {
  const { error } = await supabase
    .from('recipe_project_components')
    .update({ scaling_mode: mode } as never)
    .eq('id', componentId);
  if (error) throw error;
  if (!mode) return;

  const { steps, groups } = await readLayout(supabase, recipeId);
  const indexes = new Set(steps.filter((s) => s.component_id === componentId).map((s) => s.order_index ?? -1));
  const groupIds = groups.filter((g) => indexes.has(g.order_index ?? -1)).map((g) => g.id);
  if (!groupIds.length) return;
  const { error: groupErr } = await supabase
    .from('ingredient_groups')
    .update({ scaling_mode: mode } as never)
    .in('id', groupIds);
  if (groupErr) throw groupErr;
}

// Redistribue les blocs d'`order_index` après un déplacement ou une
// suppression de composant : les étapes d'un projet doivent se lire dans
// l'ordre d'assemblage, du bas vers le haut. Les groupes suivent leurs
// étapes, sans quoi l'appariement se romprait au premier réordonnancement.
//
// Aucune contrainte d'unicité sur `order_index` : les mises à jour peuvent
// donc se faire ligne à ligne, sans passe intermédiaire pour éviter les
// collisions.
export async function resequenceProjectSteps(supabase: Supabase, recipeId: string, componentIds: number[]) {
  const { steps, groups } = await readLayout(supabase, recipeId);
  if (!steps.length) return;

  const groupByIndex = new Map<number, GroupRow>();
  groups.forEach((g) => groupByIndex.set(g.order_index ?? -1, g));

  const rang = new Map<number, number>();
  componentIds.forEach((id, i) => rang.set(id, i));

  // Les étapes sans composant (il n'y en a pas encore, mais l'assemblage
  // final en produira) sont rejetées à la fin, dans leur ordre courant.
  const ordonnees = [...steps].sort((a, b) => {
    const ra = a.component_id != null ? (rang.get(a.component_id) ?? componentIds.length) : componentIds.length;
    const rb = b.component_id != null ? (rang.get(b.component_id) ?? componentIds.length) : componentIds.length;
    if (ra !== rb) return ra - rb;
    return (a.order_index ?? 0) - (b.order_index ?? 0);
  });

  let courant = -1;
  let dansLeBloc = 0;
  for (const s of ordonnees) {
    const r = s.component_id != null ? (rang.get(s.component_id) ?? componentIds.length) : componentIds.length;
    if (r !== courant) {
      courant = r;
      dansLeBloc = 0;
    }
    const cible = r * BLOCK + dansLeBloc;
    dansLeBloc++;
    if (cible === s.order_index) continue;

    const groupe = groupByIndex.get(s.order_index ?? -1);
    const { error } = await supabase
      .from('recipe_steps')
      .update({ order_index: cible, step_number: cible + 1 } as never)
      .eq('id', s.id);
    if (error) throw error;
    if (groupe) {
      const { error: gErr } = await supabase.from('ingredient_groups').update({ order_index: cible } as never).eq('id', groupe.id);
      if (gErr) throw gErr;
    }
  }
}

// ── Quantités ─────────────────────────────────────────────────────────────

// Applique un coefficient à toutes les lignes recalculables d'un composant.
//
// La quantité est TOUJOURS recalculée depuis `base_quantity`, jamais depuis la
// quantité affichée : sinon changer deux fois le coefficient multiplierait
// deux fois. C'est exactement ce que fait `rescaleBatchIngredients` sur une
// fournée, et pour la même raison.
//
// Le coefficient effectif d'une ligne dépend du `scaling_mode` de son groupe
// (`scalingCoef`) : « aucun » fige la quantité, « fonçage » suit la surface,
// le reste suit le volume. Ignorer ce mode remettrait à l'échelle du sel et
// de la gélatine comme de la crème.
export async function applyComponentScale(
  supabase: Supabase,
  lines: {
    id: number;
    quantity?: string | null;
    baseQuantity: number | null;
    scalingMode: string | null;
    unit?: string | null;
    quantityManual?: boolean;
  }[],
  factor: number,
  moldCoefs: { surface: number; volume: number } | null,
  coefPourMode: (mode: string | null, factor: number, moldCoefs: { surface: number; volume: number } | null) => number,
  texte: (base: number | null, coef: number, unit?: string | null) => string | null,
  // Lignes retouchées à la main que le membre a choisi de ne PAS recalculer
  // (JEP-403) : elles gardent leur quantité, leur base et leur drapeau.
  ignorer: ReadonlySet<number> = new Set(),
) {
  for (const l of lines) {
    if (ignorer.has(l.id)) continue;
    // Ligne sans base (retouchée à la main, ou préparation copiée avant que
    // `base_quantity` soit écrite) : on en prend la quantité affichée comme base — sans quoi « Appliquer » enregistrait le
    // coefficient sans rien changer, en silence. La ligne suit ensuite les
    // ajustements globaux. Ligne non chiffrée (« 1 pincée ») : laissée telle quelle.
    const base = baseDeLigne(l);
    if (base == null) continue;
    const coef = coefPourMode(l.scalingMode, factor, moldCoefs);
    const q = texte(base, coef, l.unit);
    // Une ligne marquée manuelle que le membre inclut redevient une ligne
    // ordinaire. Le drapeau n'est écrit que si elle le portait : la colonne
    // existe alors forcément (migration pas jouée = jamais de drapeau).
    const maj: Record<string, unknown> = { quantity: q, base_quantity: base };
    if (l.quantityManual) maj.quantity_manual = false;
    const { error } = await supabase
      .from('ingredients')
      .update(maj as never)
      .eq('id', l.id);
    if (error) throw error;
  }
}

// Modification d'UNE ligne à la main (spec §6.3) : les autres ne bougent pas,
// et cette ligne sort du recalcul global. Depuis JEP-403 la quantité de BASE est
// conservée (on veut garder l'origine sous les yeux) et la ligne est marquée par
// `quantity_manual` ; `applyComponentScale` ne la touche que si le membre
// l'inclut explicitement. Sans le marquage, le prochain changement de
// coefficient écraserait silencieusement la valeur voulue.
//
// `baseSiAbsente` : origine à enregistrer quand la ligne n'en a pas encore (une
// préparation jamais ajustée : la quantité d'avant la retouche EST l'origine).
//
// Colonne `quantity_manual` absente (migration pas jouée) : repli sur l'ancien
// mécanisme, base effacée — rien ne casse.
export async function setLineQuantity(
  supabase: Supabase,
  lineId: number,
  quantity: string | null,
  baseSiAbsente: number | null = null,
) {
  const q = quantity && quantity.trim() ? quantity.trim() : null;
  const maj: Record<string, unknown> = { quantity: q, quantity_manual: true };
  if (baseSiAbsente != null) maj.base_quantity = baseSiAbsente;
  const avecDrapeau = await supabase.from('ingredients').update(maj as never).eq('id', lineId);
  if (!avecDrapeau.error) return;
  const { error } = await supabase
    .from('ingredients')
    .update({ quantity: q, base_quantity: null } as never)
    .eq('id', lineId);
  if (error) throw error;
}

// Applique un coefficient RELATIF à TOUTES les lignes chiffrées d'une
// préparation, retouchées à la main ou non : quantité × coefficient. Le geste du
// retour de fournée (« Modifier les quantités avec ce coefficient ») : le
// coefficient a été calculé sur les quantités ACTUELLES, il s'applique donc à
// elles, pas à la quantité d'origine. Une ligne sans quantité d'origine (retouchée
// à la main) en reçoit une, déduite du facteur précédent, de sorte qu'elle suive
// désormais les ajustements globaux comme les autres. Les lignes non chiffrées
// (« 1 pincée ») sont laissées telles quelles.
export async function scaleAllLines(
  supabase: Supabase,
  lines: { id: number; quantity: string | null; baseQuantity: number | null; unit?: string | null }[],
  coef: number,
  facteurAvant: number,
  texte: (base: number | null, coef: number, unit?: string | null) => string | null,
) {
  const avant = facteurAvant > 0 ? facteurAvant : 1;
  for (const l of lines) {
    const actuelle = parseFloat(String(l.quantity ?? '').replace(',', '.'));
    if (!isFinite(actuelle)) continue;
    const q = texte(actuelle, coef, l.unit);
    const base = l.baseQuantity ?? actuelle / avant;
    const { error } = await supabase
      .from('ingredients')
      .update({ quantity: q, base_quantity: base } as never)
      .eq('id', l.id);
    if (error) throw error;
  }
}

// ── Assemblage final (spec §8.3) ──────────────────────────────────────────
//
// « Une section d'assemblage final est ajoutée, reprenant l'ordre des
// composants. » Une étape ordinaire, sans `component_id`, positionnée après
// tous les blocs de composants (`resequenceProjectSteps` place déjà les
// étapes sans composant en dernier) — rien de plus à inventer côté moteur de
// fournée, qui la lit comme n'importe quelle étape.
//
// Écrite à la validation, jamais avant : avant l'étape 6 la structure peut
// encore bouger, une section d'assemblage prématurée listerait des
// composants qui n'existent plus. Idempotente : une revalidation (après un
// retour en brouillon) remplace l'assemblage précédent plutôt que d'en
// empiler un second.
export async function writeAssemblyStep(
  supabase: Supabase,
  recipeId: string,
  components: { name: string; role: string | null }[],
) {
  // Toute étape sans composant est, par construction, un assemblage d'une
  // validation précédente (`writeComponentContent` pose toujours un
  // `component_id` non nul) : on la retire avant d'écrire la nouvelle.
  const { data: anciennes, error: selErr } = await supabase
    .from('recipe_steps')
    .select('id')
    .eq('recipe_id', recipeId)
    .is('component_id', null);
  if (selErr) throw selErr;
  if (anciennes?.length) {
    const { error } = await supabase.from('recipe_steps').delete().in('id', anciennes.map((s) => s.id));
    if (error) throw error;
  }

  // Le membre a écrit sa propre étape d'assemblage (JEP-403) : la section
  // automatique ferait doublon.
  if (components.some((c) => c.role === ROLE_ASSEMBLAGE)) return;

  const description = components.map((c, i) => `${i + 1}. ${c.name}${c.role ? ` (${c.role})` : ''}`).join('\n');
  const order = components.length * BLOCK;
  const { error } = await supabase.from('recipe_steps').insert({
    recipe_id: recipeId,
    component_id: null,
    step_number: order + 1,
    order_index: order,
    title: 'Assemblage',
    description: `Dans l’ordre, du bas vers le haut :\n${description}`,
  } as never);
  if (error) throw error;
}

// Validation d'un projet (§8) : section d'assemblage final, puis passage à
// `ready`. Appelée par la page projet — les blocages
// (`projectValidationBlockers`) sont vérifiés par l'appelant, à l'affichage
// comme avant l'appel. `status` ne bouge pas : la validation rend le projet
// utilisable comme une recette (§8.2), elle ne la publie pas.
// `fourneesRetenues` (JEP-430) : fournées d'essai que le membre envoie dans la
// recette — leur marque d'essai (`batches.essai_projet`) est levée, elles
// deviennent des fournées ordinaires de la fiche. Les autres restent des essais,
// visibles sur la page du projet seulement. Colonne absente (migration pas
// jouée) : rien à lever, la validation passe quand même.
// Les fournées levées portent aussi `essai_leve_a_validation` (colonne posée
// par `psql`) : c'est ce qui permet à « Rouvrir le projet » de les rendre aux
// essais, et à elles seules. Colonne absente : on lève sans la marque.
export async function validateProject(
  supabase: Supabase,
  recipeId: string,
  components: { name: string; role: string | null }[],
  fourneesRetenues: number[] = [],
) {
  await writeAssemblyStep(supabase, recipeId, components);
  const { error } = await supabase.from('recipes').update({ project_stage: 'ready' } as never).eq('id', recipeId);
  if (error) throw error;
  if (!fourneesRetenues.length) return;
  const lever = (valeurs: Record<string, boolean>) =>
    supabase.from('batches').update(valeurs as never).eq('recipe_id', recipeId).in('id', fourneesRetenues);
  let { error: bErr } = await lever({ essai_projet: false, essai_leve_a_validation: true });
  if (bErr && /essai_leve_a_validation/.test(bErr.message)) ({ error: bErr } = await lever({ essai_projet: false }));
  if (bErr && !/essai_projet/.test(bErr.message)) throw bErr;
}

// Fournées que « Rouvrir le projet » rendra aux essais : celles levées à la
// dernière validation. `null` = inconnu (colonne absente ou lecture en échec).
export async function compterFourneesLevees(supabase: Supabase, recipeId: string): Promise<number | null> {
  const { count, error } = await supabase
    .from('batches')
    .select('id', { count: 'exact', head: true })
    .eq('recipe_id', recipeId)
    .eq('essai_leve_a_validation' as never, true as never);
  return error ? null : (count ?? 0);
}

// « Rouvrir le projet » : défait la validation. Le projet repasse en cours
// (`ready` → `wizard`) — seulement s'il est encore `ready` et ni publié ni en
// modération (filtres posés sur l'écriture même : deux onglets ne peuvent pas
// rouvrir une recette publiée entre-temps). Puis les fournées envoyées dans la
// recette à la validation redeviennent des essais. La section d'assemblage reste
// en place : la prochaine validation la remplace (`writeAssemblyStep`).
// Les fournées lancées depuis la fiche APRÈS la validation restent ordinaires :
// elles ont été faites sur la recette validée.
export async function rouvrirProjet(supabase: Supabase, recipeId: string) {
  const { data, error } = await supabase
    .from('recipes')
    .update({ project_stage: 'wizard' } as never)
    .eq('id', recipeId)
    .eq('kind' as never, 'project' as never)
    .eq('project_stage' as never, 'ready' as never)
    .in('status', ['draft', 'rejected'])
    .select('id');
  if (error) throw error;
  if (!data?.length) {
    throw new Error('ce projet ne peut plus être rouvert (publié, en modération, dissous ou déjà rouvert). Rechargez la page.');
  }
  const { error: bErr } = await supabase
    .from('batches')
    .update({ essai_projet: true, essai_leve_a_validation: false } as never)
    .eq('recipe_id', recipeId)
    .eq('essai_leve_a_validation' as never, true as never);
  if (bErr && !/essai_leve_a_validation|essai_projet/.test(bErr.message)) {
    throw new Error(
      `le projet est rouvert, mais ses fournées n’ont pas pu redevenir des essais (${bErr.message}). Elles restent des fournées ordinaires.`,
    );
  }
}

// Ustensiles d'une préparation copiée d'une recette existante : mémorisés sur
// la préparation (`recipe_project_components.utensils`), puis ajoutés à la
// liste globale de la recette (`recipe_utensils`) sans doublon — rien n'y est
// jamais retiré, les ajouts faits à la main restent intacts. Tolère l'absence
// de la colonne `utensils` (migration pas encore jouée) : la liste globale est
// complétée quand même.
export async function attachComponentUtensils(
  supabase: Supabase,
  recipeId: string,
  componentId: number,
  utensils: ComponentUtensil[],
) {
  const { error: cErr } = await supabase
    .from('recipe_project_components')
    .update({ utensils } as never)
    .eq('id', componentId);
  if (cErr && !/utensils/.test(cErr.message)) throw cErr;
  await ajouterUstensilsGlobaux(supabase, recipeId, utensils);
}

// Ajoute à la liste globale de la recette (`recipe_utensils`) les ustensiles
// qui y manquent — même nom normalisé ou même référentiel. Rien n'est retiré.
export async function ajouterUstensilsGlobaux(
  supabase: Supabase,
  recipeId: string,
  utensils: ComponentUtensil[],
) {
  if (!utensils.length) return;

  const { data, error } = await supabase
    .from('recipe_utensils')
    .select('name, ref_id, order_index')
    .eq('recipe_id', recipeId);
  if (error) throw error;
  const existants = (data ?? []) as { name: string; ref_id: number | null; order_index: number | null }[];
  const ajouts = utensilsToAdd(existants, utensils);
  if (!ajouts.length) return;
  const base = existants.reduce((m, u) => Math.max(m, u.order_index ?? 0), 0);
  const { error: iErr } = await supabase.from('recipe_utensils').insert(
    ajouts.map((u, i) => ({
      recipe_id: recipeId,
      name: u.name,
      ref_id: u.ref_id,
      comment: u.comment,
      order_index: base + i + 1,
    })) as never,
  );
  if (iErr) throw iErr;
}

// Retire la recette d'une préparation : efface son contenu (étapes et
// ingrédients, via `clearComponentContent` — jamais un simple delete, cf. ses
// commentaires), oublie la source et ses ustensiles mémorisés, et la repasse
// « À résoudre ». Partagé par « Réinitialiser » (fenêtre de résolution) et
// « Retirer la recette » (listes de préparations). Les ustensiles déjà ajoutés
// à la liste globale de la recette y restent (rien n'y est jamais retiré).
export async function resetComponent(supabase: Supabase, recipeId: string, componentId: number) {
  await clearComponentContent(supabase, recipeId, componentId);
  const base = {
    resolved: false,
    source_kind: 'manual',
    source_recipe_id: null,
    source_author_id: null,
    source_title: null,
    source_author_name: null,
  };
  let { error } = await supabase
    .from('recipe_project_components')
    .update({ ...base, utensils: [] } as never)
    .eq('id', componentId);
  // Colonne `utensils` absente (migration pas jouée) : on réécrit sans elle.
  if (error && /utensils/.test(error.message)) {
    ({ error } = await supabase.from('recipe_project_components').update(base as never).eq('id', componentId));
  }
  if (error) throw error;
}

// Empreinte des étapes d'une préparation TELLES QU'ENREGISTRÉES (JEP-403) :
// relue en base après l'écriture, pour qu'elle soit exactement celle que la
// page calcule (`empreinteEtapes` sur `recipe_steps`), sans dépendre des
// normalisations faites à l'écriture. Sert à garder « Étapes relues » après
// une modification, quand le membre le demande.
export async function cleEtapesComposant(supabase: Supabase, recipeId: string, componentId: number): Promise<string> {
  const { data, error } = await supabase
    .from('recipe_steps')
    .select('order_index, title, description, sous_etapes, prep_time, cook_time, wait_time, cook_temp, tips, day_offset')
    .eq('recipe_id', recipeId)
    .eq('component_id', componentId)
    .order('order_index', { ascending: true });
  if (error) throw error;
  return empreinteEtapes((data ?? []) as unknown as Parameters<typeof empreinteEtapes>[0]);
}
