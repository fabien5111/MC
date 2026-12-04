import Link from 'next/link';
import { dureeTexte, miniatureYoutube, titreAffiche, type Tuto } from '@/lib/tutos';

// Visiteur : les premiers tutos vidéo de la page Aide, en trois vignettes
// (maquette « rangée de 3 vignettes »). Chaque vignette mène à `/aide`, qui
// s'ouvre sur l'onglet Tutos : le lecteur YouTube n'est donc jamais chargé
// depuis l'accueil. Sur téléphone, défilement horizontal.
export function TutosAccueil({ tutos }: { tutos: Tuto[] }) {
  if (tutos.length === 0) return null;
  return (
    <section className="mb-20" aria-labelledby="tutos-accueil-titre">
      <div className="mb-4 flex items-end justify-between gap-3">
        <h2 id="tutos-accueil-titre" className="font-headline-lg text-primary text-titre-section">
          Les tutos vidéo
        </h2>
        <Link href="/aide" className="shrink-0 text-[14px] font-semibold text-primary underline underline-offset-4 hover:text-secondary">
          Tous les tutos
        </Link>
      </div>
      <ul className="-mx-margin-mobile flex gap-3 overflow-x-auto px-margin-mobile pb-2 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0">
        {tutos.map((t) => {
          const duree = dureeTexte(t.duration_seconds);
          return (
            <li key={t.id} className="w-[250px] shrink-0 md:w-auto">
              <Link
                href="/aide"
                className="block overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest transition-shadow hover:shadow-lg"
              >
                <span className="relative block aspect-video w-full bg-surface-container-high">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={miniatureYoutube(t.youtube_id)} alt="" loading="lazy" className="h-full w-full object-cover" />
                  <span className="absolute left-1/2 top-1/2 grid h-[30px] w-[42px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[9px] bg-black/60 text-white">
                    <span className="material-symbols-outlined text-[24px]">play_arrow</span>
                  </span>
                  {duree && (
                    <span className="absolute bottom-2 right-2 rounded bg-primary px-1.5 py-0.5 text-[11px] font-semibold text-on-primary">
                      {duree}
                    </span>
                  )}
                </span>
                <span className="block px-3.5 pb-3.5 pt-3">
                  <span className="block font-headline-md text-[16px] leading-snug text-primary">{titreAffiche(t)}</span>
                  <span className="mt-1 block text-[13px] text-on-surface-variant">Tuto vidéo</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
