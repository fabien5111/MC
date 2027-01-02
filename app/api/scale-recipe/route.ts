// Route Handler — Ajustement d'une recette par IA (coefficient multiplicateur).
// Auth via la session Supabase (cookies).
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isReadOnlySession } from '@/lib/impersonation';
import { AJUSTEMENT_COUCHES_MODEL, callClaude, parseStrictJson } from '@/lib/ai/claude';
import { buildContenu, estDessertACouches, normaliseAssemblage, normaliseEtapes, normaliseResultat } from '@/lib/ai/scale-recipe';
import { collecteurAppelsIa, enregistrerAppelsIa } from '@/lib/ai/usage-log';
import { estRefusCredits, reserverCredits } from '@/lib/quota-route';
import { COUT_AJUSTEMENT, COUT_AJUSTEMENT_COUCHES } from '@/lib/credits-ia';
import { refusSiCompteBloque } from '@/lib/moderation-route';

// Directive Vercel, inerte sur Infomaniak (c'est l'équilibreur, 60 s, qui borne).
export const maxDuration = 60;

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { erreur: "Ajustement IA indisponible : la clé ANTHROPIC_API_KEY n'est pas configurée sur le serveur." },
      { status: 503 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ erreur: 'Connexion requise.' }, { status: 401 });

  // Compte suspendu ou désactivé (JEP-272) : la clé service_role et les appels
  // IA échappent à la RLS, la garde est donc ici.
  const compteBloque = await refusSiCompteBloque(user.id);
  if (compteBloque) return compteBloque;
  // Facturée comme /api/import-url et /api/transcribe-photo : interdite
  // pendant une impersonation en lecture seule.
  if (await isReadOnlySession()) {
    return NextResponse.json(
      { erreur: 'Session de consultation (lecture seule) : ajustement impossible.' },
      { status: 403 },
    );
  }

  const body = await req.json().catch(() => ({}));
  const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  if (prompt.length < 3) return NextResponse.json({ erreur: "Décrivez l'ajustement souhaité." }, { status: 400 });

  // Dessert à plusieurs couches (20/12/2026) : l'écran de fournée envoie ses
  // étapes ; au moins deux portent des ingrédients → règles des couches, modèle
  // plus fort, coût propre. Le compte est refait ici, jamais pris au navigateur.
  const etapes = normaliseEtapes(body?.etapes);
  const couches = estDessertACouches(etapes);
  // Mode projet : assemblage du dessert (au moins une autre préparation). Même
  // modèle et même coût qu'un dessert à couches.
  const assemblage = couches ? null : normaliseAssemblage(body?.assemblage);
  const renforce = couches || assemblage != null;

  // Crédits IA (JEP-405) : débités avant l'appel, rendus s'il échoue.
  const quota = await reserverCredits(user.id, 'ajustement', renforce ? COUT_AJUSTEMENT_COUCHES : COUT_AJUSTEMENT);
  if (estRefusCredits(quota)) return quota.refus;

  const { sink, appels } = collecteurAppelsIa();
  try {
    // Ajustement simple : Haiku, 25 s. Dessert à couches ou préparation d'un
    // projet monté : Sonnet sans réflexion interne (calcul écrit dans le JSON),
    // 50 s pour rester sous le délai de l'équilibreur (60 s).
    const raw = await callClaude(
      apiKey,
      buildContenu(body.recette, prompt, body.moules_reference, couches ? etapes : [], assemblage),
      renforce ? 6000 : 1000,
      renforce ? 50_000 : 25_000,
      renforce ? AJUSTEMENT_COUCHES_MODEL : undefined,
      // Réflexion interne coupée (21/12/2026) : laissée libre, Sonnet réfléchissait
      // plus de 50 s sans écrire un mot (TIMEOUT, 2 jetons produits). Le modèle
      // raisonne à la place, par écrit, dans le champ "calcul" du JSON : durée
      // prévisible et raisonnement lisible.
      renforce ? 'disabled' : undefined,
      undefined,
      sink,
    );

    const cles = couches ? new Set(etapes.filter((e) => e.ingredients.length > 0).map((e) => e.cle)) : undefined;
    const titres = new Map(etapes.map((e) => [e.cle, e.titre]));
    // Étapes « aucun » : quantités inchangées, jamais ajoutées d'office.
    const aCompleter = etapes.filter((e) => e.ingredients.length > 0 && e.mode !== 'aucun').map((e) => e.cle);
    return NextResponse.json(normaliseResultat(parseStrictJson(raw.text), cles, titres, aCompleter));
  } catch {
    await quota.rendre();
    return NextResponse.json(
      { erreur: "L'ajustement a échoué, réessayez ou saisissez le coefficient manuellement." },
      { status: 502 },
    );
  } finally {
    // `await`, jamais `void` : sur une fonction serverless Vercel, la requête
    // HTTP en vol d'un `void` non attendu peut être coupée net dès la réponse
    // envoyée (gel de l'environnement d'exécution) — la ligne ne part jamais.
    // `enregistrerAppelsIa` avale déjà toutes ses erreurs en interne (best-
    // effort), donc l'attendre ne remet pas en cause la doctrine « le journal
    // ne casse jamais la réponse » : ça change seulement le moment où la
    // fonction est autorisée à se terminer.
    await enregistrerAppelsIa('ajustement_quantites', user.id, appels);
  }
}
