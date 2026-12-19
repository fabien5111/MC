import { StockageEnLigneProvider } from '@/components/stockage/StockageEnLigneProvider';
import { stockageEnLigne } from '@/lib/stockage-en-ligne-data';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { canAccess } from '@/lib/entitlements';
import { DROIT_A_RACHETER, estListeARacheter } from '@/lib/a-racheter';
import { getEntitlements, checkQuota } from '@/lib/entitlements-data';
import { CLE_CREDITS_IA } from '@/lib/credits-ia';
import { getMoldTypes } from '@/lib/admin';
import { getBatch, getUnits, getShoppingLists } from '@/lib/profile';
import { getIngredientConversions, getIngredientDensities, getAllergensWithPicto, getIngredientRefsList } from '@/lib/recipes';
import { getIngredientRefAllergens } from '@/lib/imports';
import { getMyRecipeReview, recetteEstProjetEnCours } from '@/lib/reviews-data';
import { getVisibleHelpBlocks } from '@/lib/help';
import { createClient } from '@/lib/supabase/server';
import { estFourneeEssai, isProjectDraft } from '@/lib/projects';
import { changementConseil, lireConseils, rattacherConseils, type PointsFournee } from '@/lib/projet-revue';
import { getRemarques } from '@/lib/batch-lecons-data';
import { getPhotosFournee } from '@/lib/batch-photos-data';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { MobileNav } from '@/components/MobileNav';
import { BatchView } from '@/components/batch/BatchView';

type Params = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lecture?: string; mode?: string }>;
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const batch = Number.isFinite(Number(id)) ? await getBatch(Number(id)) : null;
  return { title: batch ? `${batch.recipe_title || 'Fournée'} | Je pâtisse !` : 'Fournée | Je pâtisse !' };
}

// Recette de base : accessibilité + photos, lues en direct (jamais copiées,
// cf. CLAUDE.md « Fournées »). Sélection étroite, dédiée à cette page —
// distincte de `getRecipeFull` (pas de jointures inutiles ici : ingrédients,
// tags... déjà copiés sur la fournée).
type BaseRecipeInfo = {
  id: string;
  updatedAt: string | null;
  heroImageUrl: string | null;
  heroImageAiRetouched: boolean;
  stepPhotosBySourceStepId: Record<number, { url: string; ai_retouched: boolean }[]>;
  // « Points à vérifier » des étapes du projet (JEP-403) et conseils du chef IA
  // à toque pleine (19/12/2026), lus en direct comme les photos : seulement pour
  // l'essai d'un projet en cours, `{}` sinon.
  pointsAVerifierBySourceStepId: Record<number, PointsFournee>;
  // Auteur de la recette de base — pour le lien « Voir la recette d'origine »
  // + signature affichés sur la fournée (même pattern que la fiche recette :
  // repli sur `author_id` si l'auteur n'a pas encore choisi de pseudo).
  authorId: string | null;
  author: { username: string | null; fullName: string | null; avatarUrl: string | null } | null;
};

// Notes « points à vérifier » et conseils du chef IA d'un projet, par étape du
// projet. Lectures À PART et best-effort : `points_a_verifier` et
// `conseils_chef` sont posées à la main (psql) — nommées dans la sélection
// principale, leur absence ferait échouer toute la recette de base.
async function getPointsAVerifier(recipeId: string): Promise<Record<number, PointsFournee>> {
  const supabase = await createClient();
  const [etapesRes, notesRes, projetRes, compsRes] = await Promise.all([
    supabase.from('recipe_steps').select('id, title, component_id' as never).eq('recipe_id', recipeId),
    supabase.from('recipe_steps').select('id, points_a_verifier' as never).eq('recipe_id', recipeId),
    supabase.from('recipe_projects').select('*').eq('recipe_id', recipeId).maybeSingle(),
    supabase.from('recipe_project_components').select('id, name').eq('recipe_id', recipeId),
  ]);
  const out: Record<number, PointsFournee> = {};
  const de = (id: number) => (out[id] ??= { note: null, conseils: [] });
  if (!notesRes.error && notesRes.data) {
    for (const n of notesRes.data as unknown as { id: number; points_a_verifier: string | null }[]) {
      const texte = (n.points_a_verifier ?? '').trim();
      if (texte) de(n.id).note = texte;
    }
  }
  const conseils = lireConseils((projetRes.data as { conseils_chef?: unknown } | null)?.conseils_chef).filter((c) => c.actif);
  if (conseils.length && !etapesRes.error && etapesRes.data) {
    const noms = new Map(((compsRes.data ?? []) as { id: number; name: string }[]).map((c) => [c.id, c.name]));
    const etapes = (etapesRes.data as unknown as { id: number; title: string | null; component_id: number | null }[]).map((e) => ({
      id: e.id,
      preparation: e.component_id != null ? noms.get(e.component_id) ?? null : null,
      titre: e.title,
    }));
    for (const [id, liste] of rattacherConseils(conseils, etapes).parEtape) {
      de(id).conseils = liste.map((c) => ({ numero: c.numero, changement: changementConseil(c), raison: c.raison }));
    }
  }
  return out;
}

