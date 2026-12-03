// Galerie de réalisations d'un profil (JEP-420) — lectures côté SERVEUR, sous
// la session du visiteur : la RLS fait la règle (policies de lecture publique
// de `batch_photos`, limitées aux photos `publiee`, et de `portfolio_photos`).
// Tables ou colonne `publiee` absentes (migration pas jouée) : rien n'est
// affiché, aucune erreur. Logique pure : `lib/galerie-profil.ts`.
import { createClient } from '@/lib/supabase/server';
import { estTableAbsente } from '@/lib/batch-photos';
import { GALERIE_MAX, PORTFOLIO_MAX, fusionnerGalerie, type GaleriePhoto } from '@/lib/galerie-profil';

async function db(): Promise<{ from: (t: string) => any }> {
  // Tables absentes des types générés : accès non typé.
  return (await createClient()) as unknown as { from: (t: string) => any };
}

type LigneFournee = {
  id: number;
  url: string;
  thumb_url: string | null;
  legende: string | null;
  created_at: string;
  publiee?: boolean | null;
  ordre_profil?: number | null;
  // Propriétaire : jointure directe sur ses fournées.
  batches?: { recipe_id: string | null; planned_date: string | null } | null;
  // Visiteur : vue `galerie_fournees_publiques` (aplatie).
  recipe_id?: string | null;
  planned_date?: string | null;
};
type LignePortfolio = {
  id: number;
  url: string;
  thumb_url: string | null;
  legende: string | null;
  order_index: number;
  ordre_profil?: number | null;
  created_at: string;
};

/**
 * Titre d'une recette seulement si le LECTEUR peut la lire : publique, partagée
 * avec lui (directement ou par un carnet partagé) ou la sienne. Aucun filtre ici,
 * c'est la RLS des recettes, sous la session du visiteur, qui tranche — une
 * recette privée ne rend aucune ligne, donc ni titre ni lien.
 */
async function titresLisibles(ids: string[]): Promise<Map<string, string>> {
  const m = new Map<string, string>();
  const uniques = [...new Set(ids)];
  if (uniques.length === 0) return m;
  const { data } = await (await db()).from('recipes').select('id, title').in('id', uniques);
  for (const r of (data ?? []) as { id: string; title: string }[]) m.set(r.id, r.title);
  return m;
}

function depuisFournee(l: LigneFournee, titres: Map<string, string>, publiee: boolean): GaleriePhoto {
  const rid = l.batches?.recipe_id ?? l.recipe_id ?? null;
  const titre = rid ? titres.get(rid) : undefined;
  const dateFournee = l.batches?.planned_date ?? l.planned_date ?? null;
  return {
    cle: `f-${l.id}`,
    id: l.id,
    source: 'fournee',
    url: l.url,
    thumb_url: l.thumb_url,
    legende: l.legende,
    date: dateFournee ?? l.created_at,
    dateFournee,
    recette: rid && titre ? { id: rid, titre } : null,
    publiee,
    ordre: 0,
    ordreProfil: l.ordre_profil ?? null,
  };
}

function depuisPortfolio(l: LignePortfolio): GaleriePhoto {
  return { cle: `p-${l.id}`, id: l.id, source: 'portfolio', url: l.url, thumb_url: l.thumb_url, legende: l.legende, date: l.created_at, dateFournee: null, recette: null, publiee: true, ordre: l.order_index, ordreProfil: l.ordre_profil ?? null };
}

const manqueOrdre = (e: { message?: string } | null | undefined) => /ordre_profil/.test(e?.message ?? '');

async function lirePortfolio(userId: string): Promise<{ disponible: boolean; ordreDisponible: boolean; lignes: LignePortfolio[] }> {
  const requete = async (cols: string) =>
    (await db()).from('portfolio_photos').select(cols).eq('user_id', userId).order('order_index', { ascending: true }).limit(PORTFOLIO_MAX);
  const base = 'id, url, thumb_url, legende, order_index, created_at';
  // Colonne `ordre_profil` pas encore posée : on relit sans elle, le portfolio reste lisible.
  let ordreDisponible = true;
  let { data, error } = await requete(`${base}, ordre_profil`);
  if (error && manqueOrdre(error)) {
    ordreDisponible = false;
    ({ data, error } = await requete(base));
  }
  if (error) {
    if (!estTableAbsente(error)) console.error('lirePortfolio:', error.message);
    return { disponible: false, ordreDisponible: false, lignes: [] };
  }
  return { disponible: true, ordreDisponible, lignes: (data ?? []) as LignePortfolio[] };
}

/**
 * Ce que voit un visiteur : photos de fournée publiées + portfolio, la plus
 * récente d'abord. Les photos de fournée viennent de la vue
 * `galerie_fournees_publiques` (la RLS de `batches` interdit toute jointure à un
 * visiteur) : elle donne la date de la fournée et l'identifiant de la recette,
 * jamais son titre — celui-ci n'est relu que si la session peut lire la recette.
 * Vue absente (migration pas jouée) : repli sur `batch_photos`, sans date ni lien.
 */
