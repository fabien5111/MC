'use client';

// Onglet « Tutos vidéo » de /aide (JEP-439) : pastilles de sections, une grille
// de vignettes par section (liste compacte sur téléphone), lecteur YouTube dans
// une fenêtre. Le lecteur n'est monté — donc YouTube n'est contacté — qu'au clic.
// L'état « vue » arrive au lot 2.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useVoile } from '@/lib/use-voile';
import { dureeTexte, lecteurYoutube, lienYoutube, miniatureYoutube, titreAffiche, type TutoSectionAvecVideos } from '@/lib/tutos';

type Video = TutoSectionAvecVideos['videos'][number];

export function TutosSections({ sections }: { sections: TutoSectionAvecVideos[] }) {
  const [courante, setCourante] = useState<string | null>(null);
  const [ouverte, setOuverte] = useState<Video | null>(null);
  const affichees = sections.filter((s) => courante === null || s.id === courante);

  return (
    <>
      {sections.length > 1 && (
        <nav aria-label="Sections de tutos" className="-mx-margin-mobile mb-6 flex gap-2 overflow-x-auto px-margin-mobile pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
          {[{ id: null, title: 'Toutes' }, ...sections].map((s) => (
            <button
              key={s.id ?? 'toutes'}
              type="button"
              onClick={() => setCourante(s.id)}
              aria-pressed={courante === s.id}
              className={`shrink-0 whitespace-nowrap rounded-pill border px-4 py-1.5 font-label-md text-[12.5px] transition-colors ${
                courante === s.id ? 'border-primary bg-surface-container-low text-primary' : 'border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary'
              }`}
            >
              {s.title}
            </button>
          ))}
        </nav>
      )}

      <div className="flex flex-col gap-4">
        {affichees.map((s) => (
          <section key={s.id} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 md:p-6">
            <h2 className="font-headline-md text-primary text-titre-section">{s.title}</h2>
            {s.description && <p className="mt-1 text-sm text-on-surface-variant">{s.description}</p>}
            <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {s.videos.map((v) => (
                <li key={v.id} className="min-w-0">
                  <button type="button" onClick={() => setOuverte(v)} className="group grid w-full grid-cols-[128px_minmax(0,1fr)] items-start gap-3 text-left sm:flex sm:flex-col sm:gap-2">
                    <Vignette video={v} />
                    <span className="line-clamp-3 text-sm font-semibold leading-snug text-on-surface group-hover:text-primary sm:line-clamp-2">{titreAffiche(v)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {ouverte && <FenetreLecteur video={ouverte} fermer={() => setOuverte(null)} />}
    </>
  );
}

function Vignette({ video }: { video: Video }) {
  const duree = dureeTexte(video.duration_seconds);
  return (
    <span className="relative block aspect-video w-full max-w-full overflow-hidden rounded-lg bg-surface-container-high">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={miniatureYoutube(video.youtube_id)} alt="" loading="lazy" className="h-full w-full object-cover" />
      <span className="absolute left-1/2 top-1/2 grid h-[30px] w-[42px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[9px] bg-black/60 text-white">
        <span className="material-symbols-outlined text-[24px]">play_arrow</span>
      </span>
      {duree && <span className="absolute bottom-1.5 right-1.5 rounded bg-black/75 px-1.5 text-[11px] tabular-nums text-white">{duree}</span>}
    </span>
  );
}

function FenetreLecteur({ video, fermer }: { video: Video; fermer: () => void }) {
  const voile = useVoile(fermer);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => e.key === 'Escape' && fermer();
    document.addEventListener('keydown', touche);
    const avant = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', touche);
      document.body.style.overflow = avant;
    };
  }, [fermer]);

  return createPortal(
    <div {...voile} className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-0 sm:p-6" role="dialog" aria-modal="true" aria-label={titreAffiche(video)}>
      <div className="flex max-h-full w-full max-w-4xl flex-col gap-3 overflow-y-auto bg-surface p-4 sm:rounded-xl">
        <div className="flex items-start gap-3">
          <h3 className="min-w-0 flex-1 font-headline-md text-titre-sous text-primary">{titreAffiche(video)}</h3>
          <button type="button" onClick={fermer} aria-label="Fermer" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-surface-container-high">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <div className="aspect-video w-full overflow-hidden rounded-lg bg-black">
          <iframe
            src={lecteurYoutube(video.youtube_id)}
            title={titreAffiche(video)}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
        <a href={lienYoutube(video.youtube_id)} target="_blank" rel="noopener noreferrer" className="self-start text-sm text-primary underline underline-offset-2">
          Ouvrir sur YouTube
        </a>
      </div>
    </div>,
    document.body,
  );
}
