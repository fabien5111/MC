import type { Metadata } from 'next';
import { requireUser, getProfile, isAdmin, isManager, getUserIdentities, accountProvider } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MobileNav } from '@/components/MobileNav';
import { lireIdentiteProprietaire } from '@/lib/profil-identite-data';
import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { EmailChangeCard } from '@/components/profile/EmailChangeCard';
import { PasswordChangeCard } from '@/components/profile/PasswordChangeCard';
import { FollowingCard } from '@/components/profile/FollowingCard';
import { BookSharesCard } from '@/components/profile/BookSharesCard';
import { RecipeSharesCard } from '@/components/profile/RecipeSharesCard';
import { getVisibleHelpBlocks } from '@/lib/help';
import { NotificationPreferencesCard } from '@/components/profile/NotificationPreferencesCard';
import { UsageCard } from '@/components/profile/UsageCard';
import { CreditsIaHistorique } from '@/components/profile/CreditsIaHistorique';
import { getHistoriqueCredits } from '@/lib/credits-historique-data';
import { MesDemandesCard } from '@/components/profile/MesDemandesCard';
import { DeleteAccountCard } from '@/components/profile/DeleteAccountCard';
import { ExportDonneesCard } from '@/components/profile/ExportDonneesCard';
import { getFollowCounts, getFollowing } from '@/lib/follows';
import { getBookSharesGiven, getRecipeSharesGiven } from '@/lib/shares-data';
import { countPushDevices, getNotificationPreferences } from '@/lib/notifications-data';
import { clePubliquePush } from '@/lib/push-data';
import { getCurrentPlan, getGrid, getUsageReport, hasConsumedTrial } from '@/lib/entitlements-data';
import { getAbonnementStripeCourant, getChangementProgramme, getIdClientStripe } from '@/lib/billing-data';
import { getMesDemandes } from '@/lib/contact-member-data';
import { dernierChangementPseudo } from '@/lib/pseudo-data';
import { prochainChangementPseudo } from '@/lib/pseudo';

export const metadata: Metadata = { title: 'Réglages du compte | Je pâtisse !' };
export const dynamic = 'force-dynamic';

type SearchParams = { searchParams: Promise<{ impersonation?: string; abonnement?: string }> };

