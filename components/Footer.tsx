// Pied de page partagé (porté de index.html).
import Link from 'next/link';
import { ShareSiteButton } from '@/components/share/ShareSiteButton';
import { GererCookiesButton } from '@/components/CookieConsent';
import { SocialRondsFooter } from '@/components/SocialLinks';
import { getSocialLinks } from '@/lib/data/reference';

export async function Footer() {
  // Réseaux sociaux (JEP-15) : même lecture en cache que l'en-tête de la page,
  // donc aucune requête de plus. Liste vide : le bloc n'est pas rendu.
  const liensSociaux = await getSocialLinks();
  return (
    <footer className="bg-surface-container-high w-full py-16 px-margin-mobile md:px-margin-desktop mt-20 border-t border-outline-variant/30">
      <div className="max-w-[1200px] mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-12 border-b border-outline-variant/30 pb-12 mb-12">
          <div className="flex flex-col gap-6">
            <Link className="maryse-logo-font text-5xl text-primary leading-none" href="/">
              Je pâtisse !
            </Link>
            <p className="font-body-md text-body-md text-on-surface-variant max-w-sm leading-relaxed">
              Votre carnet de pâtisserie, de l&apos;idée à la fournée&nbsp;: des recettes qui s&apos;adaptent à vos
              moules, se planifient sur plusieurs jours et gardent la mémoire de chaque essai.
            </p>
            {liensSociaux.length > 0 && <SocialRondsFooter liens={liensSociaux} />}
          </div>
          <div className="grid grid-cols-2 gap-x-16 gap-y-10">
            <div className="flex flex-col gap-4">
              <h4 className="font-label-md text-label-md text-primary uppercase tracking-widest font-bold">
                Le Club
              </h4>
              <ul className="flex flex-col gap-1 font-body-md text-body-md text-on-surface-variant [&_a]:inline-block [&_a]:py-1.5">
                <li><a className="hover:text-primary transition-colors" href="#">Notre Histoire</a></li>
                <li><Link className="hover:text-primary transition-colors" href="/plans">Nos formules</Link></li>
                <li><Link className="hover:text-primary transition-colors" href="/idees">Boîte à idées</Link></li>
                <li><Link className="hover:text-primary transition-colors" href="/connexion">Connexion</Link></li>
                <li><Link className="hover:text-primary transition-colors" href="/aide">Aide &amp; Tutos</Link></li>
                <li><Link className="hover:text-primary transition-colors" href="/contact">Contact</Link></li>
                <li><ShareSiteButton className="text-left hover:text-primary transition-colors" /></li>
              </ul>
            </div>
            <div className="flex flex-col gap-4">
              <h4 className="font-label-md text-label-md text-primary uppercase tracking-widest font-bold">
                Légal
              </h4>
              <ul className="flex flex-col gap-1 font-body-md text-body-md text-on-surface-variant [&_a]:inline-block [&_a]:py-1.5">
                <li><Link className="hover:text-primary transition-colors" href="/mentions-legales">Mentions légales</Link></li>
                <li><Link className="hover:text-primary transition-colors" href="/cgu">Conditions d&apos;utilisation</Link></li>
                <li><Link className="hover:text-primary transition-colors" href="/cgv">Conditions de vente</Link></li>
                <li><Link className="hover:text-primary transition-colors" href="/confidentialite">Confidentialité</Link></li>
                {/* Vers l'ancre directement, pas vers `/cookies` : une navigation client
                    qui suit la redirection de next.config.mjs perd le fragment et
                    remonte en haut de page (JEP-128). */}
                <li><Link className="hover:text-primary transition-colors" href="/confidentialite#cookies">Cookies</Link></li>
                <li><GererCookiesButton className="text-left hover:text-primary transition-colors" /></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
          <p className="font-label-md text-[12px] text-on-tertiary-container italic opacity-70">
            © {new Date().getFullYear()} Je pâtisse !
          </p>
        </div>
      </div>
    </footer>
  );
}
