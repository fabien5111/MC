import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth';
import { getVisibleHelpBlocks } from '@/lib/help';
import { getCurrentPlan, getGrid, getUsageReport, hasConsumedTrial } from '@/lib/entitlements-data';
import { getAbonnementStripeCourant, getChangementProgramme, getIdClientStripe } from '@/lib/billing-data';
import { getHistoriqueCredits } from '@/lib/credits-historique-data';
import { UsageCard } from '@/components/profile/UsageCard';
import { CreditsIaHistorique } from '@/components/profile/CreditsIaHistorique';
import { Bandeaux } from '@/components/reglages/Bandeaux';

export const metadata: Metadata = { title: 'Forfait et crédits IA | Réglages du compte | Je pâtisse !' };
export const dynamic = 'force-dynamic';

// Rubrique Forfait et crédits IA : « Mon forfait » et l'historique des crédits.
export default async function ReglagesForfaitPage({
  searchParams,
}: {
  searchParams: Promise<{ abonnement?: string }>;
}) {
  const user = await requireUser('/reglages/forfait');
  const { abonnement } = await searchParams;

  const [usage, grid, currentPlan, trialConsumed, abonnementStripeCourant, idClientStripe, helpBlocks, historiqueCredits] =
    await Promise.all([
      getUsageReport(user.id),
      getGrid(),
      getCurrentPlan(user.id),
      hasConsumedTrial(user.id, user.email),
      getAbonnementStripeCourant(user.id),
      getIdClientStripe(user.id),
      getVisibleHelpBlocks('reglages', user.id),
      getHistoriqueCredits(user.id),
    ]);
  // Second temps, dépendant du premier : `getChangementProgramme` a besoin de
  // l'identifiant Stripe résolu ci-dessus, pas de raison de le lancer pour un
  // abonnement qui n'en est pas un (essai, don administrateur…).
  const changementProgramme = abonnementStripeCourant
    ? await getChangementProgramme(abonnementStripeCourant.subscriptionId)
    : null;

  return (
    <>
      <Bandeaux abonnement={abonnement} />
      <UsageCard
        usage={usage}
        grid={grid}
        currentPlan={currentPlan}
        trialConsumed={trialConsumed}
        hasStripeCustomer={!!idClientStripe}
        changementProgramme={changementProgramme}
      />
      {/* JEP-405 — table absente (migration pas jouée) : rien d'affiché. */}
      {historiqueCredits && (
        <CreditsIaHistorique
          periodes={historiqueCredits.periodes}
          importsExistants={historiqueCredits.importsExistants}
          helpBlocks={helpBlocks}
        />
      )}
    </>
  );
}
