import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MobileNav } from '@/components/MobileNav';
import { HomeBanner } from '@/components/HomeBanner';
import { HomeSearch } from '@/components/HomeSearch';
import { FavoriteHeart } from '@/components/FavoriteHeart';
import { MaryseIcon } from '@/components/MaryseIcon';
import { PartnerSlot } from '@/components/PartnerSlot';
import { RecipeCardClient } from '@/components/RecipeCardClient';
import { RailSection, ROW_CARD } from '@/components/home/RailSection';
import { SessionsCarousel } from '@/components/home/SessionsCarousel';
import { GuestIntro } from '@/components/home/GuestIntro';
import { GuestCta } from '@/components/home/GuestCta';
import { TutosAccueil } from '@/components/home/TutosAccueil';
import { BandeauTutosMembre } from '@/components/home/BandeauTutosMembre';
import { FormulesAccueil } from '@/components/home/FormulesAccueil';
import { formulesAccueilVisibles } from '@/lib/formules-accueil';
import { getCurrentPlan, getGrid } from '@/lib/entitlements-data';
import { getTutoSectionsReference, getTutosReference } from '@/lib/data/reference';
import { getVuesDuMembre } from '@/lib/tutos-vues-data';
import { premiersTutos, tutoEnCours, tutosAccueilMasque } from '@/lib/tutos-accueil';
import { titreAffiche } from '@/lib/tutos';
import { ArticleCard } from '@/components/blog/ArticleCard';
import { getRecipes, withAllergenNames, getAllergensWithPicto } from '@/lib/recipes';
import { getActiveAds } from '@/lib/ads';
import { getActiveFeaturedRecipe, getHeroImageUrl } from '@/lib/featured';
import { getActiveBatches } from '@/lib/profile';
import { getFollowedRecipes } from '@/lib/follows';
import { getPublishedArticles, getArticleCategories } from '@/lib/blog';
import { cardAllergenNames, effectiveTimes } from '@/lib/recipe-view';
import { AllergenPictos } from '@/components/recipe/AllergenPictos';
import { PlanBadgeIcon } from '@/components/recipe/PlanBadgeIcon';
import { getFavoriteIds } from '@/lib/favorites';
import { getCurrentUser, syncProfileEmail } from '@/lib/auth';
import { getPublicSiteSettings } from '@/lib/site';
import { getHomeCategories } from '@/lib/taxonomy';
import { formatTime } from '@/lib/format';
import { StarRating } from '@/components/StarRating';

const BANNER_FALLBACK =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuAWeNG5dnk3GpfRdI3BMu2wvpe1eUt5K5j4DZt53I7Jx0zMq45AVhzce1OfSlpt6j83PTaXbYLAjsZFNWJ4mU_1itgi3GleQq4xpOS-EKQhutvgXT9r42BDT5K4vLrYdOOLSCiiIRyV51i1DZaYyUsOT8m223Rm6Vmf_ELF7Sr1Xi3lvPhXPZ3Pad5MeF3WwazJ9YK4k7RwDKt_CTEUaAvQWvzENmSue9skiUg3GxO-nPbBSeFD-AA--vZMdoJ07NYFqWe5S04cERU';

// Catégories affichées si aucune n'est encore définie dans le référentiel des
// tags (case « Afficher sur l'accueil » + picto). Sert de repli tant que
// l'admin n'a pas promu de tags en catégories, pour ne jamais laisser la
// section vide.
const FALLBACK_CATEGORIES = [
  { icon: 'cake', label: 'Gâteaux' },
  { icon: 'icecream', label: 'Entremets' },
  { icon: 'bakery_dining', label: 'Tartes' },
  { icon: 'cookie', label: 'Biscuits' },
  { icon: 'coffee', label: 'Petit-Déjeuner' },
  { icon: 'candle', label: 'Confiseries' },
  { icon: 'eco', label: 'Végétalien' },
  { icon: 'potted_plant', label: 'Sans Gluten' },
  { icon: 'kitchen', label: 'Frigo' },
  { icon: 'local_fire_department', label: 'Saisonniers' },
  { icon: 'restaurant', label: 'Bases' },
  { icon: 'bolt', label: 'Express' },
];

