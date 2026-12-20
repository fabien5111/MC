'use client';

// Relecture du projet par le « chef IA » (19/12/2026 ; l'invite lui fait tenir
// le rôle d'un meilleur ouvrier de France, l'écran l'appelle « chef IA »).
//
// Le chef (Opus, un appel sur le projet entier) PROPOSE des ajustements
// numérotés ; le membre coche ceux qu'il retient, qui deviennent des « Conseils
// du chef IA » affichés sous l'étape concernée (`recipe_projects.conseils_chef`,
// cf. ConseilsChef.tsx) — comptés dans « Reste à faire » tant que leur toque est
// pleine, rappelés dans les fournées d'essai. Sans la colonne, ils repartent
// dans la note « points à vérifier » (`recipe_steps.points_a_verifier`). Rien
// n'est réécrit dans la recette : le membre corrige lui-même.
//
// Pendant la relecture (2 à 3 minutes), pas de voile plein écran : un bandeau
// flottant porte la progression et la page reste lisible (19/12/2026).
//
// La réponse de la route arrive en flux (NDJSON, cf. app/api/projet/revue) :
// la relecture dure souvent plus d'une minute. La dernière revue est gardée sur
// le projet (`recipe_projects.derniere_revue`) et relue gratuitement.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Spinner } from '@/components/Spinner';
import { LockedAction } from '@/components/LockedAction';
import { useDialog } from '@/components/Dialog';
import { createClient } from '@/lib/supabase/client';
import type { useMutation } from '@/lib/use-mutation';
import { COUT_PROJET_REVUE, creditsRestants, libelleCredits } from '@/lib/credits-ia';
import { NOTE_VERIF_MAX } from '@/lib/projects';
import {
  CATEGORIES_REVUE,
  LIBELLE_CATEGORIE,
  ajouterAuPoint,
  conseilDepuisAjustement,
  idConseil,
  progressionRevue,
  texteAjustement,
  type AjustementRevue,
  type ConseilChef,
  type RevueEnregistree,
} from '@/lib/projet-revue';

type Mutate = ReturnType<typeof useMutation>['mutate'];

/** Une étape du projet, telle que la revue la montre et l'annote. */
export type EtapeAnnotable = {
  id: number;
  libelle: string;
  note: string | null;
  /** Nom de la préparation (`null` : assemblage) et titre : rattachement de secours d'un conseil. */
  preparation: string | null;
  titre: string | null;
};

const btnPrimary =
  'rounded-pill bg-primary px-6 py-3 font-label-md text-[13px] font-semibold text-on-primary transition-all hover:shadow-lg active:scale-95 disabled:opacity-40';
const btnGhost =
  'rounded-pill border border-outline-variant px-5 py-2.5 font-label-md text-[13px] font-semibold text-primary transition-colors hover:bg-surface-container disabled:opacity-40';

const TEINTE: Record<AjustementRevue['categorie'], string> = {
  correction: 'border-error/40 bg-error-container/30',
  suggestion: 'border-outline-variant bg-surface-container-lowest',
  a_verifier: 'border-amber-300 bg-amber-50',
};