async function getBaseRecipeInfo(recipeId: string | null): Promise<BaseRecipeInfo | null> {
  if (!recipeId) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('recipes')
    .select(
      'id, kind, project_stage, updated_at, hero_image_url, hero_image_ai_retouched, author_id, profiles!recipes_author_id_fkey(username, full_name, avatar_url), recipe_steps(id, step_photos(url, ai_retouched, order_index))',
    )
    .eq('id', recipeId)
    .maybeSingle();
  if (error) console.error('getBaseRecipeInfo:', error.message);
  if (!data) return null;
  const stepPhotosBySourceStepId: Record<number, { url: string; ai_retouched: boolean }[]> = {};
  (data.recipe_steps || []).forEach((s: { id: number; step_photos: { url: string; ai_retouched: boolean; order_index: number | null }[] }) => {
    stepPhotosBySourceStepId[s.id] = [...(s.step_photos || [])]
      .sort((a, b) => (a.order_index || 0) - (b.order_index || 0))
      .map((p) => ({ url: p.url, ai_retouched: p.ai_retouched }));
  });
  const pointsAVerifierBySourceStepId = isProjectDraft(data as { kind?: string | null; project_stage?: string | null }) ? await getPointsAVerifier(recipeId) : {};
  const profile = data.profiles as unknown as { username: string | null; full_name: string | null; avatar_url: string | null } | null;
  return {
    id: data.id,
    updatedAt: data.updated_at,
    heroImageUrl: data.hero_image_url,
    heroImageAiRetouched: data.hero_image_ai_retouched,
    stepPhotosBySourceStepId,
    pointsAVerifierBySourceStepId,
    authorId: data.author_id,
    author: profile ? { username: profile.username, fullName: profile.full_name, avatarUrl: profile.avatar_url } : null,
  };
}