// GoTrue redirige ici avec ?message=/?error_code= quand son propre point de
// vérification traite un lien de confirmation qu'il ne fait pas passer par
// notre `/auth/callback` (cf. le changement d'adresse e-mail : la seconde des
// deux confirmations exigées par `SECURE_EMAIL_CHANGE_ENABLED` échappe à notre
// route). Laissé tel quel, c'est un texte brut en anglais dans la barre
// d'adresse, invisible pour qui ne regarde pas l'URL. Traduit par une
// correspondance exacte — jamais le texte externe affiché tel quel, même
// motif que la modération de pseudo : un paramètre d'URL est une donnée
// externe, pas un texte de confiance.
//
// GoTrue ne dit pas laquelle des deux adresses reste à confirmer. La seule
// certitude qu'on ait, c'est l'adresse ACTUELLE du compte (le changement
// n'étant pas encore effectif tant que les deux liens ne sont pas cliqués,
// `user.email` n'a pas bougé) — d'où une formulation qui nomme cette adresse
// connue plutôt que de prétendre savoir laquelle des deux a déjà été cliquée.
function messageGoTrueTraduit(message: string, emailActuel: string | null): string | null {
  if (message !== 'Confirmation link accepted. Please proceed to confirm link sent to the other email') return null;
  return emailActuel
    ? `Premier lien confirmé. Il reste à cliquer sur le second — envoyé soit à ${emailActuel} (votre adresse actuelle), soit à la nouvelle adresse demandée, selon celui que vous n'avez pas encore ouvert.`
    : "Premier lien confirmé. Pour finaliser le changement d'adresse e-mail, cliquez aussi sur le second lien de confirmation, envoyé à votre autre adresse.";
}
const GOTRUE_ERROR_CODES: Record<string, string> = {
  otp_expired: 'Ce lien de confirmation a expiré ou a déjà été utilisé. Relancez la demande depuis vos réglages.',
};

type HomeSearchParams = { searchParams: Promise<{ message?: string; error_code?: string }> };

