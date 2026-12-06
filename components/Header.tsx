// En-tête + navigation partagés (Server Component).
//
// Quatre destinations, les mêmes que la barre basse (`lib/nav.ts`). Ce qui
// n'est pas une destination n'est pas dans la liste :
//  - **Créer** n'a plus de bouton ici — il ferait doublon avec celui d'en-tête
//    de `/carnet`, sa vraie maison (on crée une recette pour l'ajouter à son
//    carnet). Atteignable via Mon carnet, dans les deux chromes.
//  - **Compte** est un tiroir, ouvert par l'avatar : menu déroulant au bureau
//    (`AccountMenuButton`), feuille remontante en dessous de 1024 px
//    (`AccountSheetButton variante="entete"`). Le profil a quitté la barre
//    basse, dont la fente centrale sert désormais à agir (proposition D).
//
// L'état de connexion est résolu côté serveur (session cookie) — pas de
// pré-masquage CSS ni de flash au chargement.
import Link from 'next/link';
import { getCurrentUser, getProfile, isManager, resolveAvatarUrl } from '@/lib/auth';
import { hasActiveBatches } from '@/lib/profile';
import { HeaderSearch } from '@/components/HeaderSearch';
import { ShareSiteButton } from '@/components/share/ShareSiteButton';
import { AccountMenuButton } from '@/components/account/AccountMenuButton';
import { AccountSheetButton } from '@/components/account/AccountSheetButton';
import { NotificationBell } from '@/components/NotificationBell';
import { countUnreadNotifications, getRecentNotifications } from '@/lib/notifications-data';
import { getHomeCategories } from '@/lib/taxonomy';
import { getSocialLinks } from '@/lib/data/reference';
import { SocialBandeMobile, SocialRondsHeader } from '@/components/SocialLinks';
import { DESTINATIONS, type NavKey } from '@/lib/nav';

