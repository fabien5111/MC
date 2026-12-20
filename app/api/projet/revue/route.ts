// Route Handler — relecture d'un projet par un chef « MOF » (19/12/2026).
//
// Un seul appel sur le projet ENTIER (Opus) : c'est ce qui permet au chef de
// juger l'équilibre et l'assemblage, pas seulement chaque préparation. Un tel
// appel dépasse souvent 60 s, le délai de l'équilibreur : la réponse est donc
// DIFFUSÉE au fil de l'eau (NDJSON), une ligne au moins toutes les 10 s.
// `proxy_read_timeout` ne compte que le silence entre deux lectures, et
// `X-Accel-Buffering: no` empêche NGINX de retenir la réponse jusqu'à la fin.
//
// Événements, un objet JSON par ligne :
//   { t: 'attente' }                        battement (connexion tenue)
//   { t: 'avance', ajustements, caracteres } progression de la rédaction
//   { t: 'fin', revue, garde }              revue lue ; `garde` = enregistrée sur le projet
//   { t: 'erreur', message }                échec, crédits rendus
//
// Rien n'est écrit dans la recette : la revue est gardée sur le projet, et les
// ajustements que le membre retient deviennent des « points à vérifier »,
// écrits par le navigateur sous sa session (cf. RevueMof.tsx).
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { isReadOnlySession } from '@/lib/impersonation';
import { createClient } from '@/lib/supabase/server';
import { PROJET_REVUE_MODEL, callClaude, parseStrictJson } from '@/lib/ai/claude';
import { buildRevueMof, VERSION_REVUE } from '@/lib/ai/projet-revue';
import { collecteurAppelsIa, enregistrerAppelsIa } from '@/lib/ai/usage-log';
import { estRefusCredits, reserverCredits } from '@/lib/quota-route';
import { COUT_PROJET_REVUE } from '@/lib/credits-ia';
import { refusSiCompteBloque } from '@/lib/moderation-route';
import { ajustementsDansFlux, normaliserRevue, type RevueEnregistree } from '@/lib/projet-revue';
import { enregistrerRevue, lireProjetPourRevue } from '@/lib/projet-revue-data';

// Directive Vercel, inerte sur Virtuozzo (cf. CLAUDE.md « Déploiement ») :
// c'est la diffusion qui tient la connexion au-delà de 60 s.
export const maxDuration = 300;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/**
 * Délai maximal de l'appel à l'IA. Mesuré le 19/12/2026 : ~60 jetons/s, soit
 * 134 s pour 8 000 jetons. La diffusion tient la connexion bien au-delà de
 * 60 s (vérifié sur l'aperçu) : seul ce délai borne l'attente.
 */
const DELAI_IA_MS = 280_000;
/**
 * Plafond de jetons, RÉFLEXION COMPRISE (Opus réfléchit par défaut). À 8 000,
 * la première relecture réelle a été coupée net : JSON incomplet, illisible.
 * Le plafond n'est qu'un garde-fou : c'est l'effort qui règle la longueur.
 */