// Ce qui reste de l'ancien `/profil` une fois son contenu parti dans ses vraies
// maisons : les recettes et les favoris au carnet, le planning, les sessions et
// les courses en cuisine. Ce qui demeure ici est vraiment du réglage — avatar,
// bannière, biographie, liens.
//
// Ce n'est **pas** le profil public : celui-ci est la vitrine (ce qu'on montre
// aux autres), celui-là l'atelier (ce qu'on règle pour soi). Deux métiers
// différents, donc deux écrans — le profil public arrivera avec les
// abonnements, dont il est le prérequis.
export default async function ReglagesPage({ searchParams }: SearchParams) {
  const user = await requireUser('/reglages');
  // Motif de redirection depuis une page d'écriture (cf. requireWritableSession).
  const { impersonation, abonnement } = await searchParams;
  const meta = (user.user_metadata ?? {}) as {
    full_name?: string;
    name?: string;
    avatar_url?: string;
    picture?: string;
  };
  const fallbackName = meta.full_name || meta.name || user.email || '';
  const fallbackAvatar = meta.avatar_url || meta.picture || null;

  // Profil applicatif ; créé au vol s'il n'existe pas encore (1re connexion).
  // `email` et `provider` sont recopiés depuis la session : sans eux, le membre
  // s'affiche sans adresse dans Admin → Membres et la connexion « en tant que »
  // n'a plus d'adresse à qui adresser son lien temporaire.
  let profile = await getProfile(user.id);
  if (!profile) {
    const supabase = await createClient();
    await supabase.from('profiles').upsert({
      id: user.id,
      full_name: fallbackName,
      email: user.email ?? null,
      provider: accountProvider(user),
    });
    profile = await getProfile(user.id);
  }

  // Délai entre deux changements de pseudo (lib/pseudo.ts) : calculé ici, côté
  // serveur, pour que l'éditeur grise le message sans deviner une date.
  const echeancePseudo = prochainChangementPseudo(await dernierChangementPseudo(user.id));
  const identite = await lireIdentiteProprietaire(user.id);

  const admin = await isAdmin(user.id);
  const manager = await isManager(user.id);
  // Un compte lié à Google n'a pas forcément de mot de passe — présent
  // uniquement si une identité e-mail existe (inscription directe, ou compte
  // Google ayant ensuite lié un mot de passe).
  // `identities` n'est pas dans le JWT : cet appel-ci interroge réellement le
  // serveur d'authentification (cf. lib/auth.ts `getUserIdentities`). C'est
  // assumé pour cet écran, qui est rare — ne pas le reproduire ailleurs.
  const identities = await getUserIdentities();
  const hasPassword = identities ? identities.some((i) => i.provider === 'email') : true;

  const [followCounts, following, bookSharesGiven, recipeSharesGiven, notificationPrefs, usage, grid, currentPlan, trialConsumed, mesDemandes, abonnementStripeCourant, appareilsPush, helpBlocks, historiqueCredits] =
    await Promise.all([
      getFollowCounts(user.id),
      getFollowing(user.id),
      getBookSharesGiven(user.id),
      getRecipeSharesGiven(user.id),
      getNotificationPreferences(user.id),
      getUsageReport(user.id),
      getGrid(),
      getCurrentPlan(user.id),
      hasConsumedTrial(user.id, user.email),
      getMesDemandes(user.id),
      getAbonnementStripeCourant(user.id),
      countPushDevices(user.id),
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
      <Header />
      <main className="mx-auto mb-24 max-w-[1200px] px-margin-mobile md:px-margin-desktop">
        {abonnement === 'confirme' && (
          <p className="mt-6 flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant">
            <span className="material-symbols-outlined text-[20px]" aria-hidden>
              hourglass_top
            </span>
            {/* Le paiement est confirmé côté Stripe, mais c'est le webhook —
                asynchrone — qui écrit l'abonnement. Ne JAMAIS annoncer « activé »
                ici : au moment du retour de redirection, l'écriture peut ne pas
                avoir encore eu lieu. « Mon forfait » ci-dessous reflète l'état
                réel dès que le webhook est passé, sans action du membre. */}
            Paiement reçu — votre abonnement est en cours d&apos;activation, quelques instants suffisent.
          </p>
        )}
        {impersonation === 'lecture-seule' && (
          <p className="mt-6 flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant">
            <span className="material-symbols-outlined text-[20px]" aria-hidden>
              visibility
            </span>
            Cette page n&apos;est pas accessible en session de consultation (lecture seule).
          </p>
        )}
        <div className="pb-2 pt-12">
          <p className="font-label-md text-[10px] font-semibold uppercase tracking-[0.18em] text-outline">Mon compte</p>
          <h1 className="font-headline-lg text-primary text-titre-page">
            Réglages du compte
          </h1>
        </div>
        <ProfileHeader
          userId={user.id}
          profile={profile}
          fallbackName={fallbackName}
          fallbackAvatar={fallbackAvatar}
          isAdmin={admin}
          followCounts={followCounts}
          prochainChangementPseudo={echeancePseudo?.toISOString() ?? null}
          identite={identite}
        />
        <UsageCard
          usage={usage}
          grid={grid}
          currentPlan={currentPlan}
          trialConsumed={trialConsumed}
          hasStripeCustomer={!!(await getIdClientStripe(user.id))}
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
        {user.email && <EmailChangeCard email={user.email} hasPassword={hasPassword} />}
        {user.email && <PasswordChangeCard email={user.email} hasPassword={hasPassword} />}
        <FollowingCard userId={user.id} following={following} />
        <BookSharesCard ownerId={user.id} given={bookSharesGiven} />
        <RecipeSharesCard ownerId={user.id} given={recipeSharesGiven} />
        <NotificationPreferencesCard
          userId={user.id}
          preferences={notificationPrefs}
          backOffice={manager}
          clePushPublique={clePubliquePush()}
          appareilsPush={appareilsPush}
          helpBlocks={helpBlocks}
        />
        <MesDemandesCard demandes={mesDemandes} />
        {/* JEP-362 — ouvert à tous, administrateur compris (droit d'accès). */}
        <ExportDonneesCard />
        {/* JEP-33 — fermé à l'administrateur (la route le refuse aussi). */}
        {!admin && profile?.full_name && <DeleteAccountCard pseudo={profile.full_name} />}
      </main>
      <Footer />
      <MobileNav />
    </>
  );
}
