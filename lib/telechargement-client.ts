'use client';

// Téléchargement d'une photo par son propriétaire, côté navigateur. La route
// est sur la même origine (ni CORS ni cache Swift) ; on la lit en Blob plutôt
// que par un simple lien pour pouvoir afficher son refus (403, panne) au lieu
// de télécharger un fichier d'erreur.
import { lienTelechargement } from '@/lib/telechargement';

/** Télécharge la photo ; rend un message d'erreur, ou `null` si tout s'est bien passé. */
export async function telechargerPhoto(url: string, nom?: string | null): Promise<string | null> {
  let rep: Response;
  try {
    rep = await fetch(lienTelechargement(url, nom), { cache: 'no-store' });
  } catch {
    return 'Téléchargement impossible : vérifiez votre connexion.';
  }
  if (!rep.ok) {
    const corps = (await rep.json().catch(() => null)) as { error?: string } | null;
    return corps?.error || `Téléchargement impossible (erreur ${rep.status}).`;
  }
  const disposition = rep.headers.get('content-disposition') ?? '';
  const fichier = /filename="([^"]+)"/.exec(disposition)?.[1] ?? 'photo.jpg';
  const blob = await rep.blob();
  const objet = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objet;
  a.download = fichier;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Laisse au navigateur le temps de prendre le fichier avant de libérer l'objet.
  setTimeout(() => URL.revokeObjectURL(objet), 10_000);
  return null;
}
