'use client';

// Page publique des plans (spec §9.1, §9.2) — entièrement générée depuis la
// grille : ajouter une fonctionnalité en back-office la fait apparaître ici
// sans une ligne de code (critère d'acceptation 8).
//
// `'use client'` pour deux raisons, toutes deux liées à l'interaction, jamais
// à la donnée (qui vient intégralement des props, rendu serveur) :
//  - la bascule mensuel/annuel ;
//  - les boutons d'action, qui écrivent (`mc_start_trial`,
//    `subscription_requests`) et doivent réagir sans recharger la page.
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useDialog } from '@/components/Dialog';
import { formatDate } from '@/lib/format';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { CheckoutWaiverDialog } from '@/components/plans/CheckoutWaiverDialog';
import { CGV_VERSION } from '@/lib/cgv';
import { lignesCoutIA, type LigneCout } from '@/lib/credits-ia';
import {
  annualSaving,
  diffRights,
  formatRight,
  hasYearlyOption,
  rightScore,
  type Grid,
} from '@/lib/entitlements';
import type { PendingRequest } from '@/lib/entitlements-data';
import type { ChangementProgramme } from '@/lib/billing-data';

export function PlansPage({
  grid,
  planIds,
  connecte,
  currentPlanCode,
  currentPlanEndsAt,
  currentPlanDaysLeft,
  essaiActif,
  trialConsumed,
  trialDays,
  pending,
  abonnementStripe,
  changementProgramme,
}: {
  grid: Grid;
  planIds: Record<string, number>;
  connecte: boolean;
  currentPlanCode: string | null;
  // Échéance de la formule actuelle — pour dater le message de descente
  // programmée (« vous gardez votre formule jusqu'au [date] »), sans quoi le
  // membre confirmait un changement sans savoir quand il prend effet.
  currentPlanEndsAt: string | null;
  // Jours restants de l'essai en cours (même calcul que « Mon forfait »).
  currentPlanDaysLeft: number | null;
  // Changement de formule déjà programmé (échéancier Stripe), lu par la page
  // serveur — jamais recalculé ici. Le bouton d'action reste actif même
  // quand il est renseigné : reprogrammer une descente ou monter en gamme
  // remplacent proprement l'échéancier existant côté serveur (§3.3 du plan
  // de test JEP-29) — bloquer le bouton retirerait une possibilité qui
  // fonctionne déjà. Sert seulement à prévenir le membre AVANT qu'il
  // remplace un changement en cours sans le savoir.
  changementProgramme: ChangementProgramme | null;
  // Abonnement courant de type TRIAL (§12 de docs/abonnements.md — la
  // colonne visible n'est alors pas forcément « Pro » mais un plan
  // technique d'essai, ex. « Essai Plan Pro ») : conditionne le remplacement
  // de « Rétrograder » par « Annuler mon essai » / « S'abonner ».
  essaiActif: boolean;
  trialConsumed: boolean;
  trialDays: number;
  pending: PendingRequest | null;
  // L'abonnement courant est un abonnement Stripe (`provider = 'stripe'`),
  // donc modifiable en ligne. Faux pour un essai, un don administrateur ou
  // un reliquat de l'ancienne simulation : ceux-là n'ont rien à changer chez
  // Stripe, et gardent le parcours de demande traité à la main.
  abonnementStripe: boolean;
}) {
  const router = useRouter();
  const dialog = useDialog();
  const [annuel, setAnnuel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [demandeEnCours, setDemandeEnCours] = useState(pending);

  const plans = useMemo(
    () => [...grid.plans].filter((p) => p.active || p.code === currentPlanCode).sort((a, b) => a.orderIndex - b.orderIndex),
    [grid.plans, currentPlanCode],
  );
  const sections = useMemo(() => {
    const visibles = grid.features.filter((f) => f.visible);
    const map = new Map<string, typeof visibles>();
    for (const f of visibles) {
      const liste = map.get(f.section) ?? [];
      liste.push(f);
      map.set(f.section, liste);
    }
    return [...map.entries()].sort(([, a], [, b]) => a[0].sectionOrder - b[0].sectionOrder);
  }, [grid.features]);

  // Bascule masquée pour un abonné Stripe : un changement de FORMULE ne
  // change pas de PÉRIODICITÉ (la route la lit sur l'abonnement), et laisser
  // la bascule afficher un tarif annuel à un abonné mensuel — ou l'inverse —
  // ferait annoncer un montant qui n'est pas celui qui sera prélevé.
  // Changer de périodicité reste hors périmètre de la phase 1.
  const bascule = hasYearlyOption(plans) && !abonnementStripe;
  const currentIndex = plans.findIndex((p) => p.code === currentPlanCode);

  async function essayer(planCode: string, planLabel: string) {
    const ok = await dialog.confirm(
      `Essai gratuit de ${trialDays} jours sur ${planLabel}, sans moyen de paiement — un seul essai possible par ` +
        `membre, toutes formules confondues. Continuer ?`,
      { okLabel: 'Démarrer mon essai', cancelLabel: 'Annuler' },
    );
    if (!ok) return;
    setBusy(true);
    try {
      const r = await fetch('/api/plans/essayer', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ plan: planCode }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        dialog.alert(data?.erreur || "L'essai n'a pas pu démarrer.");
        return;
      }
      await dialog.alert(`Essai démarré : profitez de ${trialDays} jours de ${planLabel} gratuitement.`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function demander(planCode: string, periodicite: 'MONTHLY' | 'YEARLY') {
    if (demandeEnCours) {
      dialog.alert(
        `Vous avez déjà une demande en attente pour ${demandeEnCours.planCode}. Un administrateur va la traiter.`,
      );
      return;
    }
    const planId = planIds[planCode];
    if (!planId) return;
    setBusy(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push('/connexion?next=/plans');
        return;
      }
      const { data, error } = await supabase
        .from('subscription_requests')
        .insert({ user_id: user.id, plan_id: planId, periodicity: periodicite } as never)
        .select('id, created_at')
        .single();
      if (error || !data) {
        dialog.alert('Erreur : ' + (error?.message ?? 'demande refusée'));
        return;
      }
      setDemandeEnCours({ id: (data as { id: number }).id, planCode, createdAt: (data as { created_at: string }).created_at });
      await dialog.alert('Votre demande a été transmise. Un administrateur la traitera prochainement.');
    } finally {
      setBusy(false);
    }
  }

  // Souscription réelle (JEP-29) : ouvre une session Stripe Checkout après
  // acceptation des CGV et demande d'accès immédiat (`CheckoutWaiverDialog`,
  // deux cases, revérifiées par la route avec la version des CGV). Remplace
  // l'ancienne simulation par code (`mc_simulate_subscribe`, §13 de
  // docs/abonnements.md) — retirée avec ce lot, comme annoncé.
  //
  // N'écrit RIEN elle-même : `subscriptions` n'est mis à jour que par le
  // webhook, une fois le paiement réellement confirmé (cf.
  // app/api/webhooks/stripe/route.ts). Un membre qui ferme l'onglet Stripe
  // n'est pas abonné.
  const [waiverPlan, setWaiverPlan] = useState<{ code: string; label: string; mode: 'souscription' | 'montee' } | null>(null);

  // Plan passé en argument plutôt que relu dans l'état : la fenêtre est
  // fermée juste avant l'appel, et dépendre de la valeur encore capturée par
  // la fermeture serait une subtilité de plus à retenir pour rien.
  async function demarrerAbonnement(code: string) {
    setBusy(true);
    try {
      const r = await fetch('/api/abonnement/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          plan: code,
          periodicite: annuel ? 'YEARLY' : 'MONTHLY',
          cgvVersion: CGV_VERSION,
          accesImmediat: true,
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data?.url) {
        dialog.alert(data?.erreur || "Impossible d'ouvrir la page de paiement, réessayez.");
        return;
      }
      // Redirection pleine page vers Stripe Checkout : pas de router.push, on
      // quitte l'application le temps du paiement. `busy` reste vrai jusqu'au
      // départ effectif, pour ne pas laisser la page cliquable entre-temps.
      window.location.href = data.url;
    } catch {
      dialog.alert('Connexion impossible, réessayez.');
    } finally {
      setBusy(false);
    }
  }

  // `consentements` : vrai seulement quand l'appel vient de la fenêtre de
  // souscription (montée), où les deux cases ont été cochées. Une descente
  // n'engage rien et ne passe pas par elle — on n'envoie alors aucun
  // consentement que le membre n'aurait pas donné.
  async function changerFormule(planCode: string, planLabel: string, consentements: boolean) {
    setBusy(true);
    try {
      const r = await fetch('/api/abonnement/changer', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        // Pas de périodicité transmise : la route la lit sur l'abonnement
        // lui-même. L'envoyer d'ici ferait dépendre une facturation de la
        // position d'une bascule d'affichage.
        body: JSON.stringify({
          plan: planCode,
          ...(consentements ? { cgvVersion: CGV_VERSION, accesImmediat: true } : {}),
          // Jeton par CLIC : deux envois du même clic ne débitent qu'une fois,
          // une reprise après « changez de carte » repart à neuf.
          jeton: crypto.randomUUID(),
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        dialog.alert(data?.erreur || "Le changement de formule n'a pas pu aboutir.");
        return;
      }
      // Montée en attente d'une confirmation bancaire (3-D Secure, JEP-361) :
      // rien n'est encore facturé ni changé. La facture de prorata, hébergée
      // par Stripe, est l'endroit où le membre la donne ; une fois payée,
      // Stripe applique la nouvelle formule et le webhook la pose ici.
      if (typeof data?.confirmation === 'string') {
        const ok = await dialog.confirm(
          `Votre banque demande de confirmer le paiement de la différence pour passer à ${planLabel}. ` +
            'La page de paiement sécurisée de Stripe va s’ouvrir dans un nouvel onglet pour le valider ' +
            '(application bancaire ou code reçu). ' +
            'Tant que ce paiement n’est pas confirmé, votre formule actuelle est inchangée et rien n’est débité.' +
            (data?.avertissement ? `\n\n${data.avertissement}` : ''),
          { okLabel: 'Confirmer le paiement', cancelLabel: 'Plus tard', largeur: 'large' },
        );
        if (ok) {
          // **Nouvel onglet, pas une redirection** : contrairement à Checkout
          // (`success_url`), la facture hébergée par Stripe ne sait pas renvoyer
          // vers le site une fois payée — le membre y restait bloqué. L'onglet
          // du site reste donc ouvert derrière, et se resynchronise au retour.
          // Ouvert juste après le clic (activation utilisateur encore valable) ;
          // bloqué malgré tout par le navigateur → départ pleine page, comme
          // avant : le paiement ne doit jamais être empêché.
          const onglet = window.open(data.confirmation, '_blank');
          if (!onglet) {
            window.location.href = data.confirmation;
            return;
          }
          // Pas de `noopener` dans `window.open` (il rendrait toujours `null`,
          // indiscernable d'un blocage) : le lien est coupé à la main.
          try {
            onglet.opener = null;
          } catch {
            /* onglet déjà sur une autre origine : rien à couper */
          }
          // Au retour sur l'onglet du site : resynchronisation, puis une seconde
          // quelques secondes plus tard — le palier n'est posé que par le
          // webhook, qui peut arriver juste après le retour.
          const auRetour = () => {
            if (document.visibilityState !== 'visible') return;
            document.removeEventListener('visibilitychange', auRetour);
            router.refresh();
            window.setTimeout(() => router.refresh(), 4000);
          };
          document.addEventListener('visibilitychange', auRetour);
          await dialog.alert(
            'Validez le paiement dans l’onglet Stripe, puis revenez sur cet onglet : votre formule se mettra ' +
              'à jour d’elle-même. Si elle n’a pas encore changé, actualisez la page après quelques secondes.',
          );
          router.refresh();
          return;
        }
        await dialog.alert(
          'Changement non confirmé : votre formule actuelle est inchangée. Il sera abandonné de lui-même ' +
            'faute de confirmation ; vous pourrez recommencer depuis cette page.',
        );
        router.refresh();
        return;
      }
      await dialog.alert(
        data?.immediat
          ? // Comme au retour de Checkout : le paiement est fait, mais c'est le
            // webhook qui pose le palier. Annoncer « vous êtes passé à X »
            // alors que la grille rafraîchie affiche encore l'ancienne formule
            // ferait douter le membre de ce qu'il vient de payer.
            `Paiement accepté — la différence a été facturée au prorata. Votre formule ${planLabel} ` +
              `s'active dans quelques instants.`
          : `Changement programmé : vous gardez votre formule actuelle jusqu'au ${formatDate(data?.effetLe)}, ` +
              `puis vous passerez à ${planLabel}.`,
      );
      if (data?.avertissement) await dialog.alert(data.avertissement);
      router.refresh();
    } catch {
      // Même filet que `demarrerAbonnement` : sans lui, un échec réseau
      // éteignait le voile sans un mot, et remontait en rejet non capturé
      // par le `void` de l'appelant.
      dialog.alert('Connexion impossible, réessayez.');
    } finally {
      setBusy(false);
    }
  }

  async function retrograder(planCode: string) {
    if (!currentPlanCode) return;
    const changements = diffRights(grid.rights[currentPlanCode] ?? {}, grid.rights[planCode] ?? {}).filter(
      (c) => !c.favorable,
    );
    // `diffRights` vient du back-office (§8.1), où toute baisse de quota
    // entre deux VERSIONS d'un même plan mérite d'être signalée à l'admin —
    // même sans perte d'accès. Ici, entre deux PLANS distincts, un quota
    // simplement réduit (illimité → 5, 20/mois → 10/mois) n'est pas une
    // perte : le membre garde la fonctionnalité. Seul un score à -1
    // (`rightScore`, droit `NO`) est une vraie disparition — distinguer les
    // deux, sans quoi « vous perdrez » ment sur ce qui reste accessible
    // (constaté le 22/09 en testant une descente Pro → Plus : « Ajustement
    // par IA » et « Partager mon carnet » listés comme perdus alors qu'ils
    // restent utilisables, seulement à un quota moindre).
    const libelle = (c: (typeof changements)[number]) => {
      const f = grid.features.find((x) => x.key === c.featureKey);
      return f?.label ?? null;
    };
    const perdu = changements
      .filter((c) => rightScore(c.after) === -1)
      .map(libelle)
      .filter((v): v is string => !!v)
      .map((label) => `— ${label}`);
    const reduit = changements
      .filter((c) => rightScore(c.after) !== -1)
      .map(libelle)
      .filter((v): v is string => !!v)
      .map((label) => `— ${label}`);
    const blocs = [
      perdu.length ? `Vous perdrez :\n${perdu.join('\n')}` : null,
      reduit.length ? `Vos quotas seront réduits pour :\n${reduit.join('\n')}` : null,
    ].filter((b): b is string => !!b);
    const texte = blocs.length
      ? `En repassant à ${planCode} :\n\n${blocs.join('\n\n')}\n\nContinuer ?`
      : `Repasser à ${planCode} ?`;
    const plan = plans.find((p) => p.code === planCode);
    // Datée quand on la connaît : « jusqu'à son échéance » sans date laissait
    // le membre confirmer sans savoir quand le changement prend effet — la
    // date exacte est celle que le serveur appliquera de toute façon
    // (`app/api/abonnement/changer`), afficher autre chose mentirait.
    const echeance = currentPlanEndsAt ? formatDate(currentPlanEndsAt) : null;
    const complement = abonnementStripe
      ? `\n\nVous gardez votre formule actuelle jusqu’${echeance ? `au ${echeance}` : 'à son échéance'} ; aucun remboursement au prorata.`
      : '';
    // Remplace, plutôt que d'empiler, un changement déjà programmé (§3.3) —
    // le membre doit le savoir avant de confirmer, pas le découvrir après.
    const avertissementProgramme = changementProgramme
      ? `\n\nCeci remplacera le passage à ${changementProgramme.planLabel} déjà programmé le ${formatDate(changementProgramme.effectiveAt)}.`
      : '';
    const ok = await dialog.confirm(texte + complement + avertissementProgramme);
    if (!ok) return;
    if (abonnementStripe) {
      // Redescendre vers la formule GRATUITE n'est pas un changement de
      // tarif : elle n'a pas de prix chez Stripe, il n'y a rien à programmer.
      // C'est une résiliation — l'abonnement s'arrête à l'échéance et le
      // membre retombe sur la formule par défaut, ce que la ligne DEFAULT
      // assure déjà toute seule.
      if (plan?.isDefault) await resilier();
      else await changerFormule(planCode, plan?.label ?? planCode, false);
      return;
    }
    await demander(planCode, annuel ? 'YEARLY' : 'MONTHLY');
  }

  async function resilier() {
    setBusy(true);
    try {
      const r = await fetch('/api/abonnement/resilier', { method: 'POST' });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        dialog.alert(data?.erreur || "La résiliation n'a pas pu aboutir.");
        return;
      }
      await dialog.alert(
        data?.finPeriode
          ? `Résiliation enregistrée : vous gardez votre formule jusqu'au ${formatDate(data.finPeriode)}.`
          : 'Résiliation enregistrée.',
      );
      router.refresh();
    } catch {
      dialog.alert('Connexion impossible, réessayez.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <LoadingOverlay visible={busy} />
      {waiverPlan && (
        <CheckoutWaiverDialog
          planLabel={waiverPlan.label}
          introduction={
            waiverPlan.mode === 'montee'
              ? `La différence avec votre formule actuelle sera facturée immédiatement, au prorata du temps ` +
                `restant sur la période en cours, sur votre moyen de paiement enregistré.` +
                // Une montée annule l'échéancier existant (cf. app/api/abonnement/
                // changer, remis en place seulement si le paiement échoue) — le
                // membre doit le savoir avant de confirmer.
                (changementProgramme
                  ? ` Ceci annulera le passage à ${changementProgramme.planLabel} déjà programmé le ${formatDate(changementProgramme.effectiveAt)}.`
                  : '')
              : 'Vous allez être redirigé vers notre prestataire de paiement (Stripe) pour finaliser votre abonnement.'
          }
          libelleAction={waiverPlan.mode === 'montee' ? 'Confirmer le changement' : 'Continuer vers le paiement'}
          onClose={() => setWaiverPlan(null)}
          onConfirm={() => {
            const { code, label, mode } = waiverPlan;
            setWaiverPlan(null);
            if (mode === 'montee') void changerFormule(code, label, true);
            else void demarrerAbonnement(code);
          }}
        />
      )}
      <h1 className="mb-2 text-center font-display text-primary text-titre-page">Nos formules</h1>
      {
        // Un visiteur non connecté ignore encore s'il a déjà consommé son
        // essai (trialConsumed vaut toujours faux dans ce cas) : la phrase
        // reste affichée par défaut, ce qui est correct. Pour un membre
        // connecté, elle mentait dès que plus aucune colonne ne propose
        // « Essayer » — essai déjà consommé ou en cours (constaté en testant
        // §3.2 du plan de test JEP-29 sur un membre déjà abonné, 23/09).
        // Même logique que `peutEssayer` dans `UsageCard.tsx`.
        !essaiActif && !trialConsumed && grid.plans.some((p) => p.trialAllowed) && (
          <p className="mb-8 text-center text-sm text-on-surface-variant">
            Un essai gratuit de {trialDays} jours, sans moyen de paiement, sur les formules qui le proposent — un
            seul essai par membre, toutes formules confondues.
          </p>
        )
      }

      {changementProgramme && (
        // Le bouton reste actif malgré ce bandeau (cf. le commentaire de la
        // prop) : il informe avant de remplacer, il ne bloque pas.
        <p className="mx-auto mb-8 max-w-xl rounded-lg border border-outline-variant bg-surface-container-low px-4 py-3 text-center text-sm text-on-surface-variant">
          Passage à <strong>{changementProgramme.planLabel}</strong> déjà programmé le{' '}
          {formatDate(changementProgramme.effectiveAt)}. Un nouveau changement ci-dessous le remplacera.
        </p>
      )}

      {bascule && (
        <div className="mb-10 flex items-center justify-center gap-3">
          <span className={!annuel ? 'font-semibold text-primary' : 'text-on-surface-variant'}>Mensuel</span>
          <button
            type="button"
            role="switch"
            aria-checked={annuel}
            onClick={() => setAnnuel((v) => !v)}
            className={`relative h-7 w-12 rounded-full transition-colors ${annuel ? 'bg-primary' : 'bg-outline-variant'}`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${annuel ? 'translate-x-6' : 'translate-x-1'}`}
            />
          </button>
          <span className={annuel ? 'font-semibold text-primary' : 'text-on-surface-variant'}>Annuel</span>
        </div>
      )}

      {demandeEnCours && (
        <p className="mb-6 rounded-lg bg-surface-container p-3 text-center text-sm text-on-surface-variant">
          Demande en attente pour {demandeEnCours.planCode} — un administrateur va la traiter.
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            {/* Trois `<tr>` plutôt qu'un seul avec un bloc flex par colonne :
                l'ancienne version empilait titre + accroche + prix + bouton
                dans une seule cellule par formule, alignés par un
                `flex-col justify-between` — ça alignait bien les titres en
                haut et les boutons en bas, mais le PRIX, lui, suit
                directement l'accroche dans le flux : une accroche plus
                longue sur une colonne (ex. « Essai Plan Pro », qui passe sur
                deux lignes) décale son prix vers le bas sans décaler celui
                des colonnes voisines. Une ligne de tableau par nature de
                contenu aligne chaque ligne indépendamment des autres — la
                hauteur d'une ligne suit sa cellule la plus haute, jamais
                celle de la ligne suivante — donc prix et boutons restent à
                la même hauteur d'une colonne à l'autre quelle que soit la
                longueur de l'accroche. */}
            <tr>
              <th className="w-1/4 p-4 pb-1 text-left align-top" />
              {plans.map((p) => (
                <th key={p.code} className="p-4 pb-1 text-center align-top">
                  <p className="font-label-md text-[17px] text-primary">{p.label}</p>
                  {p.tagline && <p className="mt-0.5 text-xs text-on-surface-variant">{p.tagline}</p>}
                </th>
              ))}
            </tr>
            <tr>
              <th className="w-1/4 px-4 pb-1 text-left align-top" />
              {plans.map((p) => {
                const tarif = annuel ? p.priceYearly : p.priceMonthly;
                const eco = bascule ? annualSaving(p.priceMonthly, p.priceYearly) : null;
                return (
                  <th key={p.code} className="px-4 pb-1 text-center align-top">
                    <p className="font-headline-md text-2xl">
                      {tarif === null ? (p.isDefault ? 'Gratuit' : '—') : tarif === 0 ? 'Gratuit' : `${tarif.toFixed(2)} €`}
                      {tarif !== null && tarif > 0 && (
                        <span className="text-sm font-normal text-on-surface-variant">
                          {' '}
                          / {annuel ? 'an' : 'mois'}
                        </span>
                      )}
                    </p>
                    {annuel && eco !== null && <p className="text-xs text-tertiary">Soit {eco} % d’économie</p>}
                  </th>
                );
              })}
            </tr>
            <tr>
              <th className="w-1/4 px-4 pb-4 text-left align-top" />
              {plans.map((p) => {
                const tarif = annuel ? p.priceYearly : p.priceMonthly;
                return (
                  <th key={p.code} className="px-4 pb-4 text-center align-top">
                    <BoutonPlan
                      plan={p}
                      connecte={connecte}
                      estCourant={p.code === currentPlanCode}
                      inferieur={currentIndex >= 0 && p.orderIndex < plans[currentIndex].orderIndex}
                      essaiActif={essaiActif}
                      joursRestants={currentPlanDaysLeft}
                      trialConsumed={trialConsumed}
                      // Sans tarif configuré pour cette formule, « S'abonner »
                      // n'a rien à proposer — jamais affiché dans ce cas
                      // (un essai reste possible, lui, sans moyen de paiement).
                      aUnTarif={tarif !== null}
                      onEssayer={() => essayer(p.code, p.label)}
                      onAbonner={() =>
                        setWaiverPlan({
                          code: p.code,
                          label: p.label,
                          mode: abonnementStripe ? 'montee' : 'souscription',
                        })
                      }
                      onRetrograder={() => retrograder(p.code)}
                    />
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sections.map(([section, features]) => (
              <FragmentSection key={section} section={section} features={features} plans={plans} grid={grid} />
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-center text-xs text-on-surface-variant">TVA non applicable, art. 293 B du CGI.</p>
    </div>
  );
}

function FragmentSection({
  section,
  features,
  plans,
  grid,
}: {
  section: string;
  features: Grid['features'];
  plans: Grid['plans'];
  grid: Grid;
}) {
  return (
    <>
      <tr className="bg-surface-container">
        {/* Le tableau défile horizontalement sous 720 px : sans `sticky`, le titre de
            rubrique défilait avec lui et n'en montrait plus que la fin. Le fond reste
            sur toute la largeur ; le texte reste collé à gauche, dans la largeur visible. */}
        <td colSpan={plans.length + 1} className="p-0 font-label-md text-[14px] text-primary">
          <span className="sticky left-0 block w-[calc(100vw-2rem)] max-w-full p-3 sm:w-auto">{section}</span>
        </td>
      </tr>
      {[...features]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .flatMap((f) => {
          // JEP-405 : une fonction d'IA ne montre pas un plafond mensuel mais
          // ce qu'elle COÛTE en crédits (une ligne par usage, fourchette quand
          // un calcul précède l'imputation). Textes calculés depuis la grille
          // de `lib/credits-ia.ts`, jamais saisis en base.
          const couts = lignesCoutIA(f.key);
          const lignes: { cle: string; label: string; cout: LigneCout | null }[] = couts
            ? couts.map((c, i) => ({ cle: `${f.key}:${i}`, label: c.label ?? f.label, cout: c }))
            : [{ cle: f.key, label: f.label, cout: null }];
          return lignes.map(({ cle, label, cout }) => (
            <tr key={cle} className="border-b border-outline-variant/50">
              <td className="sticky left-0 z-10 min-w-[8.5rem] bg-surface p-3 text-on-surface-variant shadow-[2px_0_0_0_rgb(0_0_0/0.06)] sm:shadow-none" title={f.description ?? undefined}>
                {label}
              </td>
              {plans.map((p) => {
                const right = grid.rights[p.code]?.[f.key];
                // JEP-55 : un plan inactif ne peut apparaître dans `plans` que
                // s'il est le plan courant du membre affiché (filtre au-dessus,
                // `p.active || p.code === currentPlanCode`) — c'est donc,
                // structurellement, la colonne d'un plan technique d'essai
                // (§12 docs/abonnements.md), jamais une formule qu'on peut
                // souscrire. Pas de champ dédié à ajouter : l'invariant existe
                // déjà.
                const texte = formatRight(right, f, !p.active);
                return (
                  <td key={p.code} className="p-3 text-center">
                    {right?.value === 'NO' || (cout && !right) ? (
                      <span className="text-on-surface-variant/50">—</span>
                    ) : cout && right ? (
                      <>
                        <span className="font-semibold text-on-surface">{cout.texte}</span>
                        <span className="mt-0.5 block text-xs font-normal text-on-surface-variant">{cout.precision}</span>
                      </>
                    ) : right.value === 'YES' ? (
                      <span className="material-symbols-outlined align-middle text-tertiary">check</span>
                    ) : (
                      <span className="font-semibold text-on-surface">{texte}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ));
        })}
    </>
  );
}

function BoutonPlan({
  plan,
  connecte,
  estCourant,
  inferieur,
  essaiActif,
  joursRestants,
  trialConsumed,
  aUnTarif,
  onEssayer,
  onAbonner,
  onRetrograder,
}: {
  plan: Grid['plans'][number];
  connecte: boolean;
  estCourant: boolean;
  inferieur: boolean;
  // Abonnement courant de type TRIAL : « Rétrograder » (pensé pour une
  // vraie rétrogradation d'abonnement payant, avec file d'attente admin)
  // n'a pas de sens ici — la formule par défaut propose d'annuler l'essai,
  // les autres de souscrire directement (§ conversation du 01/09).
  essaiActif: boolean;
  joursRestants: number | null;
  trialConsumed: boolean;
  // Un tarif est configuré pour cette formule (périodicité affichée) —
  // sans lui, « S'abonner » n'a rien à proposer et ne s'affiche jamais.
  // L'essai, lui, ne demande aucun moyen de paiement : il reste possible.
  aUnTarif: boolean;
  onEssayer: () => void;
  onAbonner: () => void;
  onRetrograder: () => void;
}) {
  const cls =
    'w-full rounded-pill px-4 py-2 text-[13px] font-semibold transition-colors disabled:opacity-50';
  const clsSecondaire = `${cls} border border-outline-variant text-primary hover:bg-surface-container`;
  const clsPrincipal = `${cls} bg-primary text-on-primary hover:shadow-lg`;

  // Pendant un essai, la formule essayée est bien la formule courante, mais
  // « Votre plan actuel » (inactif) y fermait la seule porte vers
  // l'abonnement payant à cette même formule (JEP-264) : elle est traitée
  // plus bas, avec les autres formules d'un membre en essai.
  if (estCourant && !essaiActif) {
    return (
      <button type="button" disabled className={`${cls} bg-surface-container text-on-surface-variant`}>
        Votre plan actuel
      </button>
    );
  }
  if (!connecte) {
    // Ni essai ni tarif à proposer (la formule par défaut, typiquement) :
    // le geste qui reste est de rejoindre le site, pas de « s'abonner » à
    // une formule gratuite par construction — même lien que « Créer un
    // compte » de l'en-tête.
    if (!plan.trialAllowed && !aUnTarif) {
      return (
        <Link href="/connexion?inscription=1" className={`block text-center ${clsSecondaire}`}>
          Créer un compte
        </Link>
      );
    }
    // Mêmes boutons qu'un membre qui n'a pas encore utilisé son essai
    // (JEP-263) — l'un n'excluait pas l'autre. Liens vers la connexion :
    // essai comme souscription exigent un compte, rien n'est lancé sans
    // session. Un visiteur dont l'adresse a déjà servi à un essai verra
    // « Essayer gratuitement » tant qu'il n'est pas connecté : inévitable.
    if (plan.trialAllowed) {
      return (
        <div className="flex flex-col gap-2">
          <Link href="/connexion?next=/plans" className={`block text-center ${clsPrincipal}`}>
            Essayer gratuitement
          </Link>
          {aUnTarif && (
            <Link href="/connexion?next=/plans" className={`block text-center ${clsSecondaire}`}>
              S&apos;abonner
            </Link>
          )}
        </div>
      );
    }
    return (
      <Link href="/connexion?next=/plans" className={`block text-center ${clsPrincipal}`}>
        S&apos;abonner
      </Link>
    );
  }
  if (essaiActif) {
    // La formule par défaut n'a pas de tarif : le seul geste possible est
    // de renoncer à l'essai, jamais réimplémenté ici (doctrine §10 —
    // « actions dupliquées vers /plans, pas réimplémentées », dans l'autre
    // sens) — l'action réelle (confirmation, date de fin) vit dans « Mon
    // forfait », seul endroit qui connaît déjà l'abonnement en détail.
    if (plan.isDefault) {
      return (
        <Link href="/reglages/forfait" className={`block whitespace-nowrap px-2 text-center ${clsSecondaire}`}>
          Annuler mon essai
        </Link>
      );
    }
    // Formule essayée : « S'abonner » transforme l'essai en abonnement payant
    // à cette même formule (JEP-264), avec une mention pour la reconnaître —
    // c'est elle qui tenait lieu de « Votre plan actuel ». Placée SOUS le
    // bouton : au-dessus, elle décalait la colonne et désalignait les boutons
    // des autres formules.
    const reste =
      joursRestants === null ? '' : joursRestants === 0 ? '(dernier jour)' : `(${joursRestants} jour${joursRestants > 1 ? 's' : ''} restant${joursRestants > 1 ? 's' : ''})`;
    const mention = estCourant && (
      <p className="text-center text-xs font-semibold text-on-surface-variant">Essai en cours{reste && <span className="block">{reste}</span>}</p>
    );
    if (!aUnTarif) return mention || null;
    return (
      <div className="flex flex-col gap-2">
        <button type="button" onClick={onAbonner} className={clsPrincipal}>
          S&apos;abonner
        </button>
        {mention}
      </div>
    );
  }
  if (inferieur) {
    return (
      <button type="button" onClick={onRetrograder} className={clsSecondaire}>
        Rétrograder
      </button>
    );
  }
  if (plan.trialAllowed && !trialConsumed) {
    return (
      <div className="flex flex-col gap-2">
        <button type="button" onClick={onEssayer} className={clsPrincipal}>
          Essayer gratuitement
        </button>
        {aUnTarif && (
          <button type="button" onClick={onAbonner} className={clsSecondaire}>
            S&apos;abonner
          </button>
        )}
      </div>
    );
  }
  if (!aUnTarif) return null;
  return (
    <button type="button" onClick={onAbonner} className={clsPrincipal}>
      S&apos;abonner
    </button>
  );
}
