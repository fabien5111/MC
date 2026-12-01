'use client';

// Onglet « Tutos vidéo » de /aide (JEP-439) : pastilles de sections, une grille
// de vignettes par section (liste compacte sur téléphone), lecteur YouTube dans
// une fenêtre. Le lecteur n'est monté — donc YouTube n'est contacté — qu'au clic.
//
// Suivi « vue / en cours » (lot 2) : pour un membre connecté seulement (`vues` et
// `userId` fournis ; sinon aucun badge, aucune écriture). La progression est lue
// dans le lecteur par l'API JS de YouTube (position / durée) et retenue en base ;
// `seen` dès `SEUIL_VUE` %. Le membre peut aussi marquer une vidéo vue / non vue.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useImpersonation } from '@/components/ImpersonationProvider';
import { useVoile } from '@/lib/use-voile';
import { ecrireVue } from '@/lib/tutos-vues-client';
import {
  dureeTexte,
  etatVue,
  lecteurYoutube,
  lienYoutube,
  miniatureYoutube,
  progressionApres,
  resumeVues,
  titreAffiche,
  type TutoSectionAvecVideos,
  type VueTuto,
} from '@/lib/tutos';

type Video = TutoSectionAvecVideos['videos'][number];
type Vues = Record<string, VueTuto>;

