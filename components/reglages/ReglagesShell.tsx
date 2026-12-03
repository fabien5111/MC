'use client';

// Gabarit commun des rubriques des réglages : menu latéral dès 1 024 px, et sous
// 1 024 px un lien « ‹ Réglages » vers la liste des rubriques (`/reglages`).
// Sur `/reglages` lui-même (la liste), le menu latéral est seul à se masquer :
// la page rend sa propre liste.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MenuReglages } from '@/components/reglages/MenuReglages';

export function ReglagesShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const surListe = pathname === '/reglages';

  return (
    <>
      {/* Titre : toujours sur la liste et sur grand écran ; sur téléphone, une
          rubrique ouverte a déjà son lien retour et ses propres titres. */}
      <div className={`pb-6 pt-12 ${surListe ? '' : 'max-lg:hidden'}`}>
        <p className="font-label-md text-[10px] font-semibold uppercase tracking-[0.18em] text-outline">Mon compte</p>
        <h1 className="font-headline-lg text-primary text-titre-page">Réglages du compte</h1>
      </div>
      <div className="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
      <aside className="hidden lg:block">
        <div className="sticky top-[calc(var(--site-header-h,72px)+16px)]">
          <MenuReglages variante="lateral" />
        </div>
      </aside>
      <div className="min-w-0">
        {!surListe && (
          <Link
            href="/reglages"
            className="mb-2 mt-6 inline-flex items-center gap-1 py-1 font-label-md text-label-md text-primary lg:hidden"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden>
              chevron_left
            </span>
            Réglages
          </Link>
        )}
        {children}
      </div>
    </div>
    </>
  );
}