export async function Header({ current, className }: { current?: NavKey; className?: string }) {
  // Le chrome est rendu sur **chaque** page : ses lectures sont sur le chemin
  // critique de tout le site. Elles étaient enchaînées en `await` successifs,
  // soit cinq allers-retours en série ; il n'en reste que deux vagues.
  //
  // Les catégories ne dépendent pas de la session : elles partent avec la
  // recherche de l'utilisateur, pas après.
  const [user, homeCategories, liensSociaux] = await Promise.all([
    getCurrentUser(),
    getHomeCategories(),
    getSocialLinks(),
  ]);

  // Seconde vague : tout ce qui a besoin de `user.id`. `isManager` dérive du
  // profil depuis le chantier 3 et `getProfile` est mémoïsé par requête — les
  // deux ci-dessous ne produisent donc qu'une seule lecture, pas deux.
  const [profile, backOffice, sessionEnCours, notifications, nonLuesTotal] = user
    ? await Promise.all([
        getProfile(user.id),
        // Accès au back-office (lien « Administration » du tiroir Compte) :
        // admin complet ou gestionnaire. `/admin` redirige lui-même un
        // gestionnaire vers son point d'entrée (il n'a pas le tableau de bord).
        isManager(user.id),
        // Pastille d'« En cuisine » : présente dès qu'une session tourne,
        // **sans chiffre** — le compte se lit dans l'écran, pas dans le menu.
        hasActiveBatches(user.id),
        getRecentNotifications(user.id),
        countUnreadNotifications(user.id),
      ])
    : [null, false, false, [], 0];

  const avatarUrl = user ? resolveAvatarUrl(user, profile) : null;
  // Suggestions du panneau de recherche : les catégories promues par l'admin
  // sur l'accueil, jamais une liste codée en dur. Limitées à quatre pour que
  // le panneau reste une ligne.
  const suggestions = homeCategories.slice(0, 4).map((c) => ({ label: c.name, slug: c.slug }));

  return (
    // Figé au défilement sur toute la plage : en dessous de 1024 px (`lg`),
    // il cohabite avec la barre basse mobile (`MobileNav.tsx`, `fixed
    // bottom-0`), qui reste l'unique navigation persistante en bas d'écran —
    // celui-ci ne fait que garder le logo/la recherche visibles en haut.
    <header
      className={`bg-surface/80 backdrop-blur-md border-b border-outline-variant/30 sticky top-0 z-50${liensSociaux.length ? ' has-social-strip' : ''}${className ? ` ${className}` : ''}`}
    >
      {/* Bande « Suivre » (mobile, JEP-15) : au-dessus de l'en-tête, dans la zone
          collante. Rien du tout quand aucun lien n'est affichable. */}
      {liensSociaux.length > 0 && <SocialBandeMobile liens={liensSociaux} />}
      <div className="max-w-[1200px] mx-auto flex justify-between items-center px-margin-mobile rail:px-margin-desktop py-4">
        <div className="flex items-center gap-6 xl:gap-10 min-w-0">
          <Link className="maryse-logo-font text-[1.55rem] min-[380px]:text-[1.7rem] min-[400px]:text-[2rem] sm:text-4xl text-primary leading-none whitespace-nowrap shrink-0 pr-3" href="/">
            Je pâtisse !
          </Link>
          <nav className="hidden lg:flex gap-6 xl:gap-8 items-center whitespace-nowrap">
            {/* « En cuisine » n'est proposé qu'aux membres connectés : pour un
                visiteur, le menu manquait de place et le picto « ? » le recouvrait. */}
            {DESTINATIONS.filter((d) => user || d.key !== 'cuisine').map((d) => {
              const active = d.key === current;
              return (
                <Link
                  key={d.key}
                  href={d.href}
                  prefetch={d.key === 'carnet' || d.key === 'cuisine' ? false : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={`relative font-label-md text-label-md transition-colors ${
                    active
                      ? 'font-bold text-primary border-b-2 border-primary pb-0.5'
                      : 'text-on-surface-variant hover:text-primary'
                  }`}
                >
                  {d.label}
                  {d.key === 'cuisine' && sessionEnCours && <SessionDot />}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Aide & tutos : picto « ? » seul, avant la loupe, pour tous (visiteurs
              compris) et à toutes les largeurs. `/aide` est ouverte à tous et
              s'ouvre sur l'onglet « Tutos vidéo ». Même style que la loupe. */}
          <Link
            href="/aide"
            aria-label="Aide et tutos"
            title="Aide & tutos"
            className="material-symbols-outlined text-primary hover:opacity-70 transition-opacity p-1 ml-1 mr-0"
          >
            help_outline
          </Link>
          <HeaderSearch suggestions={suggestions} />
          {/* Partage du site (JEP-21) : même fenêtre que « Partager Je pâtisse ! »
              du pied de page, à côté de la loupe et avec son style. Masquée sous
              640 px pour un visiteur : le bouton « Créer un compte » y occupe
              déjà la place, et l'icône recouvrait le logo (le lien du pied de
              page reste là). Un membre n'a pas ce bouton en mobile, il la garde.
              Masquage porté par le conteneur, pas par le bouton : la feuille de
              la police d'icônes impose `display: inline-block` à
              `.material-symbols-outlined`, qui l'emporterait sur `hidden`. */}
          <span className={user ? 'flex' : 'hidden sm:flex'}>
            <ShareSiteButton
              ariaLabel="Partager Je pâtisse !"
              className="material-symbols-outlined text-primary hover:opacity-70 transition-opacity p-1"
            >
              share
            </ShareSiteButton>
          </span>
          {user && <NotificationBell userId={user.id} notifications={notifications} nonLuesTotal={nonLuesTotal} />}
          {/* Réseaux sociaux (JEP-15) : entre la cloche et l'avatar, dès 768 px. */}
          {liensSociaux.length > 0 && <SocialRondsHeader liens={liensSociaux} />}
          {user ? (
            <>
              <AccountMenuButton
                className="hidden lg:block"
                data={{
                  name: profile?.full_name || user.email || 'Mon compte',
                  avatarUrl,
                  isManager: backOffice,
                  handle: profile?.username || user.id,
                }}
              />
              <AccountSheetButton
                className="block shrink-0 lg:hidden"
                variante="entete"
                data={{
                  name: profile?.full_name || user.email || 'Mon compte',
                  avatarUrl,
                  isManager: backOffice,
                  handle: profile?.username || user.id,
                }}
              />
            </>
          ) : (
            <>
              {/* Visiteur : « Accueil », « Le blog » et « Mon carnet » restent visibles, sans
                  cadenas (« Mon carnet » et « En cuisine » mèneront à un écran
                  d'invitation). Seules les actions changent. */}
              <Link
                href="/connexion"
                className="hidden sm:block font-label-md text-label-md text-primary px-3 whitespace-nowrap hover:text-secondary transition-colors"
              >
                Se connecter
              </Link>
              <Link
                href="/connexion?inscription=1"
                className="font-label-md bg-primary text-on-primary px-3 sm:px-4 py-2 rounded-pill text-sm whitespace-nowrap hover:shadow-lg transition-all active:scale-95"
              >
                Créer un compte
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

// Pastille de session : disque de 9 px, halo de 2,5 px couleur de fond pour la
// détacher du libellé. Pas de chiffre — cf. commentaire en tête de fichier.
function SessionDot() {
  return (
    <span
      aria-label="Une préparation est en cours"
      role="img"
      className="absolute -top-1 -right-3 h-[9px] w-[9px] rounded-pill bg-primary ring-[2.5px] ring-surface"
    />
  );
}
