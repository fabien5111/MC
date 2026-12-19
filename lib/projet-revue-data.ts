// Mode projet — revue MOF : lecture du projet à relire et enregistrement de la
// dernière revue. Server-only (lib/supabase/server). Logique pure :
// lib/projet-revue.ts.
//
// Tout passe par la session du membre (RLS) : le projet n'est lisible que par
// son propriétaire, et `recipe_projects` (où la revue est gardée) aussi.
import { createClient } from '@/lib/supabase/server';
import {
  refEtape,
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
      .select('id, title, kind, project_stage, measure_type, servings, yield_qty, yield_desc, description, mold_types(name)')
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
    mold_types: { name: string | null } | null;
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

  return {
    titre: recipe.title,
    intention: (projectRes.data as { intent: string | null } | null)?.intent ?? null,
    format,
    parts: recipe.servings,
    description: recipe.description,
    preparations,
    assemblage,
  };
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
