import { lireIdentitePublique } from '@/lib/profil-identite-data';
import { ligneIdentite } from '@/lib/profil-identite';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCurrentUser, isAdmin, isManager } from '@/lib/auth';
import { getFavoriteIds } from '@/lib/favorites';
import {
  getPublicProfile,
  getPublicProfileStats,
  getPublicProfileDifficulties,
  getPublicProfileRecipes,
} from '@/lib/public-profile';
import { getGaleriePublique, getGalerieProprietaire } from '@/lib/galerie-profil-data';
import { BANDE_MAX } from '@/lib/galerie-profil';
import { EMPTY_PROFIL_PARAMS, filtresActifs, parseProfilParams, profilParamsToQuery } from '@/lib/profil-params';
import { getFollowCounts, isFollowing } from '@/lib/follows';
import { activeLinks, normalizeUrl } from '@/lib/profile-links';
import { getRecipeDefaultPhoto } from '@/lib/site';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MobileNav } from '@/components/MobileNav';
import { RetourContextuel } from '@/components/RetourContextuel';
import { RecipeCard } from '@/components/RecipeCard';
import { FollowButton } from '@/components/profile/FollowButton';
import { PartageProfilButton } from '@/components/profile/PartageProfilButton';
import { PublicRecipeFilters } from '@/components/profile/PublicRecipeFilters';
import { BandeRealisations, GaleriePublique } from '@/components/profile/GaleriePublique';
import { StockageEnLigneProvider } from '@/components/stockage/StockageEnLigneProvider';
import { stockageEnLigne } from '@/lib/stockage-en-ligne-data';
import { getEntitlements } from '@/lib/entitlements-data';
import { BandeProprietaire } from '@/components/profile/BandeProprietaire';
import { GalerieProprietaire } from '@/components/profile/GalerieProprietaire';
import { ImpersonateButton } from '@/components/admin/ImpersonateButton';