function dateTexte(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function RevueMof({
  projectId,
  revueInitiale,
  acces,
  quota,
  etapes,
  notesDisponibles,
  pretARelire,
  conseils,
  conseilsDisponibles,
  onRetenir,
  conseilsSansEtape,
  mutate,
  busy,
}: {
  projectId: string;
  revueInitiale: RevueEnregistree | null;
  /** Droit `mode_projet_ia_mensuel` (les propositions IA du mode projet). */
  acces: boolean;
  quota: { allowed: boolean; limit?: number; usage?: number } | null;
  etapes: EtapeAnnotable[];
  /** Colonne `points_a_verifier` présente : sinon rien ne peut être reporté. */
  notesDisponibles: boolean;
  /** Au moins une préparation a sa recette. */
  pretARelire: boolean;
  /** Conseils du chef IA déjà retenus sur le projet. */
  conseils: ConseilChef[];
  /** Colonne `conseils_chef` présente : les ajustements retenus deviennent des conseils. */
  conseilsDisponibles: boolean;
  /** Range les conseils retenus (et la revue mise à jour) ; `true` si l'écriture a réussi. */
  onRetenir: (nouveaux: ConseilChef[], revue: RevueEnregistree) => Promise<boolean>;
  /** Conseils retenus dont l'étape n'existe plus (bloc rendu par le parent). */
  conseilsSansEtape?: ReactNode;
  mutate: Mutate;
  busy: boolean;
}) {
  const dialog = useDialog();
  const [revue, setRevue] = useState<RevueEnregistree | null>(revueInitiale);
  const [nonGardee, setNonGardee] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [avance, setAvance] = useState<{ ajustements: number; caracteres: number } | null>(null);
  const [consommes, setConsommes] = useState(0);
  // Barre de progression : temps écoulé depuis le lancement, relu deux fois par seconde.
  const debut = useRef(0);
  const [ecoule, setEcoule] = useState(0);
  const plusHaut = useRef(0);
  useEffect(() => {
    if (!enCours) return;
    const t = setInterval(() => setEcoule(Date.now() - debut.current), 500);
    return () => clearInterval(t);
  }, [enCours]);
  // Cases cochées : corrections et points à vérifier d'office, pas les suggestions.
  const [choix, setChoix] = useState<Set<number>>(() => choixParDefaut(revueInitiale));

  const parId = useMemo(() => new Map(etapes.map((e) => [e.id, e])), [etapes]);
  const restants = (() => {
    const r = creditsRestants(quota ? { limite: quota.limit ?? null, utilises: quota.usage ?? null } : null);
    return r == null ? null : Math.max(0, r - consommes);
  })();
  const soldeInsuffisant = restants != null && restants < COUT_PROJET_REVUE;

  const reportable = (a: AjustementRevue) => (conseilsDisponibles || notesDisponibles) && a.stepId != null && parId.has(a.stepId);
  const dejaRetenu = (a: AjustementRevue) =>
    !!revue && (revue.retenus.includes(a.numero) || conseils.some((c) => c.id === idConseil(revue.date, a.numero)));
  const aReporter = revue ? revue.ajustements.filter((a) => choix.has(a.numero) && reportable(a) && !dejaRetenu(a)) : [];

  async function lancer() {
    const ok = await dialog.confirm(
      [
        `Le chef IA va relire tout votre projet. La relecture dure en général 2 à 3 minutes et coûte ${libelleCredits(COUT_PROJET_REVUE)} IA.`,
        'Gardez cette page ouverte pendant la relecture.',
        revue
          ? conseilsDisponibles
            ? 'Elle remplacera la relecture affichée (les conseils déjà retenus restent sur les étapes).'
            : 'Elle remplacera la relecture affichée (les points déjà ajoutés aux étapes restent).'
          : null,
        'Lancer la relecture ?',
      ]
        .filter(Boolean)
        .join('\n\n'),
      { largeur: 'large', focus: 'annuler' },
    );
    if (!ok) return;
    debut.current = Date.now();
    plusHaut.current = 0;
    setEcoule(0);
    setEnCours(true);
    setAvance(null);
    let erreur: string | null = null;
    let fin: { revue: RevueEnregistree; garde: boolean } | null = null;
    try {
      const res = await fetch('/api/projet/revue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ projectId }),
      });
      if (!res.ok || !res.body || !(res.headers.get('content-type') ?? '').includes('ndjson')) {
        const corps = await res.json().catch(() => null);
        erreur = (corps as { erreur?: string } | null)?.erreur ?? 'La relecture a échoué, réessayez.';
      } else {
        const lecteur = res.body.getReader();
        const decodeur = new TextDecoder();
        let tampon = '';
        for (;;) {
          const { done, value } = await lecteur.read();
          if (done) break;
          tampon += decodeur.decode(value, { stream: true });
          let i = tampon.indexOf('\n');
          while (i !== -1) {
            const ligne = tampon.slice(0, i).trim();
            tampon = tampon.slice(i + 1);
            i = tampon.indexOf('\n');
            if (!ligne) continue;
            let ev: { t?: string; ajustements?: number; caracteres?: number; revue?: RevueEnregistree; garde?: boolean; message?: string };
            try {
              ev = JSON.parse(ligne);
            } catch {
              continue;
            }
            if (ev.t === 'avance') setAvance({ ajustements: ev.ajustements ?? 0, caracteres: ev.caracteres ?? 0 });
            else if (ev.t === 'fin' && ev.revue) fin = { revue: ev.revue, garde: ev.garde === true };
            else if (ev.t === 'erreur') erreur = ev.message ?? 'La relecture a échoué, réessayez.';
          }
        }
        if (!fin && !erreur) erreur = 'La relecture a été interrompue. Si des crédits ont été débités, ils ont été rendus.';
      }
    } catch {
      erreur = 'La connexion a été coupée pendant la relecture. Rechargez la page : si la relecture a abouti, elle y est gardée.';
    } finally {
      setEnCours(false);
    }
    if (fin) {
      setRevue(fin.revue);
      setNonGardee(!fin.garde);
      setChoix(choixParDefaut(fin.revue));
      setConsommes((n) => n + COUT_PROJET_REVUE);
    } else if (erreur) {
      await dialog.alert(erreur);
    }
  }

  async function reporter() {
    if (!revue || !aReporter.length) return;
    if (conseilsDisponibles) {
      const nouveaux = aReporter.map((a) => {
        const e = parId.get(a.stepId as number);
        return conseilDepuisAjustement(a, revue.date, e ? { id: e.id, preparation: e.preparation, titre: e.titre } : undefined);
      });
      const maj: RevueEnregistree = { ...revue, retenus: [...new Set([...revue.retenus, ...aReporter.map((a) => a.numero)])] };
      if (await onRetenir(nouveaux, maj)) setRevue(maj);
      return;
    }
    // Une note par étape, enrichie ajustement après ajustement.
    const notes = new Map<number, string>();
    const tronques: number[] = [];
    const sansPlace: number[] = [];
    const retenus: number[] = [];
    for (const a of aReporter) {
      const id = a.stepId as number;
      const avant = notes.get(id) ?? parId.get(id)?.note ?? null;
      const r = ajouterAuPoint(avant, texteAjustement(a));
      if (!r) {
        sansPlace.push(a.numero);
        continue;
      }
      if (r.tronque) tronques.push(a.numero);
      notes.set(id, r.texte);
      retenus.push(a.numero);
    }
    if (!notes.size) {
      await dialog.alert('Les points à vérifier de ces étapes sont pleins : faites-y de la place avant d’ajouter ces ajustements.');
      return;
    }
    const nouvelle: RevueEnregistree = { ...revue, retenus: [...new Set([...revue.retenus, ...retenus])] };
    const ok = await mutate(
      async () => {
        const supabase = createClient();
        for (const [id, texte] of notes) {
          const { error } = await supabase.from('recipe_steps').update({ points_a_verifier: texte } as never).eq('id', id);
          if (error) return { error };
        }
        // Mémoire des ajustements reportés : best-effort (colonne absente → ignoré).
        await supabase.from('recipe_projects').update({ derniere_revue: nouvelle } as never).eq('recipe_id', projectId);
        return { error: null };
      },
      { errorLabel: 'Ajout aux points à vérifier' },
    );
    if (!ok) return;
    setRevue(nouvelle);
    const avertissements = [
      tronques.length ? `Ajustement(s) n° ${tronques.join(', ')} raccourci(s) : la note d’une étape est limitée à ${NOTE_VERIF_MAX.toLocaleString('fr-FR')} caractères.` : null,
      sansPlace.length ? `Ajustement(s) n° ${sansPlace.join(', ')} non ajouté(s) : la note de l’étape est pleine.` : null,
    ].filter(Boolean);
    if (avertissements.length) await dialog.alert(avertissements.join('\n'));
  }

  const libelleBouton = `${revue ? 'Demander une nouvelle relecture' : 'Faire relire par le chef IA'} · ${libelleCredits(COUT_PROJET_REVUE)} IA`;

  // Jamais de recul de la barre (passage de la lecture à la rédaction).
  const redaction = !!avance && avance.caracteres > 0;
  plusHaut.current = Math.max(plusHaut.current, progressionRevue(ecoule, redaction, avance?.ajustements ?? 0));
  const minutes = Math.floor(ecoule / 60_000);
  const secondes = Math.floor((ecoule % 60_000) / 1000);
  const duree = `${minutes} min ${String(secondes).padStart(2, '0')} s`;
  const libelleAttente =
    redaction && avance
      ? `Le chef IA rédige sa relecture… ${avance.ajustements ? `${avance.ajustements} ajustement${avance.ajustements > 1 ? 's' : ''} pour l’instant` : 'contrôles en cours'} · ${duree}`
      : `Le chef IA lit votre projet et ses essais… ${duree} (2 à 3 minutes en général)`;

  return (
    <section id="revue-mof" className="scroll-mt-28 space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 md:p-5">
      <div className="flex items-start gap-3">
        <span className="material-symbols-outlined text-[24px] text-primary">workspace_premium</span>
        <div className="flex-1">
          <h3 className="text-titre-sous text-primary">Relecture par le chef IA</h3>
          <p className="mt-1 text-[13px] text-on-surface-variant">
            Le chef IA relit tout le dessert — proportions, cuissons, quantités pour le format,
            montage, sécurité alimentaire, en tenant compte de vos fournées d’essai — et propose des ajustements. Vous choisissez ceux qui
            deviennent des {conseilsDisponibles ? 'conseils du chef IA, affichés sous les étapes' : 'points à vérifier sur les étapes'} ; rien
            n’est modifié dans la recette.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {acces ? (
          <button
            type="button"
            onClick={() => void lancer()}
            disabled={busy || enCours || !pretARelire || soldeInsuffisant || quota?.allowed === false}
            className={revue ? btnGhost : btnPrimary}
            title={
              !pretARelire
                ? 'Choisissez d’abord la recette d’au moins une préparation.'
                : soldeInsuffisant
                  ? `Il vous reste ${libelleCredits(restants ?? 0)} IA ; une relecture en demande ${COUT_PROJET_REVUE}.`
                  : undefined
            }
          >
            {libelleBouton}
          </button>
        ) : (
          <LockedAction message="La relecture par le chef IA n’est pas incluse dans votre formule." label="Faire relire par le chef IA">
            Faire relire par le chef IA
          </LockedAction>
        )}
        {acces && restants != null && (
          <span className="text-[12px] text-on-surface-variant">
            Il vous reste {libelleCredits(restants)} IA ce mois-ci.
            {soldeInsuffisant && (
              <>
                {' '}
                <Link href="/plans" className="underline">
                  Voir les formules
                </Link>
              </>
            )}
          </span>
        )}
      </div>
      {!pretARelire && <p className="text-[12px] text-secondary">Disponible dès qu’une préparation a sa recette.</p>}

      {conseilsSansEtape}

      {revue && (
        <div className="space-y-4">
          <div className="rounded-xl border border-primary/30 bg-surface-container-lowest p-4">
            <p className="font-semibold text-primary">{revue.verdict}</p>
            <p className="mt-1 text-[12px] text-on-surface-variant">
              Relecture du {dateTexte(revue.date)}
              {nonGardee ? ' — non gardée sur le projet (elle disparaîtra au rechargement de la page)' : ''}
            </p>
          </div>

          {revue.controles.length > 0 && (
            <details className="rounded-xl border border-outline-variant bg-surface-container-lowest p-3">
              <summary className="cursor-pointer text-[13px] font-semibold text-primary">
                Contrôles du chef ({revue.controles.length})
              </summary>
              <ul className="mt-2 space-y-1.5 text-[13px]">
                {revue.controles.map((c, i) => (
                  <li key={i} className="flex gap-2">
                    <span className={`material-symbols-outlined shrink-0 text-[18px] ${c.ok ? 'text-green-700' : 'text-error'}`}>
                      {c.ok ? 'check_circle' : 'error'}
                    </span>
                    <span>
                      <span className="font-semibold">{c.point}</span>
                      {c.detail ? ` — ${c.detail}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {revue.ajustements.length === 0 ? (
            <p className="text-[13px] text-green-700">Aucun ajustement proposé.</p>
          ) : (
            CATEGORIES_REVUE.map((cat) => {
              const liste = revue.ajustements.filter((a) => a.categorie === cat);
              if (!liste.length) return null;
              return (
                <div key={cat} className="space-y-2">
                  <p className="font-label-md text-[12px] uppercase tracking-widest text-secondary">
                    {LIBELLE_CATEGORIE[cat]} ({liste.length})
                  </p>
                  <ul className="space-y-2">
                    {liste.map((a) => {
                      const etape = a.stepId != null ? parId.get(a.stepId) : undefined;
                      const retenu = dejaRetenu(a);
                      const possible = reportable(a);
                      return (
                        <li key={a.numero} className={`rounded-xl border p-3 text-[13px] ${TEINTE[cat]}`}>
                          <label className={`flex items-start gap-3 ${possible && !retenu ? 'cursor-pointer' : ''}`}>
                            <input
                              type="checkbox"
                              className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                              checked={retenu || choix.has(a.numero)}
                              disabled={retenu || !possible || busy}
                              onChange={(e) =>
                                setChoix((s) => {
                                  const n = new Set(s);
                                  if (e.target.checked) n.add(a.numero);
                                  else n.delete(a.numero);
                                  return n;
                                })
                              }
                            />
                            <span className="flex-1 space-y-1">
                              <span className="block">
                                <span className="font-semibold">n° {a.numero}</span>
                                {' · '}
                                <span className="text-on-surface-variant">{etape?.libelle ?? a.partie}</span>
                              </span>
                              <span className="block">
                                {a.champ && <span className="font-semibold">{a.champ} : </span>}
                                {a.avant && (
                                  <>
                                    <span className="line-through opacity-70">{a.avant}</span>
                                    {' → '}
                                  </>
                                )}
                                <span className="font-semibold">{a.apres}</span>
                              </span>
                              {a.raison && <span className="block italic text-on-surface-variant">{a.raison}</span>}
                              {retenu && (
                                <span className="block text-[12px] text-green-700">
                                  {conseilsDisponibles ? 'Retenu : conseil affiché sous l’étape.' : 'Ajouté aux points à vérifier de l’étape.'}
                                </span>
                              )}
                              {!possible && !retenu && (
                                <span className="block text-[12px] text-secondary">
                                  {conseilsDisponibles || notesDisponibles
                                    ? 'Étape introuvable (modifiée depuis la relecture ?) : à reporter vous-même.'
                                    : 'Les conseils du chef IA ne sont pas encore disponibles sur ce site.'}
                                </span>
                              )}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })
          )}

          {revue.humain.length > 0 && (
            <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-3 text-[13px]">
              <p className="mb-1 font-semibold text-primary">À trancher par vous (le chef n’a pas de recommandation)</p>
              <ul className="list-disc space-y-1 pl-5">
                {revue.humain.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
          )}

          {revue.ajustements.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => void reporter()} disabled={busy || enCours || !aReporter.length} className={btnPrimary}>
                {aReporter.length
                  ? conseilsDisponibles
                    ? `Retenir ${aReporter.length} ajustement${aReporter.length > 1 ? 's' : ''} comme conseil${aReporter.length > 1 ? 's' : ''} du chef IA`
                    : `Ajouter ${aReporter.length} ajustement${aReporter.length > 1 ? 's' : ''} aux points à vérifier`
                  : 'Aucun ajustement à retenir'}
              </button>
            </div>
          )}

          <p className="text-[12px] text-on-surface-variant">
            Relecture faite par une IA : elle peut se tromper. Vérifiez chaque ajustement lors d’une fournée d’essai,
            en particulier ce qui touche aux cuissons, au refroidissement et à la conservation — vous restez l’auteur de
            la recette.
          </p>
        </div>
      )}

      {enCours && (
        // Voile plein écran : le site passe au second plan (flouté, assombri) et
        // la carte de progression, opaque, se lit en premier. Exception assumée
        // au spinner muet : 2 à 3 minutes d'attente, il faut savoir où l'on en est.
        <div
          role="status"
          className="no-print fixed inset-0 z-[100] flex items-center justify-center bg-on-surface/45 p-4 backdrop-blur-md"
        >
          <div className="w-full max-w-md rounded-3xl border border-primary/30 bg-surface-container-lowest p-6 text-center shadow-2xl md:p-8">
            <div className="flex justify-center">
              <Spinner size={84} label={libelleAttente} />
            </div>
            <p aria-hidden="true" className="mt-5 text-titre-sous text-primary">
              {redaction ? 'Le chef IA rédige sa relecture' : 'Le chef IA lit votre projet'}
            </p>
            <p aria-hidden="true" className="mt-2 text-body-md text-on-surface">
              {redaction && avance
                ? avance.ajustements
                  ? `${avance.ajustements} ajustement${avance.ajustements > 1 ? 's' : ''} rédigé${avance.ajustements > 1 ? 's' : ''} pour l’instant`
                  : 'Contrôles en cours'
                : 'Proportions, cuissons, quantités, montage, et vos fournées d’essai'}
            </p>
            <div
              role="progressbar"
              aria-label="Avancement de la relecture"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(Math.min(1, plusHaut.current) * 100)}
              className="mt-5 h-3 w-full overflow-hidden rounded-full bg-surface-container-high"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out"
                style={{ width: `${Math.round(Math.min(1, plusHaut.current) * 100)}%` }}
              />
            </div>
            <div aria-hidden="true" className="mt-2 flex justify-between text-body-md font-semibold tabular-nums text-primary">
              <span>{Math.round(Math.min(1, plusHaut.current) * 100)} %</span>
              <span>{duree}</span>
            </div>
            <p className="mt-4 text-[13px] text-on-surface-variant">
              Gardez cette page ouverte : la relecture prend 2 à 3 minutes.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

function choixParDefaut(r: RevueEnregistree | null): Set<number> {
  return new Set((r?.ajustements ?? []).filter((a) => a.categorie !== 'suggestion').map((a) => a.numero));
}
