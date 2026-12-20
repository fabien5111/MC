// Route Handler — renvoie une photo du site en pièce jointe, pour que le
// navigateur la TÉLÉCHARGE au lieu de l'ouvrir (19/12/2026, sans ticket).
//
// « Mes photos seulement » : connecté, et la photo doit être citée par une
// ligne du demandeur (fournée, portfolio, en-tête ou étape de sa recette, avis)
// — cf. lib/telechargement-data.ts. Source restreinte aux objets `recettes/` et
// `realisations/` de `jp-photos` : jamais une adresse libre (SSRF).
//
// Lecture seule, sans écriture : permise en session « en tant que », y compris
// en lecture seule. Pas de `refusSiCompteBloque` : télécharger ses propres
// photos relève du droit d'accès (même doctrine que l'export des données).
import { NextResponse } from 'next/server';

import { getCurrentUser } from '@/lib/auth';
import { nomFichierTelechargement } from '@/lib/telechargement';
import { TelechargementError, cleDeLaPhoto, lirePhoto, photoAppartientA } from '@/lib/telechargement-data';

function refus(message: string, code: number) {
  return NextResponse.json({ error: message }, { status: code });
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const url = params.get('url') ?? '';
  const nom = params.get('nom');

  const user = await getCurrentUser();
  if (!user) return refus('Connexion requise.', 401);

  const cle = cleDeLaPhoto(url);
  if (!cle) return refus('Photo invalide.', 400);

  let autorise: boolean;
  try {
    autorise = await photoAppartientA(url, user.id);
  } catch (e) {
    console.error('[telecharger] vérification', e);
    return refus('Vérification impossible.', 503);
  }
  if (!autorise) return refus('Vous ne pouvez télécharger que vos propres photos.', 403);

  try {
    const { corps, mime } = await lirePhoto(cle);
    const fichier = nomFichierTelechargement(nom, mime);
    return new NextResponse(corps, {
      headers: {
        'Content-Type': mime,
        'Content-Length': String(corps.byteLength),
        // Nom ASCII (déjà nettoyé) : pas besoin de `filename*`.
        'Content-Disposition': `attachment; filename="${fichier}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (e) {
    if (e instanceof TelechargementError) {
      console.error('[telecharger]', e.message, cle);
      return refus(e.message, 502);
    }
    console.error('[telecharger] inattendu', e);
    return refus('Erreur inattendue.', 500);
  }
}
