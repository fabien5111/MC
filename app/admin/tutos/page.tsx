import type { Metadata } from 'next';
import { requireFullAdmin } from '@/lib/auth';
import { getTutoSectionsReference, getTutosReference } from '@/lib/data/reference';
import { sectionsDeTutos } from '@/lib/tutos';
import { TutosManager } from '@/components/admin/TutosManager';

export const metadata: Metadata = { title: 'Tutos vidéo | Admin — Je pâtisse !' };

export default async function AdminTutosPage() {
  await requireFullAdmin(); // section admin complète, cf. « Rôles du back-office »
  const [sections, tutos] = await Promise.all([getTutoSectionsReference(), getTutosReference()]);

  return (
    <>
      <header className="sticky top-0 z-20 flex h-16 items-center border-b border-outline-variant bg-surface/80 px-margin-desktop backdrop-blur-md">
        <span className="font-headline-md text-2xl text-primary">Tutos vidéo</span>
      </header>
      <main className="flex-1 overflow-y-auto bg-surface p-gutter lg:px-margin-desktop lg:py-12">
        <p className="mb-8 max-w-2xl text-on-surface-variant">
          Les vidéos de l&apos;onglet « Tutos vidéo » de la page Aide. Collez un lien YouTube : le titre, la miniature
          et l&apos;auteur sont lus chez YouTube. Une section sans vidéo visible n&apos;apparaît pas aux membres.
        </p>
        <TutosManager sections={sectionsDeTutos(sections, tutos, { garderVides: true, garderMasquees: true })} />
      </main>
    </>
  );
}