export default async function HomePage({ searchParams }: HomeSearchParams) {
  const { message, error_code } = await searchParams;
  const user = await getCurrentUser();
  // Filet de sécurité : la seconde confirmation d'un changement d'e-mail
  // atterrit ici sans passer par `/auth/callback` (cf. plus haut) — sans
  // resynchronisation posée aussi ici, `profiles.email` restait périmé tant
  // que le membre ne déclenchait pas un autre passage par le callback
  // (nouvelle connexion). `syncProfileEmail` ne coûte rien hors du cas rare de
  // divergence : `getProfile` est déjà lu par le Header sur cette même page.
  if (user) await syncProfileEmail(user.id, user.email);
  const gotrueNotice =
    (message && messageGoTrueTraduit(message, user?.email ?? null)) ||
    (error_code && GOTRUE_ERROR_CODES[error_code]) ||
    null;
  const [
    recipes,
    activeFeatured,
    favIds,
    banners,
    homeCategories,
    ads,
    activeSessions,
    followedRecipes,
    allergenRefs,
    articlesPage,
    articleCategories,
    sectionsTutos,
    tutosBruts,
    abonnement,
  ] = await Promise.all([
    getRecipes({ limit: 12 }),
    getActiveFeaturedRecipe(),
    getFavoriteIds(),
    getPublicSiteSettings(),
    getHomeCategories(),
    getActiveAds(['home_top', 'home_mid']),
    // Réservées au membre — inutile de les demander à un visiteur.
    user ? getActiveBatches(user.id) : Promise.resolve([]),
    user ? getFollowedRecipes(user.id, 12) : Promise.resolve([]),
    // Table de référence chargée une seule fois pour toute la page — les
    // cartes ne portent que le nom de leurs allergènes (cf. lib/recipes.ts
    // withAllergenNames), le picto est résolu au rendu (RecipeCardClient).
    getAllergensWithPicto(),
    getPublishedArticles(1),
    getArticleCategories(),
    // Tutos vidéo (cache des référentiels : aucune requête par rendu). Vides si la
    // migration n'est pas jouée : le bloc disparaît alors de lui-même.
    getTutoSectionsReference(),
    getTutosReference(),
    // Formule du membre (bloc « Nos formules »). Mémoïsée par rendu ; inutile pour un visiteur.
    user ? getCurrentPlan(user.id).catch(() => null) : Promise.resolve(undefined),
  ]);
  // « Nos formules » : visiteur et formule gratuite seulement. Grille en cache de
  // référence (aucune requête de plus) ; lecture en échec = bloc simplement absent.
  const afficherFormules = formulesAccueilVisibles(abonnement === undefined ? undefined : (abonnement?.type ?? null));
  const grilleFormules = afficherFormules ? await getGrid().catch(() => null) : null;
  // Mise en avant des tutos : trois vignettes pour un visiteur ; pour un membre,
  // un bandeau que son compte peut masquer définitivement (métadonnées lues dans
  // le jeton de session, aucune requête).
  const tutosVisiteur = user ? [] : premiersTutos(sectionsTutos, tutosBruts, 3);
  const bandeauTutos = user && !tutosAccueilMasque(user.user_metadata) && premiersTutos(sectionsTutos, tutosBruts, 1).length > 0;
  const tutoMembreEnCours = bandeauTutos ? tutoEnCours(sectionsTutos, tutosBruts, await getVuesDuMembre(user.id)) : null;
  // Repli sur la recette la plus récente si aucune plage de mise en avant ne
  // couvre aujourd'hui (ou si la recette programmée n'est plus publique) —
  // la section ne disparaît jamais de l'accueil.
  const defaultPhoto = banners.recipe_default_photo || null;
  const featured = activeFeatured ?? recipes[0] ?? null;
  // Pleine définition, comme sur la fiche recette (JEP-255) : le bloc est bien
  // plus large qu'une carte. Repli sur la photo de carte si elle manque.
  const featuredPhoto = activeFeatured
    ? activeFeatured.hero_image_url
    : featured
      ? await getHeroImageUrl(featured.id)
      : null;
  const featuredSrc = featuredPhoto || featured?.hero_card_url || defaultPhoto;
  const featuredTimes = featured ? effectiveTimes(featured) : null;
  const featuredIsOwner = !!featured && !!user && featured.author_id === user.id;
  // Planifier se décale d'un cran (right-[4.25rem] → right-28) quand Éditer
  // s'intercale entre Favori (right-6) et lui — même principe que sur les
  // cartes de la grille (RecipeCardLayout).
  const featuredPlanPos = featuredIsOwner ? 'right-28' : 'right-[4.25rem]';
  const categories: { icon: string | null; picto: string | null; label: string; slug: string | null }[] =
    homeCategories.length
      ? homeCategories.map((c) => ({ icon: null, picto: c.category_picto, label: c.name, slug: c.slug }))
      : FALLBACK_CATEGORIES.map((c) => ({ icon: c.icon, picto: null, label: c.label, slug: null }));
  const latest = withAllergenNames(recipes);
  const latestArticles = articlesPage.items;
  const articleCategoryNames = new Map(articleCategories.map((c) => [c.slug, c.name]));

  return (
    <>
      <Header current="accueil" />

      {gotrueNotice && (
        <p className="mx-auto mt-6 max-w-[1200px] rounded-lg border border-outline-variant bg-surface-container-low px-4 py-3 text-center text-sm text-on-surface-variant">
          {gotrueNotice}
        </p>
      )}

      <HomeBanner
        web={banners.banner_home_web}
        tablette={banners.banner_home_tablette}
        mobile={banners.banner_home_mobile}
        fallback={BANNER_FALLBACK}
      />

      <main className="max-w-[1200px] mx-auto px-margin-mobile rail:px-margin-desktop py-12">
        {/* Formules : visiteur et membre en formule gratuite. Aucune formule mise
            en avant, la formule actuelle du membre est seulement signalée.
            Visiteur : juste sous le bandeau principal, avant tout le reste ;
            membre : sous le bandeau des tutos (cf. plus bas). */}
        {!user && grilleFormules && <FormulesAccueil plans={grilleFormules.plans} formuleActuelle={null} />}

        {/* Reprendre là où j'en suis (membre) / présentation du produit
            (visiteur) — les deux occupent le même emplacement, jamais
            ensemble. Un membre sans session en cours n'a rien ici : la page
            commence directement par la recette à la une. */}
        {user ? (
          activeSessions.length > 0 && <SessionsCarousel sessions={activeSessions} />
        ) : (
          <GuestIntro />
        )}

        {/* Tutos vidéo (visiteur : 3 vignettes ; membre : bandeau masquable). */}
        {!user && <TutosAccueil tutos={tutosVisiteur} />}
        {user && bandeauTutos && (
          <BandeauTutosMembre
            enCours={tutoMembreEnCours ? { titre: titreAffiche(tutoMembreEnCours.tuto), progression: tutoMembreEnCours.progression } : null}
          />
        )}

        {user && grilleFormules && (
          <FormulesAccueil plans={grilleFormules.plans} formuleActuelle={abonnement?.code ?? null} />
        )}

        {/* Publicité — l'encart disparaît entièrement si aucune campagne n'est
            programmée (repère visible des seuls administrateurs). */}
        <PartnerSlot slot="home_top" ads={ads} className="mb-16" />

        {/* Recette à la une */}
        {featured && (
          <section className="mb-20">
            {/* Sur mobile, le libellé sort de la photo et se place au-dessus
                du bloc : posé en surimpression, il masquait le sujet de
                l'image sur une largeur d'écran étroite. */}
            <div className="rail:hidden mb-3">
              <span className="inline-block bg-primary text-on-primary px-4 py-1.5 font-label-md text-label-md rounded-full shadow-xl">
                Recette à la une
              </span>
            </div>
            <div className="relative luxury-shadow rounded-xl overflow-hidden bg-surface-container-lowest border border-primary/5 p-3">
              <div className="grid lg:grid-cols-2 gap-0">
                <div className="relative h-[400px] lg:h-auto overflow-hidden">
                  <div className="w-full h-full bg-surface-container">
                    {featuredSrc ? (
                      // Pleine définition (`hero_image_url`), pas `hero_card_url`
                      // (~480 px) qui paraissait floue à cette taille — JEP-255.
                      // eslint-disable-next-line @next/next/no-img-element -- data-URL / cross-origin
                      <img
                        src={featuredSrc}
                        alt={featured.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-on-surface-variant">
                        <span className="material-symbols-outlined text-6xl">cake</span>
                      </div>
                    )}
                  </div>
                  <div className="absolute top-6 left-6 hidden rail:block">
                    <span className="bg-primary text-on-primary px-4 py-1.5 font-label-md text-label-md rounded-full shadow-xl">
                      Recette à la une
                    </span>
                  </div>
                  <FavoriteHeart
                    recipeId={featured.id}
                    initialFav={favIds.has(featured.id)}
                    className="top-6 right-6"
                  />
                  {featuredIsOwner && (
                    <Link
                      href={`/creer?id=${featured.id}`}
                      title="Éditer cette recette"
                      prefetch={false}
                      className="absolute top-6 right-[4.25rem] z-10 w-9 h-9 rounded-full bg-white/90 shadow flex items-center justify-center hover:scale-110 transition-transform"
                    >
                      <span className="material-symbols-outlined text-[20px] text-primary">edit_note</span>
                    </Link>
                  )}
                  {user && (
                    <Link
                      href={`/recette/${featured.id}?planifier=1`}
                      title="Lancer une fournée"
                      prefetch={false}
                      className={`absolute top-6 ${featuredPlanPos} z-10 w-9 h-9 rounded-full bg-white/90 shadow flex items-center justify-center hover:scale-110 transition-transform`}
                    >
                      <PlanBadgeIcon />
                    </Link>
                  )}
                </div>

                <div className="p-8 rail:p-10 lg:p-16 flex flex-col justify-center bg-surface-container-low">
                  <span className="font-label-md text-label-md text-secondary tracking-widest uppercase mb-3">
                    {featured.recipe_types?.name || 'Recette de la communauté'}
                  </span>
                  <h1 className="font-headline-md text-headline-md text-primary mb-6 leading-tight">
                    {featured.title}
                  </h1>
                  <p className="font-body-md text-on-surface-variant mb-8 leading-relaxed text-justify hyphens-auto">
                    {featured.description || ''}
                  </p>
                  <div className="flex flex-wrap gap-8 mb-10">
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-primary">schedule</span>
                      <span className="font-label-md text-label-md text-on-surface">
                        {formatTime(featuredTimes!.total || featuredTimes!.prep)}
                      </span>
                    </div>
                    {featured.difficulties?.name && (
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((i) => (
                            <MaryseIcon
                              key={i}
                              size={18}
                              className={
                                i <= (featured.difficulties?.level || 0)
                                  ? 'text-primary'
                                  : 'text-outline-variant'
                              }
                            />
                          ))}
                        </span>
                        <span className="font-label-md text-label-md text-on-surface">
                          {featured.difficulties.name}
                        </span>
                      </div>
                    )}
                  </div>
                  {/* `relative z-10` : même nécessité que le lien du nom
                      d'auteur ci-dessous — au-dessus du lien plein cadre de
                      la section, sinon un tap sur un picto serait intercepté
                      par lui et naviguerait au lieu d'ouvrir l'infobulle. */}
                  <AllergenPictos
                    names={cardAllergenNames(featured)}
                    className="relative z-10 mb-8 -mt-4"
                    iconClassName="w-7 h-7"
                  />
                  <div className="flex flex-wrap items-center gap-8">
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-primary">person</span>
                      <span className="font-label-md text-label-md text-on-surface">
                        {featured.profiles && (
                          // `relative z-10` : au-dessus du lien plein cadre de la
                          // section (cf. plus bas), sinon le clic sur le nom
                          // renverrait vers la recette au lieu du profil.
                          <Link
                            href={`/u/${featured.profiles.username || featured.author_id}`}
                            prefetch={false}
                            className="relative z-10 hover:text-primary hover:underline"
                          >
                            {featured.profiles.full_name || ''}
                          </Link>
                        )}
                        {featured.profiles?.author_ratings?.[0]?.rating_avg != null && (
                          <span className="ml-1.5">
                            (<StarRating value={featured.profiles.author_ratings[0].rating_avg} size={16} compact />)
                          </span>
                        )}
                      </span>
                    </div>
                    <StarRating
                      value={featured.rating_avg}
                      count={featured.rating_count}
                      size={18}
                      className="font-label-md text-label-md"
                    />
                  </div>
                </div>
              </div>
              <Link
                href={`/recette/${featured.id}`}
                className="absolute inset-0 z-0"
                aria-label={featured.title}
              />
            </div>
          </section>
        )}

        {/* Recherche — redirige vers la page de résultats /recherche */}
        <section className="mb-16">
          <div className="bg-surface-container-high rounded-xl p-8 rail:py-16 flex flex-col items-center text-center">
            <h2 className="font-headline-lg text-primary mb-6 text-titre-section">
              Que souhaitez-vous préparer aujourd&apos;hui ?
            </h2>
            <HomeSearch />
          </div>
        </section>

        {/* Catégories */}
        <section className="mb-20">
          <div className="flex flex-wrap justify-between items-end gap-x-4 gap-y-3 mb-10 border-b border-outline-variant/20 pb-4">
            <div className="w-full sm:w-auto sm:min-w-0">
              <h2 className="font-headline-lg text-primary text-titre-section">Explorer par Catégorie</h2>
              <div className="h-1 w-12 bg-secondary mt-1" />
            </div>
            <Link href="/recherche" className="ml-auto font-label-md text-label-md text-secondary hover:text-primary transition-colors">
              Voir tout
            </Link>
          </div>
          <div className="grid grid-cols-3 rail:grid-cols-4 lg:grid-cols-6 gap-x-6 gap-y-10">
            {categories.map((c) => {
              const inner = (
                <>
                  <div className="w-20 h-20 rail:w-24 rail:h-24 rounded-full bg-surface-container flex items-center justify-center mb-3 transition-all group-hover:bg-primary-fixed group-hover:shadow-lg overflow-hidden">
                    {c.picto ? (
                      // eslint-disable-next-line @next/next/no-img-element -- data-URL stockée en base
                      <img src={c.picto} alt="" className="w-12 h-12 rail:w-14 rail:h-14 object-contain" />
                    ) : (
                      <span className="material-symbols-outlined text-4xl text-primary">{c.icon}</span>
                    )}
                  </div>
                  <span className="font-label-md text-label-md text-center group-hover:text-primary font-medium">
                    {c.label}
                  </span>
                </>
              );
              return c.slug ? (
                <Link
                  key={c.label}
                  href={`/recherche?category=${c.slug}`}
                  className="group flex flex-col items-center"
                >
                  {inner}
                </Link>
              ) : (
                <div key={c.label} className="group flex flex-col items-center">
                  {inner}
                </div>
              );
            })}
          </div>
        </section>

        {/* Publicité (entre Catégories et le fil des abonnements / dernières créations) */}
        <PartnerSlot slot="home_mid" ads={ads} className="mb-20" />

        {/* Chez les pâtissiers que vous suivez (membre, seulement s'il y a
            quelque chose à y montrer — pas de section vide). */}
        {user && followedRecipes.length > 0 && (
          <RailSection title="Chez les pâtissiers que vous suivez" viewAllHref="/carnet?scope=sub" viewAllLabel="Tout voir">
            {followedRecipes.map((r) => (
              <div key={r.id} data-row-card className={ROW_CARD}>
                <RecipeCardClient recipe={r} isFav={favIds.has(r.id)} defaultPhoto={defaultPhoto} allergenRefs={allergenRefs} />
              </div>
            ))}
          </RailSection>
        )}

        {/* Dernières créations */}
        {latest.length > 0 && (
          <RailSection title="Dernières Créations" viewAllHref="/recherche" viewAllLabel="Explorer">
            {latest.map((r) => (
              <div key={r.id} data-row-card className={ROW_CARD}>
                <RecipeCardClient
                  recipe={r}
                  isFav={favIds.has(r.id)}
                  isOwner={!!user && r.author_id === user.id}
                  showPlan={!!user}
                  defaultPhoto={defaultPhoto}
                  allergenRefs={allergenRefs}
                />
              </div>
            ))}
          </RailSection>
        )}

        {/* Derniers articles du blog */}
        {latestArticles.length > 0 && (
          <RailSection title="Derniers articles du blog" viewAllHref="/blog" viewAllLabel="Tout voir">
            {latestArticles.map((a) => (
              <div key={a.id} data-row-card className={ROW_CARD}>
                <ArticleCard article={a} categoryName={a.category ? articleCategoryNames.get(a.category) : undefined} />
              </div>
            ))}
          </RailSection>
        )}

        {/* Invitation finale (visiteur) */}
        {!user && <GuestCta />}
      </main>

      <Footer />
      <MobileNav current="accueil" />
    </>
  );
}