export async function getGaleriePublique(authorId: string): Promise<GaleriePhoto[]> {
  const client = await db();
  const lireVue = async () => {
    const requete = (cols: string) =>
      client.from('galerie_fournees_publiques').select(cols).eq('user_id', authorId).order('created_at', { ascending: false }).limit(GALERIE_MAX);
    const base = 'id, url, thumb_url, legende, created_at, recipe_id, planned_date';
    const avec = await requete(`${base}, ordre_profil`);
    return avec.error && manqueOrdre(avec.error) ? requete(base) : avec;
  };
  const [vue, portfolio] = await Promise.all([lireVue(), lirePortfolio(authorId)]);
  let lignes: LigneFournee[] = [];
  if (!vue.error) {
    lignes = (vue.data ?? []) as LigneFournee[];
  } else {
    if (!estTableAbsente(vue.error)) console.error('getGaleriePublique (vue):', vue.error.message);
    const repli = await client
      .from('batch_photos')
      .select('id, url, thumb_url, legende, created_at')
      .eq('user_id', authorId)
      .eq('publiee', true)
      .is('batch_step_id', null)
      .order('created_at', { ascending: false })
      .limit(GALERIE_MAX);
    if (repli.error && !estTableAbsente(repli.error) && !/publiee/.test(repli.error.message ?? '')) {
      console.error('getGaleriePublique:', repli.error.message);
    }
    lignes = (repli.error ? [] : repli.data ?? []) as LigneFournee[];
  }
  const titres = await titresLisibles(lignes.map((l) => l.recipe_id).filter((x): x is string => !!x));
  return fusionnerGalerie(
    lignes.map((l) => depuisFournee(l, titres, true)),
    portfolio.lignes.map(depuisPortfolio),
  );
}

export type GalerieProprietaire = {
  /** Photos de TOUTES mes fournées (sans étape), avec leur état de publication. */
  fournees: GaleriePhoto[];
  portfolio: GaleriePhoto[];
  /** Faux : colonne `publiee` absente, le choix des photos de fournée est masqué. */
  publicationDisponible: boolean;
  /** Faux : table `portfolio_photos` absente, le portfolio est masqué. */
  portfolioDisponible: boolean;
  /** Faux : colonne `ordre_profil` absente, le déplacement des photos est masqué. */
  ordreDisponible: boolean;
};

/** Ce que voit le propriétaire pour gérer sa galerie (RLS propriétaire). */
export async function getGalerieProprietaire(userId: string): Promise<GalerieProprietaire> {
  const client = await db();
  const lireFournees = async () => {
    const requete = (cols: string) =>
      client
        .from('batch_photos')
        .select(`${cols}, batches!inner(recipe_id, planned_date)`)
        .eq('user_id', userId)
        .is('batch_step_id', null)
        .order('created_at', { ascending: false })
        .limit(GALERIE_MAX);
    const base = 'id, url, thumb_url, legende, created_at, publiee';
    const avec = await requete(`${base}, ordre_profil`);
    if (avec.error && manqueOrdre(avec.error)) return { ...(await requete(base)), ordreOk: false };
    return { ...avec, ordreOk: !avec.error };
  };
  const [avecPublication, portfolio] = await Promise.all([lireFournees(), lirePortfolio(userId)]);
  let publicationDisponible = true;
  let lignes: LigneFournee[] = [];
  if (avecPublication.error) {
    // Colonne `publiee` pas encore posée : on relit sans elle, pour que le
    // portfolio reste utilisable, et on masque le choix des photos de fournée.
    publicationDisponible = false;
    const repli = await client
      .from('batch_photos')
      .select('id, url, thumb_url, legende, created_at, batches!inner(recipe_id, planned_date)')
      .eq('user_id', userId)
      .is('batch_step_id', null)
      .order('created_at', { ascending: false })
      .limit(GALERIE_MAX);
    if (repli.error && !estTableAbsente(repli.error)) console.error('getGalerieProprietaire:', repli.error.message);
    lignes = (repli.error ? [] : repli.data ?? []) as LigneFournee[];
  } else {
    lignes = (avecPublication.data ?? []) as LigneFournee[];
  }
  const titres = await titresLisibles(lignes.map((l) => l.batches?.recipe_id).filter((x): x is string => !!x));
  return {
    fournees: lignes.map((l) => depuisFournee(l, titres, !!l.publiee)),
    portfolio: portfolio.lignes.map(depuisPortfolio),
    publicationDisponible,
    portfolioDisponible: portfolio.disponible,
    ordreDisponible: avecPublication.ordreOk && portfolio.ordreDisponible && portfolio.disponible,
  };
}
