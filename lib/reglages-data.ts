// Chargement commun aux rubriques des réglages qui ont besoin du profil
// applicatif (Profil, Mes données). Serveur uniquement.
import { requireUser, getProfile, accountProvider } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

type Utilisateur = Awaited<ReturnType<typeof requireUser>>;

/**
 * Profil applicatif du membre ; créé au vol s'il n'existe pas encore (1re
 * connexion). `email` et `provider` sont recopiés depuis la session : sans eux,
 * le membre s'affiche sans adresse dans Admin → Membres et la connexion « en
 * tant que » n'a plus d'adresse à qui adresser son lien temporaire.
 */
export async function chargerProfilReglages(user: Utilisateur) {
  const meta = (user.user_metadata ?? {}) as { full_name?: string; name?: string; avatar_url?: string; picture?: string };
  const fallbackName = meta.full_name || meta.name || user.email || '';
  const fallbackAvatar = meta.avatar_url || meta.picture || null;

  let profile = await getProfile(user.id);
  if (!profile) {
    const supabase = await createClient();
    await supabase.from('profiles').upsert({
      id: user.id,
      full_name: fallbackName,
      email: user.email ?? null,
      provider: accountProvider(user),
    });
    profile = await getProfile(user.id);
  }
  return { profile, fallbackName, fallbackAvatar };
}
