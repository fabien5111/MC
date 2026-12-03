// Lecture du profil public d'un pâtissier — la vitrine, pendant du carnet
// privé. Deux métiers différents : ce module ne renvoie jamais un brouillon,
// une recette en attente ou refusée, ni aucun champ de réglage (bio en
// écriture, uploads…), qui restent l'affaire de `/reglages`.
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { CARD_SELECT, withAllergenNames, type RecipeCardWithAllergenNames } from '@/lib/recipes';
import type { Database } from '@/lib/database.types';
import { termeEffectif, type ProfilParams } from '@/lib/profil-params';
import { withNormColumn } from '@/lib/text-search';

export type PublicProfile = Pick<
  Database['public']['Tables']['profiles']['Row'],
  | 'id'
  | 'username'
  | 'full_name'
  | 'avatar_url'
  | 'banner_url'
  | 'bio'
  | 'created_at'
  | 'website_url'
  | 'instagram_url'
  | 'facebook_url'
  | 'youtube_url'
  | 'tiktok_url'
  | 'pinterest_url'
  | 'status'
>;

// Un identifiant de profil public peut être un nom d'utilisateur choisi
// (`profiles.username`) ou, à défaut, l'identifiant du compte — tous les
// membres n'en ont pas encore choisi un. Le nom d'utilisateur est essayé en
// premier : c'est la forme que porteront les liens partagés une fois choisie.
export const getPublicProfile = cache(async (handle: string): Promise<PublicProfile | null> => {
  const supabase = await createClient();
  const cols =
    'id, username, full_name, avatar_url, banner_url, bio, created_at, website_url, instagram_url, facebook_url, youtube_url, tiktok_url, pinterest_url, status';
  const byUsername = await supabase.from('profiles').select(cols).eq('username', handle).maybeSingle();
  if (byUsername.data) return byUsername.data as PublicProfile;
  // Un nom d'utilisateur ne ressemble jamais à un UUID : évite une requête
  // inutile (et une erreur de format côté Postgres) pour la grande majorité
  // des handles.
  const looksLikeId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(handle);
  if (!looksLikeId) return null;
  const byId = await supabase.from('profiles').select(cols).eq('id', handle).maybeSingle();
  return (byId.data as PublicProfile | null) ?? null;
});

export type PublicProfileStats = {
  recipeCount: number;
  ratingAvg: number | null;
};

export const getPublicProfileStats = cache(async (authorId: string): Promise<PublicProfileStats> => {
  const supabase = await createClient();
  const [countRes, ratingRes] = await Promise.all([
    supabase
      .from('recipes')
      .select('id', { count: 'exact', head: true })
      .eq('author_id', authorId)
      .eq('status', 'published'),
    supabase.from('author_ratings').select('rating_avg, rated_recipes').eq('author_id', authorId).maybeSingle(),
  ]);
  if (countRes.error) console.error('getPublicProfileStats (recettes):', countRes.error.message);
  if (ratingRes.error) console.error('getPublicProfileStats (note):', ratingRes.error.message);
  // `rated_recipes` à 0 : aucune recette notée, `rating_avg` vaut alors 0 sans
  // qu'aucune note n'ait jamais été donnée — à ne pas confondre avec une
  // vraie moyenne de 0, qui n'existe pas (les notes vont de 1 à 5).
  const ratedRecipes = ratingRes.data?.rated_recipes ?? 0;
  return {
    recipeCount: countRes.count ?? 0,
    ratingAvg: ratedRecipes > 0 ? (ratingRes.data?.rating_avg ?? null) : null,
  };
});

