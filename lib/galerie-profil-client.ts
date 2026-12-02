'use client';

// Galerie de réalisations (JEP-420) — écritures sous la session du membre
// (RLS propriétaire de `portfolio_photos` et de `batch_photos`). Même chaîne de
// dépôt que les photos de fournée : compression, vignette calculée dans le
// navigateur depuis la photo fraîche (aucune relecture, aucun CORS), dépôt
// signé sur Swift (`realisations/`), puis ligne en base. Un échec après le
// dépôt laisse un objet orphelin, repris par la réconciliation du stockage.
import { createClient } from '@/lib/supabase/client';
import { resizeDataUrlToThumb, resizeImageToDataUrl } from '@/lib/images';
import { televerserImage } from '@/lib/storage-client';
import { PHOTO_LARGEUR, VIGNETTE_LARGEUR, normaliserLegende } from '@/lib/batch-photos';
import { refusFichier } from '@/lib/batch-photos-client';
import type { ChangementOrdre, GaleriePhoto } from '@/lib/galerie-profil';

function table(nom: 'portfolio_photos' | 'batch_photos') {
  return (createClient() as unknown as { from: (t: string) => any }).from(nom);
}

const COLONNES = 'id, url, thumb_url, legende, order_index, created_at';

/** Ajoute une photo au portfolio. Lève une erreur au message lisible. */
export async function ajouterPhotoPortfolio(p: { file: File; userId: string; ordre: number }): Promise<GaleriePhoto> {
  const refus = refusFichier(p.file);
  if (refus) throw new Error(refus);
  const pleine = await resizeImageToDataUrl(p.file, PHOTO_LARGEUR, 'image/jpeg', 0.85);
  const vignette = await resizeDataUrlToThumb(pleine, VIGNETTE_LARGEUR, 'image/jpeg', 0.78);
  const [url, thumb] = await Promise.all([televerserImage('realisation', pleine), televerserImage('realisation', vignette)]);
  const { data, error } = await table('portfolio_photos')
    .insert({ user_id: p.userId, url, thumb_url: thumb, order_index: p.ordre })
    .select(COLONNES)
    .single();
  if (error || !data) {
    throw new Error(error?.message?.includes('portfolio_photos_max') ? 'Votre portfolio est plein.' : 'La photo n’a pas pu être enregistrée.');
  }
  return {
    cle: `p-${data.id}`,
    id: data.id,
    source: 'portfolio',
    url: data.url,
    thumb_url: data.thumb_url,
    legende: data.legende,
    date: data.created_at,
    dateFournee: null,
    recette: null,
    publiee: true,
    ordre: data.order_index,
    ordreProfil: null,
  };
}

/** Renvoie un message d'erreur, `null` si tout va bien. */
export async function modifierLegendePortfolio(id: number, legende: string): Promise<string | null> {
  const { error } = await table('portfolio_photos').update({ legende: normaliserLegende(legende) }).eq('id', id);
  return error ? error.message : null;
}

/** Renvoie un message d'erreur, `null` si tout va bien. L'objet Swift est repris par la réconciliation. */
export async function supprimerPhotoPortfolio(id: number): Promise<string | null> {
  const { error } = await table('portfolio_photos').delete().eq('id', id);
  return error ? error.message : null;
}

/** Montre ou retire une photo de fournée du profil public. Message d'erreur, `null` si tout va bien. */
export async function publierPhotoFournee(id: number, publiee: boolean): Promise<string | null> {
  // Une photo qu'on montre à nouveau repasse en tête : son ancien rang n'a plus de sens.
  // Colonne `ordre_profil` absente : on écrit la publication seule.
  const avec = await table('batch_photos').update({ publiee, ordre_profil: null }).eq('id', id);
  if (!avec.error) return null;
  if (!/ordre_profil/.test(avec.error.message ?? '')) return avec.error.message;
  const { error } = await table('batch_photos').update({ publiee }).eq('id', id);
  return error ? error.message : null;
}

/** Écrit le rang des photos qui ont changé de place. Message d'erreur, `null` si tout va bien. */
export async function enregistrerOrdre(changements: ChangementOrdre[]): Promise<string | null> {
  const resultats = await Promise.all(
    changements.map((c) =>
      table(c.source === 'portfolio' ? 'portfolio_photos' : 'batch_photos').update({ ordre_profil: c.ordre }).eq('id', c.id),
    ),
  );
  const echec = resultats.find((r) => r.error);
  return echec ? echec.error.message : null;
}