const JETONS_MAX = 32_000;
const BATTEMENT_MS = 10_000;

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { erreur: "Relecture indisponible : la clé ANTHROPIC_API_KEY n'est pas configurée sur le serveur." },
      { status: 503 },
    );
  }

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ erreur: 'Connexion requise.' }, { status: 401 });
  // Compte suspendu ou désactivé (JEP-272) : l'appel IA échappe à la RLS.
  const compteBloque = await refusSiCompteBloque(user.id);
  if (compteBloque) return compteBloque;
  if (await isReadOnlySession()) {
    return NextResponse.json({ erreur: 'Session de consultation (lecture seule).' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const projectId = typeof body?.projectId === 'string' ? body.projectId : '';
  if (!UUID.test(projectId)) return NextResponse.json({ erreur: 'Projet inconnu.' }, { status: 400 });

  // Relu sous la session : la RLS ne rend que les projets du membre.
  const supabase = await createClient();
  const projet = await lireProjetPourRevue(projectId, supabase);
  if (!projet) return NextResponse.json({ erreur: 'Projet introuvable.' }, { status: 404 });
  if (!projet.preparations.some((p) => p.etapes.length)) {
    return NextResponse.json(
      { erreur: 'Rien à relire : choisissez d’abord la recette d’au moins une préparation.' },
      { status: 400 },
    );
  }

  // Crédits IA (JEP-405) : débités avant l'appel, rendus s'il échoue.
  const quota = await reserverCredits(user.id, 'projet_revue', COUT_PROJET_REVUE, { detail: { projet: projectId } });
  if (estRefusCredits(quota)) return quota.refus;

  const encodeur = new TextEncoder();
  const { sink, appels } = collecteurAppelsIa();

  const flux = new ReadableStream<Uint8Array>({
    async start(controller) {
      let ferme = false;
      const envoyer = (o: Record<string, unknown>) => {
        if (ferme) return;
        try {
          controller.enqueue(encodeur.encode(JSON.stringify(o) + '\n'));
        } catch {
          // Navigateur parti : l'appel continue, la revue sera gardée sur le projet.
          ferme = true;
        }
      };
      const battement = setInterval(() => envoyer({ t: 'attente' }), BATTEMENT_MS);
      envoyer({ t: 'attente' });

      let texte = '';
      let dernierCompte = 0;
      let dernierEnvoi = 0;
      try {
        const reponse = await callClaude(
          apiKey,
          buildRevueMof(projet),
          JETONS_MAX,
          DELAI_IA_MS,
          PROJET_REVUE_MODEL,
          undefined,
          undefined,
          sink,
          (fragment) => {
            texte += fragment;
            const n = ajustementsDansFlux(texte);
            const maintenant = Date.now();
            if (n !== dernierCompte || maintenant - dernierEnvoi > 2_000) {
              dernierCompte = n;
              dernierEnvoi = maintenant;
              envoyer({ t: 'avance', ajustements: n, caracteres: texte.length });
            }
          },
          // Réflexion « moyenne » : la revue reste celle d'Opus, mais la
          // réflexion ne mange plus tout le budget avant le premier mot du JSON.
          'medium',
        );
        if (reponse.stopReason === 'max_tokens') {
          throw Object.assign(new Error(`réponse coupée à ${JETONS_MAX} jetons`), { code: 'TRONQUE' });
        }
        const revue = normaliserRevue(parseStrictJson(reponse.text), projet);
        const enregistree: RevueEnregistree = {
          ...revue,
          date: new Date().toISOString(),
          modele: `${PROJET_REVUE_MODEL} (${VERSION_REVUE})`,
          retenus: [],
        };
        const garde = await enregistrerRevue(projectId, enregistree, supabase);
        envoyer({ t: 'fin', revue: enregistree, garde });
      } catch (e) {
        await quota.rendre();
        console.error('projet/revue:', (e as Error).message);
        const code = (e as { code?: string }).code;
        envoyer({
          t: 'erreur',
          message:
            code === 'TIMEOUT'
              ? 'Le chef a mis trop de temps à répondre. Vos crédits ont été rendus, réessayez.'
              : code === 'TRONQUE'
                ? 'La relecture était trop longue et a été coupée. Vos crédits ont été rendus, réessayez.'
                : 'La relecture a échoué. Vos crédits ont été rendus, réessayez.',
        });
      } finally {
        clearInterval(battement);
        // `await`, jamais `void` : le journal doit atteindre la base.
        await enregistrerAppelsIa('projet_revue', user.id, appels);
        if (!ferme) {
          ferme = true;
          try {
            controller.close();
          } catch {
            // déjà fermé
          }
        }
      }
    },
  });

  return new Response(flux, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      // `no-transform` : la compression ne doit pas retenir le flux.
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