// Catégories filtrables du profil : **seulement** celles où ce pâtissier a
// publié au moins une recette — jamais la liste complète du référentiel
// (cf. CLAUDE.md « Profil public ») : un filtre qui ne renvoie rien est inutile.
export async function getPublicProfileCategories(authorId: string): Promise<{ name: string; slug: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('recipes')
    .select('recipe_tags(tags(name, slug))')
    .eq('author_id', authorId)
    .eq('status', 'published');
  if (error) {
    console.error('getPublicProfileCategories:', error.message);
    return [];
  }
  type Row = { recipe_tags: { tags: { name: string; slug: string } | null }[] };
  const seen = new Map<string, string>();
  for (const r of (data as unknown as Row[]) ?? []) {
    for (const rt of r.recipe_tags) {
      if (rt.tags) seen.set(rt.tags.slug, rt.tags.name);
    }
  }
  return [...seen.entries()].map(([slug, name]) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

export type FiltresRecettesProfil = Pick<ProfilParams, 'cat' | 'q' | 'diff' | 'note' | 'tri'>;

// Recettes publiées d'un pâtissier, filtrées comme le carnet (JEP-420) :
// terme libre (3 caractères au moins, sans accents ni casse), catégorie,
// difficulté, note minimale, tri. Une recette sans avis n'a pas de note : elle
// n'apparaît pas dès qu'un seuil est choisi.
export async function getPublicProfileRecipes(
  authorId: string,
  filtres: FiltresRecettesProfil | string = { cat: '', q: '', diff: null, note: null, tri: 'recent' },
): Promise<RecipeCardWithAllergenNames[]> {
  // Ancienne signature (`categorySlug`) : gardée pour ne casser aucun appelant.
  const f: FiltresRecettesProfil =
    typeof filtres === 'string' ? { cat: filtres, q: '', diff: null, note: null, tri: 'recent' } : filtres;
  const supabase = await createClient();
  let recipeIds: string[] | null = null;
  // Filtrer par catégorie impose de passer par la jointure `recipe_tags` :
  // un `.eq()` direct sur `recipe_tags.tags.slug` n'est pas exprimable via le
  // client PostgREST, d'où la sous-requête d'identifiants.
  if (f.cat) {
    const { data: ids } = await supabase
      .from('recipe_tags')
      .select('recipe_id, tags!inner(slug)')
      .eq('tags.slug', f.cat);
    recipeIds = ((ids as { recipe_id: string }[]) ?? []).map((r) => r.recipe_id);
    if (recipeIds.length === 0) return [];
  }
  const terme = termeEffectif(f.q);
  const lancer = (colonneTitre: string, valeur: string) => {
    let q = supabase.from('recipes').select(CARD_SELECT).eq('author_id', authorId).eq('status', 'published');
    if (recipeIds) q = q.in('id', recipeIds);
    if (terme) q = q.ilike(colonneTitre, `%${valeur.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
    if (f.diff != null) q = q.eq('difficulty_id', f.diff);
    if (f.note != null) q = q.gte('rating_avg', f.note);
    if (f.tri === 'note') return q.order('rating_avg', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false });
    if (f.tri === 'alpha') return q.order('title', { ascending: true });
    return q.order('created_at', { ascending: false });
  };
  const { data, error } = terme
    ? await withNormColumn((col, v) => lancer(col, v), 'title_norm', 'title', terme)
    : await lancer('title', '');
  if (error) {
    console.error('getPublicProfileRecipes:', error.message);
    return [];
  }
  return withAllergenNames(data as unknown as import('@/lib/recipes').RecipeCard[]);
}

// Difficultés réellement portées par une recette publiée de ce pâtissier :
// jamais tout le référentiel — un filtre qui ne renvoie rien est inutile.
export async function getPublicProfileDifficulties(authorId: string): Promise<{ id: number; name: string; level: number }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('recipes')
    .select('difficulty_id, difficulties(id, name, level)')
    .eq('author_id', authorId)
    .eq('status', 'published')
    .not('difficulty_id', 'is', null);
  if (error) {
    console.error('getPublicProfileDifficulties:', error.message);
    return [];
  }
  const vues = new Map<number, { id: number; name: string; level: number }>();
  for (const r of (data as unknown as { difficulties: { id: number; name: string; level: number } | null }[]) ?? []) {
    if (r.difficulties) vues.set(r.difficulties.id, r.difficulties);
  }
  return [...vues.values()].sort((a, b) => a.level - b.level);
}
