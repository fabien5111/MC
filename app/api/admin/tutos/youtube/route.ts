// Route Handler — titre (et durée si possible) d'une vidéo YouTube, pour
// Admin → Tutos vidéo (JEP-439). Réservé aux administrateurs.
//
// L'adresse interrogée est RECONSTRUITE à partir de l'identifiant validé
// (`idYoutube`) : jamais l'adresse saisie, donc aucune requête serveur vers un
// hôte choisi par le client (SSRF). Titre par le service oEmbed public de
// YouTube (sans clé) ; durée seulement si `YOUTUBE_API_KEY` est posée sur le
// serveur (YouTube Data API v3, lecture publique) — sinon elle reste vide.
import { NextResponse } from 'next/server';
import { getVerifiedUser, isAdmin } from '@/lib/auth';
import { dureeIsoEnSecondes, idYoutube, lienYoutube, miniatureYoutube } from '@/lib/tutos';

export const maxDuration = 20;

export async function POST(req: Request) {
  const user = await getVerifiedUser();
  if (!user) return NextResponse.json({ erreur: 'Connexion requise.' }, { status: 401 });
  if (!(await isAdmin(user.id))) return NextResponse.json({ erreur: 'Réservé aux administrateurs.' }, { status: 403 });

  const { url } = (await req.json().catch(() => ({}))) as { url?: string };
  const id = typeof url === 'string' ? idYoutube(url) : null;
  if (!id) {
    return NextResponse.json({ erreur: "Ce lien n'est pas celui d'une vidéo YouTube (watch, youtu.be, shorts)." }, { status: 400 });
  }

  const oembed = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(lienYoutube(id))}`, {
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
  }).catch(() => null);

  if (oembed?.status === 401 || oembed?.status === 403 || oembed?.status === 404) {
    return NextResponse.json(
      { erreur: 'Vidéo introuvable, privée, ou dont le propriétaire interdit l’intégration.' },
      { status: 422 },
    );
  }
  if (!oembed?.ok) {
    return NextResponse.json({ erreur: 'YouTube ne répond pas pour le moment. Réessayez dans un instant.' }, { status: 502 });
  }
  const info = (await oembed.json().catch(() => null)) as { title?: string; author_name?: string } | null;
  if (!info?.title) return NextResponse.json({ erreur: 'Réponse de YouTube illisible.' }, { status: 502 });

  // Durée : facultative, best-effort (clé absente ou échec = pas de durée).
  let duree: number | null = null;
  const cle = process.env.YOUTUBE_API_KEY;
  if (cle) {
    const r = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${id}&key=${encodeURIComponent(cle)}`,
      { signal: AbortSignal.timeout(8000), cache: 'no-store' },
    ).catch(() => null);
    const j = r?.ok ? ((await r.json().catch(() => null)) as { items?: { contentDetails?: { duration?: string } }[] } | null) : null;
    duree = dureeIsoEnSecondes(j?.items?.[0]?.contentDetails?.duration);
  }

  return NextResponse.json({
    youtube_id: id,
    youtube_title: info.title,
    author: info.author_name ?? null,
    duration_seconds: duree,
    miniature: miniatureYoutube(id),
  });
}