type Params = {
  params: Promise<{ handle: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { handle } = await params;
  const profile = await getPublicProfile(handle);
  // Compte désactivé (JEP-272) : même titre qu'un profil inexistant.
  // Profil anonyme d'un compte supprimé (JEP-33) : aucune vitrine, pour personne.
  const visible = profile && profile.status !== 'disabled' && profile.status !== 'deleted';
  return { title: visible ? `${profile.full_name || profile.username} | Je pâtisse !` : 'Profil introuvable' };
}

// La vitrine publique d'un pâtissier — pendant du carnet privé, mais un métier
// différent : rien de ce qui est un brouillon, un statut ou une action de
// modification n'y figure (cf. CLAUDE.md « Profil public »).
export default async function PublicProfilePage({ params, searchParams }: Params) {
  const { handle } = await params;
  const reglages = parseProfilParams(await searchParams);

  const profile = await getPublicProfile(handle);
  if (!profile || profile.status === 'deleted') notFound();
  // Compte désactivé (JEP-272, lot 2) : la vitrine disparaît comme si le
  // profil n'existait pas — sauf pour l'équipe, qui doit pouvoir constater.
  if (profile.status === 'disabled') {
    const viewer = await getCurrentUser();
    if (!viewer || !(await isManager(viewer.id))) notFound();
  }

  const surRecettes = reglages.onglet === 'recettes';
  const [user, stats, difficulties, recipes, galerie, favIds, followCounts, defaultPhoto, identite] = await Promise.all([
    getCurrentUser(),
    getPublicProfileStats(profile.id),
    surRecettes ? getPublicProfileDifficulties(profile.id) : Promise.resolve([]),
    surRecettes ? getPublicProfileRecipes(profile.id, reglages) : Promise.resolve([]),
    getGaleriePublique(profile.id),
    getFavoriteIds(),
    getFollowCounts(profile.id),
    getRecipeDefaultPhoto(),
    lireIdentitePublique(profile.id),
  ]);
  // Après le `getCurrentUser()` ci-dessus : `isFollowing` a besoin de son
  // résultat, donc hors du même `Promise.all`.
  const following = user ? await isFollowing(user.id, profile.id) : false;

  const isOwnProfile = user?.id === profile.id;
  // Gestion de la galerie : le propriétaire seulement, et seulement sur l'onglet
  // qui la porte (lectures sous sa session, RLS propriétaire).
  // La bande « Dernières réalisations » porte aussi ses gestes (ajout, retrait) :
  // le propriétaire charge donc sa gestion sur les deux onglets.
  const gestion = isOwnProfile ? await getGalerieProprietaire(profile.id) : null;
  // Nuage « Depuis… » de la tuile d'ajout : droit lu côté serveur, propriétaire seulement.
  const stockage = isOwnProfile && user ? stockageEnLigne(await getEntitlements(user.id)) : null;
  // Bouton « Connecter en tant que » réservé à un admin regardant le profil
  // de quelqu'un d'autre — inutile de le calculer sur sa propre vitrine.
  const viewerIsAdmin = user && !isOwnProfile ? await isAdmin(user.id) : false;
  const name = profile.full_name || profile.username || 'Pâtissier';
  const memberSince = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
    : null;
  const ligne = ligneIdentite({ ville: identite.ville, age: identite.age, depuis: memberSince });
  const links = activeLinks(profile as never);
  // L'onglet « Réalisations » n'existe que s'il y a quelque chose à voir, sauf
  // pour le propriétaire, qui y dépose ses photos.
  const ongletRealisations = galerie.length > 0 || isOwnProfile;
  const lienOnglet = (onglet: 'recettes' | 'realisations') =>
    `/u/${handle}${profilParamsToQuery({ ...EMPTY_PROFIL_PARAMS, onglet })}`;
  const filtreActif = filtresActifs(reglages) > 0;

  return (
    <>
      <Header />
      <div className="max-w-[1200px] mx-auto px-margin-mobile md:px-margin-desktop pt-6">
        {/* Retour contextuel : vers l'écran de liste d'où l'on vient (résultats
            de recherche, en particulier depuis une AuthorCard) quand il est
            connu, sinon le repli « Accueil » — cette vitrine n'avait
            auparavant aucun fil d'Ariane. */}
        <RetourContextuel fallbackHref="/" fallbackLabel="Accueil" currentLabel={name} />
      </div>
      <main className="mb-24 pb-8">
        {/* ── Bannière + identité (JEP-420, mise en page « vitrine éditoriale ») ──
            Le nom n'est jamais sur la bannière : seule la photo la chevauche.
            Sous la photo (bureau) : « Suivre » avec le nombre d'abonnés. */}
        <section className="relative">
          <div className="h-44 w-full overflow-hidden bg-surface-container-high md:h-[260px] lg:h-[360px]">
            {profile.banner_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- data-URL / cross-origin
              <img src={profile.banner_url} alt="" className="h-full w-full object-cover" />
            ) : null}
          </div>

          <div className="mx-auto max-w-[1200px] px-margin-mobile md:px-margin-desktop">
            {/* Photo posée à cheval sur la bannière : elle passe au premier plan
                (`relative z-10`), sans quoi la bannière, positionnée, la masquerait.
                Grille à deux colonnes dès 768 px (photo + actions | identité) ; sur
                téléphone, une seule colonne dans l'ordre photo, nom, actions. */}
            <div className="relative z-10 -mt-14 grid justify-items-center gap-y-4 text-center md:-mt-[88px] md:grid-cols-[11rem_1fr] md:justify-items-stretch md:gap-x-8 md:text-left">
              <div className="h-28 w-28 shrink-0 justify-self-center overflow-hidden rounded-pill border-4 border-surface bg-surface-container shadow-lg md:col-start-1 md:row-start-1 md:h-44 md:w-44 md:border-[6px]">
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- data-URL / cross-origin
                  <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="material-symbols-outlined flex h-full w-full items-center justify-center text-5xl text-on-surface-variant">
                    person
                  </span>
                )}
              </div>

              <div className="min-w-0 md:col-start-2 md:row-span-2 md:row-start-1 md:pt-[104px]">
                <h1 className="font-headline-lg text-primary text-titre-page break-words">{name}</h1>
                {ligne && <p className="mt-1 text-[14px] text-on-surface-variant">{ligne}</p>}
                {/* Réseaux + partage sous le nom, à toute largeur. */}
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 md:justify-start">
                  {links.map((l) => (
                    <a
                      key={l.field}
                      href={normalizeUrl(profile[l.field] || '')}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={l.label}
                      aria-label={l.label}
                      className="flex h-10 w-10 items-center justify-center rounded-pill border border-outline-variant text-secondary transition-all hover:bg-primary hover:text-white"
                    >
                      {l.svg ? (
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                          <path d={l.svg} />
                        </svg>
                      ) : (
                        <span className="material-symbols-outlined text-[20px]">{l.icon}</span>
                      )}
                    </a>
                  ))}
                  <PartageProfilButton titre={name} />
                </div>
              </div>

              {/* « Modifier le profil » discret pour le propriétaire, « Suivre »
                  pour un visiteur (arbitrage du 01/12/2026) — sous la photo. */}
              <div className="flex w-full flex-col items-center gap-3 md:col-start-1 md:row-start-2">
                {isOwnProfile ? (
                  <Link
                    href="/reglages"
                    className="inline-flex items-center gap-1.5 text-[13px] text-on-surface-variant underline underline-offset-4 transition-colors hover:text-primary"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden>
                      edit
                    </span>
                    Modifier le profil
                  </Link>
                ) : (
                  <FollowButton
                    profileId={profile.id}
                    currentUserId={user?.id ?? null}
                    initialFollowing={following}
                    abonnes={followCounts.followers}
                  />
                )}
                {viewerIsAdmin && (
                  <ImpersonateButton
                    profileId={profile.id}
                    name={name}
                    className="flex items-center gap-2 rounded-lg border border-outline-variant px-6 py-3 font-label-md text-label-md text-on-surface-variant transition-all hover:border-primary hover:text-primary disabled:opacity-50"
                  />
                )}
              </div>
            </div>

            {/* Bandeau de chiffres : filets fins entre les cases (fond + `gap-px`).
                La note n'existe qu'avec au moins une note reçue : 3 cases sinon. */}
            <dl
              className={`mt-10 grid gap-px overflow-hidden border-y border-outline-variant/60 bg-outline-variant/40 ${
                stats.ratingAvg != null ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-3'
              }`}
            >
              <Stat value={stats.recipeCount} label="Recettes" />
              <Stat value={followCounts.followers} label="Abonnés" />
              <Stat value={galerie.length} label="Réalisations" />
              {stats.ratingAvg != null && (
                <Stat value={stats.ratingAvg.toFixed(1).replace('.', ',')} suffixe="★" label="Note moyenne" />
              )}
            </dl>

            {(identite.devise || profile.bio) && (
              <div
                className={
                  identite.devise && profile.bio
                    ? 'mt-10 grid gap-6 md:grid-cols-2 md:items-stretch md:gap-12'
                    : 'mt-10'
                }
              >
                {identite.devise && (
                  <div className="flex items-center justify-center text-center">
                    <p className="font-headline-md text-[24px] italic leading-snug text-primary md:text-[28px]">
                      « {identite.devise} »
                    </p>
                  </div>
                )}
                {profile.bio && (
                  <p className="text-justify text-[17px] leading-relaxed text-on-surface hyphens-auto" lang="fr">
                    {profile.bio}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* ── Mosaïque des dernières réalisations ─────────────────────── */}
        {(galerie.length > 0 || (gestion && gestion.portfolioDisponible)) && (
          <section className="mx-auto mt-14 max-w-[1200px] px-margin-mobile md:px-margin-desktop" aria-labelledby="bande-realisations">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id="bande-realisations" className="text-titre-section font-headline-md text-primary">
                Dernières réalisations
              </h2>
              {galerie.length > 0 && (
                <Link href={lienOnglet('realisations')} className="font-label-md text-[14px] text-primary underline-offset-4 hover:underline">
                  Voir les {galerie.length} réalisations →
                </Link>
              )}
            </div>
            {gestion && user && stockage ? (
              <StockageEnLigneProvider valeur={stockage}>
                <BandeProprietaire
                  userId={user.id}
                  portfolio={gestion.portfolio}
                  fournees={gestion.fournees}
                  portfolioDisponible={gestion.portfolioDisponible}
                  ordreDisponible={gestion.ordreDisponible}
                />
              </StockageEnLigneProvider>
            ) : (
              <BandeRealisations photos={galerie.slice(0, BANDE_MAX)} />
            )}
          </section>
        )}

        {/* ── Onglets ─────────────────────────────────────────────────── */}
        <section className="mx-auto mt-14 max-w-[1200px] px-margin-mobile md:px-margin-desktop">
          <nav aria-label="Contenu du profil" className="mb-6 flex gap-6 border-b border-outline-variant/60 md:gap-8">
            {(
              [
                { id: 'recettes', label: 'Recettes', n: stats.recipeCount, visible: true },
                { id: 'realisations', label: 'Réalisations', n: galerie.length, visible: ongletRealisations },
              ] as const
            )
              .filter((o) => o.visible)
              .map((o) => {
                const actif = reglages.onglet === o.id;
                return (
                  <Link
                    key={o.id}
                    href={lienOnglet(o.id)}
                    aria-current={actif ? 'page' : undefined}
                    className={`-mb-px border-b-2 pb-3 font-headline-md text-[20px] transition-colors md:text-[24px] ${
                      actif ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-primary'
                    }`}
                  >
                    {o.label}
                    <span className="ml-2 rounded-pill bg-surface-container-high px-2 py-0.5 text-[11px]">{o.n}</span>
                  </Link>
                );
              })}
          </nav>

          {reglages.onglet === 'recettes' ? (
            <>
              {(difficulties.length > 0 || stats.recipeCount > 0 || filtreActif) && (
                <div className="mb-8">
                  <PublicRecipeFilters params={reglages} categories={[]} difficulties={difficulties} total={recipes.length} />
                </div>
              )}
              {recipes.length > 0 ? (
                <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
                  {recipes.map((r) => (
                    <RecipeCard key={r.id} recipe={r} isFav={favIds.has(r.id)} showPlan={!!user} defaultPhoto={defaultPhoto} />
                  ))}
                </div>
              ) : (
                <p className="py-16 text-center italic text-on-surface-variant">
                  {filtreActif ? 'Aucune recette ne correspond à ces filtres.' : "Ce pâtissier n'a encore rien publié."}
                </p>
              )}
            </>
          ) : gestion && user && stockage ? (
            <StockageEnLigneProvider valeur={stockage}>
              <GalerieProprietaire
                userId={user.id}
                portfolio={gestion.portfolio}
                fournees={gestion.fournees}
                publicationDisponible={gestion.publicationDisponible}
                portfolioDisponible={gestion.portfolioDisponible}
              />
            </StockageEnLigneProvider>
          ) : galerie.length > 0 ? (
            <GaleriePublique photos={galerie} />
          ) : (
            <p className="py-16 text-center italic text-on-surface-variant">Aucune réalisation à montrer pour le moment.</p>
          )}
        </section>
      </main>
      <Footer />
      <MobileNav />
    </>
  );
}

function Stat({ value, label, suffixe }: { value: number | string; label: string; suffixe?: string }) {
  return (
    <div className="flex flex-col items-center gap-1 bg-surface py-5 md:py-7">
      <dd className="order-1 font-headline-md text-[32px] leading-none text-primary md:text-[44px]">
        {value}
        {suffixe && <span className="ml-1 text-[60%]">{suffixe}</span>}
      </dd>
      <dt className="order-2 font-label-md text-[10px] uppercase tracking-widest text-on-surface-variant md:text-[12px]">{label}</dt>
    </div>
  );
}
