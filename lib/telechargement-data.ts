// Téléchargement d'une photo par son propriétaire — partie serveur (clé
// service_role). Logique pure : lib/telechargement.ts.
//
// « Mes photos seulement » (arbitrage du 19/12/2026) : la photo doit être
// citée par une ligne qui appartient au demandeur. La RLS ne suffit pas à le
// dire (elle laisse lire les recettes publiées des autres), d'où une
// vérification explicite, table par table, avec le client service_role — chaque
// lecture est refiltrée sur l'identifiant du membre.
import { createAdminClient } from '@/lib/supabase/admin';
import { cleDepuisUrlCanonique, urlCanonique } from '@/lib/storage-data';
import { cleTelechargeable } from '@/lib/telechargement';

/** Photos plafonnées à la taille d'un dépôt (8 Mo) ; marge pour un original. */
const TAILLE_MAX = 30 * 1024 * 1024;

// Tables absentes des types générés (batch_photos, portfolio_photos) : accès non typé.
type Db = { from: (t: string) => any };

/** Clé `jp-photos` d'une adresse, si c'est une photo qu'on accepte de servir. */
export function cleDeLaPhoto(url: string): string | null {
  const cle = cleDepuisUrlCanonique('photos', url);
  return cleTelechargeable(cle) ? cle : null;
}

async function existe(requete: PromiseLike<{ data: unknown[] | null; error: unknown }>): Promise<boolean> {
  try {
    const { data, error } = await requete;
    // Table absente (migration pas jouée) ou lecture en échec : ne prouve rien.
    return !error && Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}

/**
 * La photo appartient-elle au membre ? Vrai si elle est citée par : une photo
 * de ses fournées ou de son portfolio, une photo d'étape ou l'en-tête d'une de
 * SES recettes, ou un de SES avis. Lecture en échec = non (on ne sert rien
 * dans le doute).
 */
export async function photoAppartientA(url: string, userId: string): Promise<boolean> {
  const db = createAdminClient() as unknown as Db;
  const cle = cleDeLaPhoto(url);
  if (!cle) return false;
  // Les colonnes portent l'adresse canonique : on compare à celle-ci, pas à la
  // valeur reçue (même objet, écriture normalisée).
  const canon = urlCanonique('photos', cle);
  // Valeur entre guillemets dans un filtre `or` de PostgREST (« : » et « , » réservés).
  const q = `"${canon}"`;

  if (cle.startsWith('realisations/')) {
    const ou = `url.eq.${q},thumb_url.eq.${q}`;
    if (await existe(db.from('batch_photos').select('id').eq('user_id', userId).or(ou).limit(1))) return true;
    if (await existe(db.from('portfolio_photos').select('id').eq('user_id', userId).or(ou).limit(1))) return true;
    // Une photo de réalisation peut aussi illustrer un avis ou une étape.
  }

  // En-tête d'une de mes recettes (photo, original, vignettes).
  const ouHero = ['hero_image_url', 'hero_image_original_url', 'hero_card_url', 'hero_thumb_url']
    .map((c) => `${c}.eq.${q}`)
    .join(',');
  if (await existe(db.from('recipes').select('id').eq('author_id', userId).or(ouHero).limit(1))) return true;

  // Photo d'étape d'une de mes recettes.
  if (
    await existe(
      db
        .from('step_photos')
        .select('id, recipe_steps!inner(recipes!inner(author_id))')
        .eq('recipe_steps.recipes.author_id', userId)
        .or(`url.eq.${q},original_url.eq.${q}`)
        .limit(1),
    )
  )
    return true;

  // Photo d'un de mes avis (`photo_urls` : tableau d'objets `{ url, … }`).
  if (await existe(db.from('comments').select('id').eq('user_id', userId).contains('photo_urls', [{ url: canon }]).limit(1)))
    return true;

  return false;
}

export class TelechargementError extends Error {}

/** Lit l'objet sur Swift (serveur → Swift : ni CORS ni cache de navigateur). */
export async function lirePhoto(cle: string): Promise<{ corps: ArrayBuffer; mime: string }> {
  let rep: Response;
  try {
    rep = await fetch(urlCanonique('photos', cle), { cache: 'no-store', redirect: 'error' });
  } catch {
    throw new TelechargementError('Stockage injoignable.');
  }
  if (!rep.ok) throw new TelechargementError(`Lecture impossible (HTTP ${rep.status}).`);
  const mime = rep.headers.get('content-type') ?? 'application/octet-stream';
  if (!mime.startsWith('image/')) throw new TelechargementError("L'objet n'est pas une image.");
  const taille = Number(rep.headers.get('content-length') ?? 0);
  if (taille > TAILLE_MAX) throw new TelechargementError('Photo trop lourde.');
  const corps = await rep.arrayBuffer();
  if (corps.byteLength > TAILLE_MAX) throw new TelechargementError('Photo trop lourde.');
  return { corps, mime };
}
