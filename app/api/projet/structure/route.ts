// Route Handler — proposition de structure d'un projet à partir de
// l'intention (spec §4, étapes 2 et 3 : format visé + composants ordonnés).
//
// **Best-effort**, même doctrine que /api/idees/verifier-doublon : clé
// absente, panne ou réponse illisible → proposition vide, jamais une erreur
// bloquante. Le dialogue doit rester utilisable entièrement à la main (spec
// §12, « Échec de l'IA »), et le brouillon reste enregistré dans tous les cas.
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { isReadOnlySession } from '@/lib/impersonation';
import { callClaude, parseStrictJson } from '@/lib/ai/claude';
import { buildStructureContenu, normaliseStructure, INTENT_MAX, FORMAT_CONNU_MAX } from '@/lib/ai/project-structure';
import { MAX_COMPONENTS } from '@/lib/projects';
import { collecteurAppelsIa, enregistrerAppelsIa } from '@/lib/ai/usage-log';
import { estRefusCredits, reserverCredits } from '@/lib/quota-route';
import { COUT_PROJET_STRUCTURE } from '@/lib/credits-ia';
import { refusSiCompteBloque } from '@/lib/moderation-route';

export const maxDuration = 30;

const VIDE = { title: null, format: null, dims: {}, servings: null, count: null, components: [] };

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ erreur: 'Connexion requise.' }, { status: 401 });
  // Compte suspendu ou désactivé (JEP-272) : la clé service_role et les appels
  // IA échappent à la RLS, la garde est donc ici.
  const compteBloque = await refusSiCompteBloque(user.id);
  if (compteBloque) return compteBloque;
  if (await isReadOnlySession()) {
    return NextResponse.json({ erreur: 'Session de consultation (lecture seule).' }, { status: 403 });
  }
  if (!apiKey) return NextResponse.json(VIDE);

  const body = await req.json().catch(() => ({}));
  const intent = typeof body?.intent === 'string' ? body.intent.trim().slice(0, INTENT_MAX) : '';
  if (intent.length < 5) return NextResponse.json(VIDE);
  // Format déjà saisi (texte composé par l'écran) : donné à l'IA comme
  // contrainte, jamais comme une valeur à écrire — c'est une donnée du
  // navigateur, bornée et passée au prompt seulement.
  const formatConnu = typeof body?.formatConnu === 'string' ? body.formatConnu.trim().slice(0, FORMAT_CONNU_MAX) : '';

  // Quota réservé avant l'appel, rendu s'il échoue. Le refus est rendu en 200
  // avec la proposition vide : cette route est best-effort par construction
  // (l'écran doit rester utilisable à la main), et son appelant traite tout
  // statut non-2xx comme « pas de proposition », sans rien afficher. Le
  // champ `erreur` est ce qui permet au dialogue de dire pourquoi.
  // Crédits IA (JEP-405) : 1 crédit, débité avant l'appel.
  const quota = await reserverCredits(user.id, 'projet_structure', COUT_PROJET_STRUCTURE);
  if (estRefusCredits(quota)) {
    const corps = (await quota.refus.json().catch(() => ({}))) as { erreur?: string };
    return NextResponse.json({ ...VIDE, erreur: corps.erreur ?? 'Proposition indisponible.' });
  }

  const { sink, appels } = collecteurAppelsIa();
  try {
    // 25 s : la route déclare `maxDuration = 30`, l'appel doit rendre la main
    // avant que l'hébergeur ne coupe la fonction.
    const raw = await callClaude(
      apiKey,
      buildStructureContenu(intent, formatConnu || null),
      1200,
      25_000,
      undefined,
      undefined,
      undefined,
      sink,
    );
    return NextResponse.json(normaliseStructure(parseStrictJson(raw.text), MAX_COMPONENTS));
  } catch (e) {
    await quota.rendre();
    console.error('projet/structure:', (e as Error).message);
    return NextResponse.json(VIDE);
  } finally {
    // `await`, jamais `void` (cf. app/api/scale-recipe/route.ts) : sinon la
    // fonction serverless peut geler avant que l'écriture n'atteigne la base.
    await enregistrerAppelsIa('projet_structure', user.id, appels);
  }
}
