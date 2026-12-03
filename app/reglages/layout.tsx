import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MobileNav } from '@/components/MobileNav';
import { ReglagesShell } from '@/components/reglages/ReglagesShell';

// Gabarit des réglages du compte : en-tête du site, menu latéral et pied de
// page sont posés UNE fois ici, chaque rubrique (`/reglages/<rubrique>`) ne
// rend que son contenu et ne lit que ses propres données. Aucune lecture dans
// ce layout : la garde `requireUser` reste dans chaque page (elle a besoin de
// l'utilisateur) et le middleware protège déjà `/reglages`.
export default function ReglagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="mx-auto mb-24 max-w-[1200px] px-margin-mobile md:px-margin-desktop">
        <ReglagesShell>{children}</ReglagesShell>
      </main>
      <Footer />
      <MobileNav />
    </>
  );
}