export function TutosSections({
  sections,
  vues: vuesInitiales,
  userId,
}: {
  sections: TutoSectionAvecVideos[];
  vues: Vues | null;
  userId: string | null;
}) {
  const impersonation = useImpersonation();
  const suivi = !!userId && vuesInitiales !== null && impersonation?.mode !== 'read_only';
  const [vues, setVues] = useState<Vues>(vuesInitiales ?? {});
  const [courante, setCourante] = useState<string | null>(null);
  const [ouverte, setOuverte] = useState<Video | null>(null);
  // Sections dépliées par le visiteur (toutes repliées à l'arrivée), non mémorisé.
  const [depliees, setDepliees] = useState<Set<string>>(new Set());
  const basculer = (id: string) =>
    setDepliees((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const affichees = sections.filter((s) => courante === null || s.id === courante);
  const afficheSuivi = vuesInitiales !== null;
  const tous = sections.flatMap((s) => s.videos);
  const bilan = resumeVues(tous, vues);

  // Mise à jour locale d'abord (badges en direct), écriture ensuite.
  const enregistrer = useCallback(
    (v: VueTuto) => {
      setVues((prev) => ({ ...prev, [v.tuto_id]: v }));
      if (suivi && userId) void ecrireVue(userId, v);
    },
    [suivi, userId],
  );

  return (
    <>
      {sections.length > 1 && (
        <nav aria-label="Sections de tutos" className="-mx-margin-mobile mb-6 flex gap-2 overflow-x-auto px-margin-mobile pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
          {[{ id: null, title: 'Toutes' }, ...sections].map((s) => (
            <button
              key={s.id ?? 'toutes'}
              type="button"
              onClick={() => {
                setCourante(s.id);
                if (s.id) setDepliees((prev) => new Set(prev).add(s.id));
              }}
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

      {afficheSuivi && (
        <div className="mb-5 flex items-center gap-3 text-sm text-on-surface-variant">
          <span>
            {bilan.vues} vidéo{bilan.vues > 1 ? 's' : ''} vue{bilan.vues > 1 ? 's' : ''} sur {bilan.total}
          </span>
          <span className="h-1.5 w-full max-w-[220px] overflow-hidden rounded-full bg-surface-container-high" aria-hidden>
            <span className="block h-full rounded-full bg-green-700" style={{ width: `${bilan.total ? Math.round((bilan.vues / bilan.total) * 100) : 0}%` }} />
          </span>
        </div>
      )}

      <div className="flex flex-col gap-4">
        {affichees.map((s) => {
          const r = resumeVues(s.videos, vues);
          return (
            <section key={s.id} className="rounded-xl border border-outline-variant bg-surface-container-lowest">
              <h2>
                <button
                  type="button"
                  onClick={() => basculer(s.id)}
                  aria-expanded={depliees.has(s.id)}
                  aria-controls={`tutos-${s.id}`}
                  className="flex w-full items-center gap-3 p-4 text-left md:px-6 md:py-5"
                >
                  <span className="material-symbols-outlined shrink-0 text-[24px] text-on-surface-variant">
                    {depliees.has(s.id) ? 'expand_less' : 'expand_more'}
                  </span>
                  <span className="min-w-0">
                    <span className="font-headline-md text-primary text-titre-section">{s.title}</span>
                    <span className="ml-3 text-xs text-on-surface-variant">
                      {s.videos.length} vidéo{s.videos.length > 1 ? 's' : ''}
                      {afficheSuivi && ` · ${r.vues} vue${r.vues > 1 ? 's' : ''}`}
                    </span>
                  </span>
                </button>
              </h2>
              {depliees.has(s.id) && (
                <div id={`tutos-${s.id}`} className="border-t border-outline-variant p-4 md:p-6">
                  {s.description && <p className="mb-4 text-sm text-on-surface-variant">{s.description}</p>}
                  <ul className="flex flex-col gap-4">
                    {s.videos.map((v) => {
                      const vue = vues[v.id];
                      const etat = etatVue(vue);
                      return (
                        <li key={v.id} className="min-w-0">
                          <button type="button" onClick={() => setOuverte(v)} className="group grid w-full grid-cols-[128px_minmax(0,1fr)] items-start gap-3 text-left md:grid-cols-[176px_minmax(0,1fr)] md:gap-4">
                            <Vignette video={v} vue={afficheSuivi ? vue : undefined} />
                            <span className="flex min-w-0 flex-col gap-1">
                              <span className="line-clamp-3 text-sm font-semibold leading-snug text-on-surface group-hover:text-primary md:text-base">{titreAffiche(v)}</span>
                              {afficheSuivi && (
                                <span className={`text-xs ${etat === 'vue' ? 'text-green-700' : 'text-on-surface-variant'}`}>
                                  {etat === 'vue' ? 'Vue' : etat === 'encours' ? `En cours · ${vue?.progress ?? 0} %` : 'Pas encore vue'}
                                </span>
                              )}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {ouverte && <FenetreLecteur video={ouverte} vue={suivi ? vues[ouverte.id] : undefined} suivi={suivi} enregistrer={enregistrer} fermer={() => setOuverte(null)} />}
    </>
  );
}

function Vignette({ video, vue }: { video: Video; vue?: VueTuto }) {
  const duree = dureeTexte(video.duration_seconds);
  const vueOk = !!vue?.seen;
  return (
    <span className="relative block aspect-video w-full max-w-full overflow-hidden rounded-lg bg-surface-container-high">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={miniatureYoutube(video.youtube_id)} alt="" loading="lazy" className={`h-full w-full object-cover ${vueOk ? 'opacity-70' : ''}`} />
      <span className="absolute left-1/2 top-1/2 grid h-[30px] w-[42px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[9px] bg-black/60 text-white">
        <span className="material-symbols-outlined text-[24px]">{vueOk ? 'replay' : 'play_arrow'}</span>
      </span>
      {vueOk && (
        <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-pill bg-white px-2 py-0.5 text-[10.5px] font-semibold text-green-700">
          <span className="material-symbols-outlined text-[13px]">check</span>Vue
        </span>
      )}
      {duree && <span className="absolute bottom-1.5 right-1.5 rounded bg-black/75 px-1.5 text-[11px] tabular-nums text-white">{duree}</span>}
      {!vueOk && !!vue?.progress && (
        <span className="absolute inset-x-0 bottom-0 h-1 bg-black/25">
          <span className="block h-full bg-red-600" style={{ width: `${vue.progress}%` }} />
        </span>
      )}
    </span>
  );
}

// ── Lecteur ───────────────────────────────────────────────────────────────

type JoueurYT = { getCurrentTime: () => number; getDuration: () => number; destroy: () => void };
type YTGlobal = {
  Player: new (el: HTMLElement, opts: { events: { onStateChange?: (e: { data: number }) => void } }) => JoueurYT;
  PlayerState: { PLAYING: number; PAUSED: number; ENDED: number };
};
declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

// Charge l'API JS de YouTube une seule fois, à la première ouverture du lecteur.
let chargementApi: Promise<YTGlobal> | null = null;
function chargerApiYoutube(): Promise<YTGlobal> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  chargementApi ??= new Promise<YTGlobal>((resolve, reject) => {
    const precedent = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      precedent?.();
      if (window.YT) resolve(window.YT);
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => {
      chargementApi = null;
      reject(new Error('API YouTube indisponible'));
    };
    document.head.appendChild(s);
  });
  return chargementApi;
}

function FenetreLecteur({
  video,
  vue,
  suivi,
  enregistrer,
  fermer,
}: {
  video: Video;
  vue: VueTuto | undefined;
  suivi: boolean;
  enregistrer: (v: VueTuto) => void;
  fermer: () => void;
}) {
  const voile = useVoile(fermer);
  const iframe = useRef<HTMLIFrameElement>(null);
  const joueur = useRef<JoueurYT | null>(null);
  // La vue à jour sans relancer l'effet du lecteur (qui ne doit se monter qu'une fois).
  const vueCourante = useRef(vue);
  vueCourante.current = vue;
  // Point de reprise figé à l'ouverture : l'iframe ne doit pas se recharger quand la progression change.
  const [debut] = useState(() => (vue && !vue.seen ? vue.position_seconds : 0));

  const sauver = useCallback(() => {
    const j = joueur.current;
    if (!suivi || !j) return;
    try {
      const duree = j.getDuration();
      if (!(duree > 0)) return;
      enregistrer({ tuto_id: video.id, ...progressionApres(vueCourante.current, j.getCurrentTime(), duree) });
    } catch {
      // Lecteur déjà détruit : rien à retenir.
    }
  }, [suivi, enregistrer, video.id]);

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

  useEffect(() => {
    if (!suivi) return;
    let minuteur: ReturnType<typeof setInterval> | undefined;
    let annule = false;
    chargerApiYoutube()
      .then((YT) => {
        if (annule || !iframe.current) return;
        joueur.current = new YT.Player(iframe.current, {
          events: {
            onStateChange: (e) => {
              clearInterval(minuteur);
              if (e.data === YT.PlayerState.PLAYING) minuteur = setInterval(sauver, 15000);
              else if (e.data === YT.PlayerState.PAUSED || e.data === YT.PlayerState.ENDED) sauver();
            },
          },
        });
      })
      .catch(() => {
        // API injoignable : la vidéo se lit quand même, sans suivi (« Marquer comme vue » reste possible).
      });
    return () => {
      annule = true;
      clearInterval(minuteur);
      sauver(); // fermeture en cours de lecture
      try {
        joueur.current?.destroy();
      } catch {
        // déjà détruit
      }
      joueur.current = null;
    };
    // `sauver` ne change qu'avec l'identité de la vidéo : le lecteur se monte une fois.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suivi, video.id]);

  const marquer = (vu: boolean) =>
    enregistrer({ tuto_id: video.id, seen: vu, progress: vu ? 100 : 0, position_seconds: 0 });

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
            ref={iframe}
            src={lecteurYoutube(video.youtube_id, { debut, suivi })}
            title={titreAffiche(video)}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          {suivi && (
            <button type="button" onClick={() => marquer(!vue?.seen)} className="inline-flex items-center gap-1 text-primary underline underline-offset-2">
              <span className="material-symbols-outlined text-[18px]">{vue?.seen ? 'replay' : 'check_circle'}</span>
              {vue?.seen ? 'Marquer comme non vue' : 'Marquer comme vue'}
            </button>
          )}
          {suivi && !vue?.seen && debut > 0 && <span className="text-on-surface-variant">Reprise à {dureeTexte(debut)}</span>}
          <a href={lienYoutube(video.youtube_id)} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
            Ouvrir sur YouTube
          </a>
        </div>
      </div>
    </div>,
    document.body,
  );
}