export default async function FourneePage({ params, searchParams }: Params) {
  const { id } = await params;
  const { lecture, mode } = await searchParams;
  const user = await requireUser(`/fournee/${id}`);

  const batchId = Number(id);
  const batch = Number.isFinite(batchId) ? await getBatch(batchId) : null;
  if (!batch) notFound();

  const [units, conversions, ingredientDensities, shoppingListsRaw, baseRecipe, allergenRefs, myReview, entitlements, essaiProjet, ingredientRefs, refAllergens, moldTypes, helpBlocks, remarques, photosFournee] =
    await Promise.all([
      getUnits(),
      getIngredientConversions(),
      getIngredientDensities(),
      getShoppingLists(batch.user_id!),
      getBaseRecipeInfo(batch.recipe_id),
      getAllergensWithPicto(),
      batch.recipe_id ? getMyRecipeReview(batch.recipe_id, batch.user_id!) : Promise.resolve(null),
      getEntitlements(user.id),
      recetteEstProjetEnCours(batch.recipe_id),
      getIngredientRefsList(),
      getIngredientRefAllergens(),
      getMoldTypes(),
      // Aide (JEP-373) : aucune sur une fournée close ou en lecture seule.
      batch.status === 'planifiee' && lecture !== '1' ? getVisibleHelpBlocks('fournee', user.id) : Promise.resolve([]),
      // « La dernière fois » (JEP-381) : fournée source (« Refaire »), sinon
      // dernière fournée terminée du membre sur la même recette.
      // et choix « garder / écarter » du membre sur cette recette.
      // Fournée d'essai d'un projet : les autres essais comptent ; fournée
      // ordinaire : ils sont écartés (JEP-430).
      getRemarques({
        userId: batch.user_id!,
        recipeId: batch.recipe_id,
        excludeId: batch.id,
        sourcePlanId: batch.source_plan_id,
        essais: estFourneeEssai(batch, false),
      }),
      // Photos de réalisation (JEP-382) : journal privé, RLS propriétaire.
      getPhotosFournee(batch.id),
    ]);
  // Droits d'abonnement (§4 « Lancer une fournée ») : calculés une fois ici,
  // jamais recalculés plus bas dans l'arbre de composants.
  const droits = {
    remplacementIngredient: canAccess(entitlements, 'remplacement_ingredient_par_recette'),
    notesPersonnelles: canAccess(entitlements, 'notes_personnelles'),
    sousEtapes: canAccess(entitlements, 'sous_etapes_sequencement'),
    aRacheter: canAccess(entitlements, DROIT_A_RACHETER),
  };
  // « Modifier l'ajustement » : mêmes données que le panneau de la fiche
  // recette. Quota lu seulement si le droit existe (affichage, cf. BatchWidget).
  const peutAjusterIA = canAccess(entitlements, 'ajustement_ia_mensuel');
  const quotaIA = peutAjusterIA ? await checkQuota(user.id, CLE_CREDITS_IA) : null;
  const unitTips: Record<string, string> = {};
  units.forEach((u) => {
    if (u.tooltip) unitTips[String(u.name).toLowerCase().trim()] = u.tooltip;
  });
  // « À racheter » (JEP-379) n'est pas une destination des courses d'une fournée.
  const shoppingLists = shoppingListsRaw.filter((l) => !estListeARacheter(l)).map((l) => ({ id: l.id, name: l.name }));

  return (
    <>
      {/* Même bandeau que le reste du site (auparavant un en-tête maison,
          propre à BatchView) — rattachée à « En cuisine » (lib/nav.ts).
          `no-print` : même traitement que la fiche recette. */}
      <Header current="cuisine" className="no-print" />
      {/* `<main>` : sans lui, le bouton Imprimer n'expand aucun `<details>`
          replié (`usePrintDetailsExpansion` cible `main details`) et les
          règles CSS d'impression scopées à `main` (pleine largeur, une seule
          colonne) restent sans effet — même structure que /recette/[id].
          `batch-page` : réserve la largeur du rail replié (`.recipe-toc`,
          58px), posée ici plutôt que sur le conteneur `mx-auto` de
          `BatchView` (cf. commentaire de la règle dans globals.css). Sans
          elle, le rail — en `position: fixed` — se superpose au texte et aux
          cases à cocher entre 701px et 1024px, où rien d'autre ne dégage la
          place qu'il occupe. */}
      <StockageEnLigneProvider valeur={stockageEnLigne(entitlements)}>
      <main className="batch-page">
        <BatchView
          batch={batch}
          baseRecipe={baseRecipe}
          units={units}
          unitTips={unitTips}
          conversions={conversions}
          ingredientDensities={ingredientDensities}
          shoppingLists={shoppingLists}
          allergenRefs={allergenRefs}
          ingredientRefs={ingredientRefs}
          refAllergens={refAllergens}
          lecture={lecture === '1'}
          initialMode={mode === 'preparer' || mode === 'patisser' ? mode : undefined}
          myReview={myReview}
          essaiProjet={essaiProjet}
          droits={droits}
          ajustement={{ moldTypes, peutAjusterIA, quotaIA }}
          helpBlocks={helpBlocks}
          remarques={remarques}
          photosFournee={photosFournee}
        />
      </main>
      </StockageEnLigneProvider>
      <div className="no-print">
        <Footer />
      </div>
      <MobileNav current="cuisine" centre="actions" />
    </>
  );
}
