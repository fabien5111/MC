// Mode projet — revue MOF : lecture du projet à relire et enregistrement de la
// dernière revue. Server-only (lib/supabase/server). Logique pure :
// lib/projet-revue.ts.
//
// Tout passe par la session du membre (RLS) : le projet n'est lisible que par
// son propriétaire, et `recipe_projects` (où la revue est gardée) aussi.
import { createClient } from '@/lib/supabase/server';
import { normSearch } from '@/lib/text-search';
import {
  mouleEnTexte,
  refEtape,
  type EssaiRevue,
  type EtapeRevue,
  type ProjetRevue,
  type RevueEnregistree,
} from '@/lib/projet-revue';

type Supa = Awaited<ReturnType<typeof createClient>>;

/**
 * Le projet tel qu'il est relu par le chef, ou `null` s'il est introuvable,
 * hors périmètre RLS ou si ce n'est pas un projet EN COURS (`wizard`).
 */
export async function lireProjetPourRevue(recipeId: string, supabase?: Supa): Promise<ProjetRevue | null> {
  const db = supabase ?? (await createClient());
  const [recipeRes, projectRes, componentsRes, stepsRes, groupsRes] = await Promise.all([
    db
      .from('recipes')
      .select('id, title, kind, project_stage, measure_type, servings, yield_qty, yield_desc, description, mold_dims, mold_types(name, forme)')
      .eq('id', recipeId)
      .maybeSingle(),
    db.from('recipe_projects').select('intent').eq('recipe_id', recipeId).maybeSingle(),
    db.from('recipe_project_components').select('id, name, role, position').eq('recipe_id', recipeId).order('position'),
    db
      .from('recipe_steps')
      .select('id, order_index, title, description, sous_etapes, prep_time, cook_time, wait_time, cook_temp, tips, day_offset, component_id')
      .eq('recipe_id', recipeId),
    db.from('ingredient_groups').select('id, order_index').eq('recipe_id', recipeId),
  ]);
  for (const [nom, r] of [
    ['recette', recipeRes],
    ['composants', componentsRes],
    ['étapes', stepsRes],
    ['groupes', groupsRes],
  ] as const) {
    if (r.error) {
      console.error(`lireProjetPourRevue (${nom}):`, r.error.message);
      return null;
    }
  }
  const recipe = recipeRes.data as unknown as {
    title: string;
    kind: string | null;
    project_stage: string | null;
    measure_type: string | null;
    servings: number | null;
    yield_qty: string | null;
    yield_desc: string | null;
    description: string | null;
    mold_dims: unknown;
    mold_types: { name: string | null; forme: string | null } | null;
  } | null;
  if (!recipe || recipe.kind !== 'project' || recipe.project_stage !== 'wizard') return null;

  type StepRow = {
    id: number;
    order_index: number | null;
    title: string | null;
    description: string | null;
    sous_etapes: unknown;
    prep_time: number | null;
    cook_time: number | null;
    wait_time: number | null;
    cook_temp: number | null;
    tips: string | null;
    day_offset: number | null;
    component_id: number | null;
  };
  const steps = ((stepsRes.data ?? []) as unknown as StepRow[]).sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
  const groups = (groupsRes.data ?? []) as { id: number; order_index: number | null }[];

  // Ingrédients : appariés à l'étape par `order_index` du groupe (cf. lib/projects-write.ts).
  type IngRow = { group_id: number | null; name: string; quantity: string | null; unit: string | null; comment: string | null; order_index: number | null };
  const ingParGroupe = new Map<number, IngRow[]>();
  if (groups.length) {
    const { data, error } = await db
      .from('ingredients')
      .select('group_id, name, quantity, unit, comment, order_index')
      .in('group_id', groups.map((g) => g.id));
    if (error) {
      console.error('lireProjetPourRevue (ingrédients):', error.message);
      return null;
    }
    for (const it of ((data ?? []) as unknown as IngRow[]).sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))) {
      if (it.group_id == null) continue;
      const l = ingParGroupe.get(it.group_id) ?? [];
      l.push(it);
      ingParGroupe.set(it.group_id, l);
    }
  }
  const groupeParOrdre = new Map(groups.map((g) => [g.order_index ?? -1, g.id]));

  const versEtape = (s: StepRow, ref: string): EtapeRevue => {
    const gid = groupeParOrdre.get(s.order_index ?? -1);
    return {
      id: s.id,
      ref,
      titre: s.title,
      description: s.description,
      sousEtapes: Array.isArray(s.sous_etapes) ? s.sous_etapes.filter((x): x is string => typeof x === 'string' && !!x.trim()) : [],
      jour: s.day_offset,
      preparation: s.prep_time,
      cuisson: s.cook_time,
      repos: s.wait_time,
      temperature: s.cook_temp,
      conseils: s.tips,
      ingredients: (gid != null ? (ingParGroupe.get(gid) ?? []) : []).map((it) => ({
        nom: it.name,
        quantite: it.quantity,
        unite: it.unit,
        commentaire: it.comment,
      })),
    };
  };

  const composants = (componentsRes.data ?? []) as { id: number; name: string; role: string | null }[];
  const preparations = composants.map((c, i) => ({
    nom: c.name,
    role: c.role,
    etapes: steps.filter((s) => s.component_id === c.id).map((s, k) => versEtape(s, refEtape(i, k))),
  }));
  const connus = new Set(composants.map((c) => c.id));
  const assemblage = steps
    .filter((s) => s.component_id == null || !connus.has(s.component_id))
    .map((s, k) => versEtape(s, refEtape(null, k)));

  const format =
    recipe.measure_type === 'mold'
      ? [recipe.mold_types?.name, recipe.yield_desc].filter(Boolean).join(' — ') || null
      : recipe.yield_desc || (recipe.yield_qty ? `${recipe.yield_qty}` : null);

  const exemplaires = Number.parseInt(String(recipe.yield_qty ?? ''), 10);
  const moule =
    recipe.measure_type === 'mold'
      ? mouleEnTexte({
          nom: recipe.mold_types?.name ?? null,
          forme: recipe.mold_types?.forme ?? null,
          dims: recipe.mold_dims,
          exemplaires: Number.isFinite(exemplaires) ? exemplaires : null,
        })
      : null;

  // Repère actuel de chaque étape, pour rattacher les constats des essais.
  const refParId = new Map<number, string>();
  const refParTitre = new Map<string, string>();
  for (const e of [...preparations.flatMap((p) => p.etapes), ...assemblage]) {
    refParId.set(e.id, e.ref);
    const t = normSearch(e.titre ?? '');
    if (t && !refParTitre.has(t)) refParTitre.set(t, e.ref);
  }
  const essais = await lireEssais(db, recipeId, refParId, refParTitre);

  return {
    titre: recipe.title,
    intention: (projectRes.data as { intent: string | null } | null)?.intent ?? null,
    format,
    moule,
    parts: recipe.servings,
    essais,
    description: recipe.description,
    preparations,
    assemblage,
  };
}

