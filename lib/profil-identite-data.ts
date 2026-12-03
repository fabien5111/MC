// Devise, ville et âge d'un profil — lectures côté SERVEUR, best-effort : colonnes
// ou table absentes (migration pas jouée) → rien n'est affiché, rien ne casse.
// Jamais via `PROFILE_COLUMNS` / `getPublicProfile` : nommer une colonne
// inexistante ferait échouer la lecture du profil sur tout le site.
//
// La date de naissance vit dans `profile_naissance` (lecture propriétaire seul,
// RLS) : pour le public, on la lit avec la clé service_role et on ne rend que
// l'ÂGE calculé, jamais la date.
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ageAffichable } from '@/lib/profil-identite';

type Db = { from: (t: string) => any };

export type IdentitePublique = { devise: string | null; ville: string | null; age: number | null };
export type IdentiteProprietaire = { devise: string; ville: string; naissance: string };

async function lireDevisVille(profileId: string): Promise<{ devise: string | null; ville: string | null }> {
  try {
    const db = (await createClient()) as unknown as Db;
    const { data, error } = await db.from('profiles').select('devise, ville').eq('id', profileId).maybeSingle();
    if (error || !data) return { devise: null, ville: null };
    return { devise: data.devise ?? null, ville: data.ville ?? null };
  } catch {
    return { devise: null, ville: null };
  }
}

/** Ce que voit un visiteur : devise, ville, âge (≥ 18 ans seulement). */
export async function lireIdentitePublique(profileId: string): Promise<IdentitePublique> {
  const { devise, ville } = await lireDevisVille(profileId);
  let age: number | null = null;
  try {
    const admin = createAdminClient() as unknown as Db;
    const { data } = await admin.from('profile_naissance').select('naissance').eq('user_id', profileId).maybeSingle();
    age = ageAffichable(data?.naissance ?? null);
  } catch {
    age = null; // clé absente, table absente : pas d'âge
  }
  return { devise, ville, age };
}

/** Ce que voit le propriétaire dans « Modifier le profil » (RLS propriétaire). */
export async function lireIdentiteProprietaire(userId: string): Promise<IdentiteProprietaire> {
  const vide: IdentiteProprietaire = { devise: '', ville: '', naissance: '' };
  try {
    const { devise, ville } = await lireDevisVille(userId);
    const db = (await createClient()) as unknown as Db;
    const { data } = await db.from('profile_naissance').select('naissance').eq('user_id', userId).maybeSingle();
    return { devise: devise ?? '', ville: ville ?? '', naissance: data?.naissance ?? '' };
  } catch {
    return vide;
  }
}
