// Page Aide (JEP-373) : rassemble les textes des blocs d'aide, tels qu'ils sont
// saisis dans Admin → Aide. Ouverte à tous (les textes n'ont rien de privé).
//
// Contenu lu dans le cache des référentiels (`getHelpBlocksReference`). L'emplacement du
// bloc (`adminLabel`) est un repère d'administration, jamais montré.
import type { Metadata } from 'next';
import Link from 'next/link';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { MobileNav } from '@/components/MobileNav';
import { AideSections } from '@/components/help/AideSections';
import { TutosSections } from '@/components/help/TutosSections';
import { getHelpBlocksReference, getTutoSectionsReference, getTutosReference } from '@/lib/data/reference';
import { sectionsDeTutos } from '@/lib/tutos';
import { getVuesDuMembre } from '@/lib/tutos-vues-data';
import { getCurrentUser } from '@/lib/auth';
import { HELP_BLOCKS, HELP_PAGES } from '@/lib/help-blocks';

export const metadata: Metadata = { title: 'Aide & Tutos | Je pâtisse !' };

export default async function AidePage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const [contenus, sectionsTutos, tutosBruts] = await Promise.all([
    getHelpBlocksReference(),
    getTutoSectionsReference(),
    getTutosReference(),
  ]);
  // Onglet « Tutos vidéo » proposé seulement s'il y a au moins une vidéo visible
  // (tables absentes ou vides : la page reste celle d'avant). L'onglet vit dans l'adresse.
  const tutos = sectionsDeTutos(sectionsTutos, tutosBruts);
  const nbTutos = tutos.reduce((n, s) => n + s.videos.length, 0);
  // Onglet Tutos par défaut (JEP-439) ; `?onglet=aide` ouvre les textes d'aide.
  const surTutos = nbTutos > 0 && (await searchParams).onglet !== 'aide';
  // Suivi « vue / en cours » : membres connectés seulement, et seulement sur l'onglet Tutos.
  const user = surTutos ? await getCurrentUser() : null;
  const vues = surTutos ? await getVuesDuMembre(user?.id ?? null) : null;
  const parCle = new Map(contenus.map((c) => [c.key, c]));

  const sections = HELP_PAGES.map((page) => ({
    ...page,
    blocs: HELP_BLOCKS.filter((b) => b.page === page.slug)
      .map((b) => ({ key: b.key, title: b.title, text: parCle.get(b.key)?.text?.trim() || null, videoUrl: parCle.get(b.key)?.video_url || null }))
      .filter((b) => b.text || b.videoUrl),
  })).filter((s) => s.blocs.length > 0);

  return (
    <>
      <Header />
      <main className="max-w-[900px] mx-auto pb-24 px-margin-mobile md:px-margin-desktop">
        <section className="pt-12 pb-8">
          <h1 className="font-headline-lg text-primary text-titre-page">Aide &amp; Tutos</h1>
          <div className="h-1 w-12 bg-secondary mt-1 mb-4" />
          <p className="text-on-surface-variant max-w-[65ch]">
            Les conseils derrière les pictos « ? » des écrans, rassemblés au même endroit. Une question qui n&apos;est pas
            traitée ici ? Écrivez-nous par la{' '}
            <Link href="/contact" className="text-primary underline underline-offset-2">
              page Contact
            </Link>
            .
          </p>
        </section>

        {nbTutos > 0 && (
          <div role="tablist" aria-label="Aide et tutos" className="mb-6 flex gap-1 border-b border-outline-variant">
            {[
              { href: '/aide?onglet=aide', label: 'Aide', actif: !surTutos },
              { href: '/aide', label: 'Tutos vidéo', actif: surTutos, n: nbTutos },
            ].map((o) => (
              <Link
                key={o.href}
                href={o.href}
                role="tab"
                aria-selected={o.actif}
                scroll={false}
                className={`-mb-px inline-flex flex-1 items-center justify-center gap-2 border-b-2 px-4 py-2.5 text-[14.5px] md:flex-none md:justify-start ${
                  o.actif ? 'border-primary font-semibold text-primary' : 'border-transparent font-medium text-on-surface-variant hover:text-primary'
                }`}
              >
                {o.label}
                {o.n !== undefined && <span className="rounded-pill bg-surface-container-high px-2 text-[11px] font-semibold text-on-surface-variant">{o.n}</span>}
              </Link>
            ))}
          </div>
        )}

        {surTutos ? (
          <TutosSections sections={tutos} vues={vues} userId={user?.id ?? null} />
        ) : sections.length === 0 ? (
          <p className="text-on-surface-variant italic">Les textes d&apos;aide arrivent bientôt.</p>
        ) : (
          <AideSections sections={sections} />
        )}
      </main>
      <Footer />
      <MobileNav />
    </>
  );
}