/** Nombre de fournées d'essai lues : les plus récentes suffisent au chef. */
const ESSAIS_MAX = 3;

/**
 * Fournées d'essai du projet (`batches.recipe_id` = le projet), la plus récente
 * d'abord, avec leurs constats : bilan, verdict, commentaires d'étape et de
 * sous-étape, « quantité obtenue », quantités réelles. Best-effort : une
 * lecture en échec rend une liste vide, la relecture se fait sans les essais.
 * `select('*')` : `ecart_produit_g` et `essai_projet` sont posées par `psql`.
 */
async function lireEssais(
  db: Supa,
  recipeId: string,
  refParId: Map<number, string>,
  refParTitre: Map<string, string>,
): Promise<EssaiRevue[]> {
  try {
    const { data: lots, error } = await db
      .from('batches')
      .select('*')
      .eq('recipe_id', recipeId)
      .order('planned_date', { ascending: false, nullsFirst: false })
      .order('id', { ascending: false })
      .limit(10);
    if (error || !lots?.length) return [];
    type Lot = { id: number; planned_date: string | null; status: string; trial_verdict: string | null; commentaire_global: string | null };
    const retenus = lots as unknown as Lot[];
    const ids = retenus.map((l) => l.id);
    const { data: etapes, error: e2 } = await db.from('batch_steps').select('*').in('batch_id', ids);
    if (e2) return [];
    type Etape = { id: number; batch_id: number; order_index: number; title: string | null; commentaire: string | null; source_step_id: number | null; ecart_produit_g?: number | null };
    const listeEtapes = ((etapes ?? []) as unknown as Etape[]).sort((a, b) => Number(a.order_index) - Number(b.order_index));
    const idsEtapes = listeEtapes.map((e) => e.id);
    const [sous, ings] = idsEtapes.length
      ? await Promise.all([
          db.from('batch_substeps').select('batch_step_id, texte, commentaire, order_index').in('batch_step_id', idsEtapes),
          db
            .from('batch_ingredients')
            .select('batch_step_id, name, quantity, real_quantity, unit, commentaire, removed, order_index')
            .in('batch_step_id', idsEtapes),
        ])
      : [{ data: [] }, { data: [] }];
    type Sous = { batch_step_id: number; texte: string; commentaire: string | null; order_index: number };
    type Ing = { batch_step_id: number | null; name: string; quantity: number | null; real_quantity: number | null; unit: string | null; commentaire: string | null; removed: boolean; order_index: number };
    const sousParEtape = new Map<number, Sous[]>();
    for (const x of ((sous.data ?? []) as Sous[]).sort((a, b) => a.order_index - b.order_index)) {
      if (!x.commentaire?.trim()) continue;
      sousParEtape.set(x.batch_step_id, [...(sousParEtape.get(x.batch_step_id) ?? []), x]);
    }
    const ingParEtape = new Map<number, Ing[]>();
    for (const x of ((ings.data ?? []) as Ing[]).sort((a, b) => a.order_index - b.order_index)) {
      if (x.batch_step_id == null || x.removed) continue;
      const ecart = x.real_quantity != null && x.quantity != null && x.real_quantity !== x.quantity;
      if (!ecart && !x.commentaire?.trim()) continue;
      ingParEtape.set(x.batch_step_id, [...(ingParEtape.get(x.batch_step_id) ?? []), x]);
    }
    return retenus
      .map((l) => ({
        date: l.planned_date,
        statut: l.status,
        verdict: l.trial_verdict,
        commentaireGlobal: l.commentaire_global,
        etapes: listeEtapes
          .filter((e) => e.batch_id === l.id)
          .map((e) => ({
            ref: (e.source_step_id != null ? refParId.get(e.source_step_id) : undefined) ?? refParTitre.get(normSearch(e.title ?? '')) ?? null,
            titre: e.title,
            commentaire: e.commentaire,
            ecartG: typeof e.ecart_produit_g === 'number' ? e.ecart_produit_g : null,
            sousEtapes: (sousParEtape.get(e.id) ?? []).map((x) => ({ texte: x.texte, commentaire: x.commentaire ?? '' })),
            ingredients: (ingParEtape.get(e.id) ?? []).map((x) => ({
              nom: x.name,
              prevu: x.quantity,
              reel: x.real_quantity,
              unite: x.unit,
              commentaire: x.commentaire,
            })),
          })),
      }))
      .filter((e) => e.commentaireGlobal?.trim() || e.verdict || e.etapes.some((x) => x.commentaire?.trim() || x.ecartG || x.sousEtapes.length || x.ingredients.length))
      .slice(0, ESSAIS_MAX);
  } catch (e) {
    console.warn('lireEssais :', e instanceof Error ? e.message : e);
    return [];
  }
}

/**
 * Garde la revue sur le projet (`recipe_projects.derniere_revue`, jsonb posé
 * par `psql`). Colonne absente ou écriture refusée : `false`, sans erreur —
 * la revue reste affichée pour la visite en cours, elle ne sera simplement
 * pas relue au prochain chargement.
 */
export async function enregistrerRevue(recipeId: string, revue: RevueEnregistree, supabase?: Supa): Promise<boolean> {
  const db = supabase ?? (await createClient());
  const { error } = await db
    .from('recipe_projects')
    .update({ derniere_revue: revue } as never)
    .eq('recipe_id', recipeId);
  if (error) console.warn('enregistrerRevue :', error.message);
  return !error;
}
