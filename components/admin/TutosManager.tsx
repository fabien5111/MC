'use client';

// Admin → Tutos vidéo (JEP-439) : sections et vidéos YouTube de l'onglet « Tutos
// vidéo » de /aide. Écritures par le navigateur sous la session (RLS : écriture
// réservée à l'admin), puis invalidation du cache des référentiels. Le titre
// d'une vidéo est lu chez YouTube par `/api/admin/tutos/youtube` (jamais par le
// navigateur : l'adresse interrogée est reconstruite côté serveur).
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useDialog } from '@/components/Dialog';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { useMutation } from '@/lib/use-mutation';
import { revalidateReference } from '@/lib/revalidate-reference';
import { dureeTexte, miniatureYoutube, titreAffiche, type Tuto, type TutoSectionAvecVideos } from '@/lib/tutos';

type Trouvee = { youtube_id: string; youtube_title: string; author: string | null; duration_seconds: number | null; miniature: string };

// Tables absentes de `database.types.ts` : accès non typé.
const table = (nom: string) => (createClient() as any).from(nom);

export function TutosManager({ sections }: { sections: TutoSectionAvecVideos[] }) {
  const dialog = useDialog();
  const { mutate, busy } = useMutation();

  const [lien, setLien] = useState('');
  const [trouvee, setTrouvee] = useState<Trouvee | null>(null);
  const [recherche, setRecherche] = useState(false);
  const [titrePerso, setTitrePerso] = useState('');
  const [sectionChoisie, setSectionChoisie] = useState('');
  // La section effective suit la liste : une section créée après l'ouverture de la page,
  // ou supprimée depuis, ne doit jamais laisser une valeur périmée (bouton grisé à tort).
  const sectionId = sections.find((s) => s.id === sectionChoisie)?.id ?? sections[0]?.id ?? '';
  const setSectionId = setSectionChoisie;

  const ecrire = (write: () => PromiseLike<{ error: { message: string } | null }>, errorLabel = 'Erreur') =>
    mutate(
      async () => {
        const r = await write();
        if (!r.error) await revalidateReference('tutos');
        return r;
      },
      { errorLabel },
    );

  async function interroger(url: string): Promise<Trouvee | null> {
    const r = await fetch('/api/admin/tutos/youtube', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url }),
    }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as (Trouvee & { erreur?: string }) | null;
    if (!r?.ok || !j || j.erreur) {
      await dialog.alert(j?.erreur ?? 'Impossible de joindre le serveur.');
      return null;
    }
    return j;
  }

  async function recuperer() {
    setRecherche(true);
    setTrouvee(await interroger(lien));
    setRecherche(false);
  }

  const maxPosition = (liste: { position: number }[]) => liste.reduce((m, x) => Math.max(m, x.position), 0);

  async function ajouter() {
    if (!trouvee || !sectionId) return;
    const sec = sections.find((s) => s.id === sectionId);
    const ok = await ecrire(
      () =>
        table('tutos').insert({
          section_id: sectionId,
          youtube_id: trouvee.youtube_id,
          youtube_title: trouvee.youtube_title,
          title: titrePerso.trim() || null,
          author: trouvee.author,
          duration_seconds: trouvee.duration_seconds,
          position: maxPosition(sec?.videos ?? []) + 1,
        }),
      "Ajout impossible",
    );
    if (ok) {
      setLien('');
      setTrouvee(null);
      setTitrePerso('');
    }
  }

  async function nouvelleSection() {
    const nom = await dialog.prompt('Nom de la nouvelle section', { required: true, singleLine: true, maxLength: 80 });
    if (!nom?.trim()) return;
    await ecrire(() => table('tuto_sections').insert({ title: nom.trim(), position: maxPosition(sections) + 1 }));
  }

  async function renommerSection(s: TutoSectionAvecVideos) {
    const nom = await dialog.prompt('Nom de la section', { required: true, singleLine: true, defaultValue: s.title, maxLength: 80 });
    if (!nom?.trim() || nom.trim() === s.title) return;
    await ecrire(() => table('tuto_sections').update({ title: nom.trim() }).eq('id', s.id));
  }

  async function supprimerSection(s: TutoSectionAvecVideos) {
    const n = s.videos.length;
    const ok = await dialog.confirm(
      n > 0 ? `Supprimer la section « ${s.title} » et ses ${n} vidéo${n > 1 ? 's' : ''} ?` : `Supprimer la section « ${s.title} » ?`,
    );
    if (ok) await ecrire(() => table('tuto_sections').delete().eq('id', s.id));
  }

  // Échange la position de deux voisins (les positions restent distinctes : chaque ajout prend max + 1).
  async function echanger<T extends { id: string; position: number }>(nom: string, liste: T[], i: number, sens: -1 | 1) {
    const a = liste[i];
    const b = liste[i + sens];
    if (!a || !b) return;
    await ecrire(async () => {
      const r1 = await table(nom).update({ position: b.position }).eq('id', a.id);
      if (r1.error) return r1;
      return table(nom).update({ position: a.position }).eq('id', b.id);
    });
  }

  async function titrePersonnalise(t: Tuto) {
    const v = await dialog.prompt('Titre affiché (vide = titre YouTube)', { singleLine: true, defaultValue: t.title ?? '', maxLength: 120 });
    if (v === null) return;
    await ecrire(() => table('tutos').update({ title: v.trim() || null }).eq('id', t.id));
  }

  async function rafraichir(t: Tuto) {
    const info = await interroger(`https://youtu.be/${t.youtube_id}`);
    if (!info) return;
    await ecrire(() =>
      table('tutos')
        .update({ youtube_title: info.youtube_title, author: info.author, duration_seconds: info.duration_seconds ?? t.duration_seconds })
        .eq('id', t.id),
    );
  }

  async function supprimerVideo(t: Tuto) {
    if (await dialog.confirm(`Supprimer la vidéo « ${titreAffiche(t)} » ?`)) await ecrire(() => table('tutos').delete().eq('id', t.id));
  }

  const btn = 'inline-flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high disabled:opacity-30 disabled:pointer-events-none';

  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <LoadingOverlay visible={busy} />

      <section className="flex flex-col gap-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-6 ambient-shadow">
        <h2 className="font-headline-md text-titre-sous text-primary">Ajouter une vidéo</h2>
        {sections.length === 0 ? (
          <p className="text-on-surface-variant">Créez d&apos;abord une section ci-dessous.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex min-w-0 flex-1 basis-72 flex-col gap-1">
                <span className="font-label-md text-label-md text-outline">Lien YouTube</span>
                <input
                  type="url"
                  value={lien}
                  onChange={(e) => {
                    setLien(e.target.value);
                    setTrouvee(null);
                  }}
                  placeholder="https://youtu.be/…"
                  className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </label>
              <button
                type="button"
                onClick={recuperer}
                disabled={!lien.trim() || recherche}
                className="rounded-full bg-primary px-5 py-2 font-label-md text-label-md text-on-primary hover:opacity-90 disabled:pointer-events-none disabled:opacity-40"
              >
                {recherche ? 'Recherche…' : 'Récupérer'}
              </button>
            </div>

            {trouvee && (
              <div className="flex flex-col gap-4 rounded-lg bg-surface-container-low p-3">
                <div className="flex flex-wrap gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={trouvee.miniature} alt="" className="aspect-video w-44 max-w-full rounded-md object-cover" />
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="font-semibold text-on-surface">{trouvee.youtube_title}</p>
                    <p className="text-sm text-on-surface-variant">
                      {[trouvee.author, dureeTexte(trouvee.duration_seconds)].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <label className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
                    <span className="font-label-md text-label-md text-outline">Section</span>
                    <select
                      value={sectionId}
                      onChange={(e) => setSectionId(e.target.value)}
                      className="rounded-lg border border-outline-variant bg-surface px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    >
                      {sections.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
                    <span className="font-label-md text-label-md text-outline">Titre affiché (facultatif)</span>
                    <input
                      value={titrePerso}
                      onChange={(e) => setTitrePerso(e.target.value)}
                      maxLength={120}
                      placeholder="Vide = titre YouTube"
                      className="rounded-lg border border-outline-variant bg-surface px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={ajouter}
                    disabled={!sectionId}
                    className="rounded-full bg-primary px-5 py-2 font-label-md text-label-md text-on-primary hover:opacity-90 disabled:opacity-40"
                  >
                    Ajouter la vidéo
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-headline-md text-titre-sous text-primary">Sections</h2>
          <button
            type="button"
            onClick={nouvelleSection}
            className="rounded-full border border-outline-variant px-4 py-1.5 font-label-md text-label-md text-primary hover:border-primary"
          >
            Nouvelle section
          </button>
        </div>
        {sections.length === 0 && <p className="text-on-surface-variant italic">Aucune section pour le moment.</p>}

        {sections.map((s, i) => (
          <div key={s.id} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 md:p-5">
            <div className="flex flex-wrap items-center gap-1">
              <h3 className="min-w-0 flex-1 basis-48 font-headline-md text-titre-sous text-primary">
                {s.title} <span className="font-body-md text-sm text-on-surface-variant">· {s.videos.length}</span>
              </h3>
              <button type="button" className={btn} aria-label="Monter la section" disabled={i === 0} onClick={() => echanger('tuto_sections', sections, i, -1)}>
                <span className="material-symbols-outlined text-[20px]">arrow_upward</span>
              </button>
              <button type="button" className={btn} aria-label="Descendre la section" disabled={i === sections.length - 1} onClick={() => echanger('tuto_sections', sections, i, 1)}>
                <span className="material-symbols-outlined text-[20px]">arrow_downward</span>
              </button>
              <button type="button" className={btn} aria-label="Renommer la section" onClick={() => renommerSection(s)}>
                <span className="material-symbols-outlined text-[20px]">edit</span>
              </button>
              <button type="button" className={btn} aria-label="Supprimer la section" onClick={() => supprimerSection(s)}>
                <span className="material-symbols-outlined text-[20px]">delete</span>
              </button>
            </div>

            <ul className="mt-3 flex flex-col gap-3">
              {s.videos.map((t, j) => (
                <li key={t.id} className={`flex flex-wrap items-center gap-3 ${t.visible ? '' : 'opacity-60'}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={miniatureYoutube(t.youtube_id)} alt="" className="aspect-video w-28 max-w-full shrink-0 rounded-md object-cover" />
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="line-clamp-2 text-sm font-semibold text-on-surface">{titreAffiche(t)}</p>
                    <p className="text-xs text-on-surface-variant">
                      {[!t.visible && 'Masquée', t.title?.trim() && `YouTube : ${t.youtube_title}`, dureeTexte(t.duration_seconds)].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center">
                    <button type="button" className={btn} aria-label="Monter" disabled={j === 0} onClick={() => echanger('tutos', s.videos, j, -1)}>
                      <span className="material-symbols-outlined text-[20px]">arrow_upward</span>
                    </button>
                    <button type="button" className={btn} aria-label="Descendre" disabled={j === s.videos.length - 1} onClick={() => echanger('tutos', s.videos, j, 1)}>
                      <span className="material-symbols-outlined text-[20px]">arrow_downward</span>
                    </button>
                    <button type="button" className={btn} aria-label={t.visible ? 'Masquer' : 'Afficher'} title={t.visible ? 'Masquer' : 'Afficher'} onClick={() => ecrire(() => table('tutos').update({ visible: !t.visible }).eq('id', t.id))}>
                      <span className="material-symbols-outlined text-[20px]">{t.visible ? 'visibility' : 'visibility_off'}</span>
                    </button>
                    <button type="button" className={btn} aria-label="Changer le titre affiché" title="Changer le titre affiché" onClick={() => titrePersonnalise(t)}>
                      <span className="material-symbols-outlined text-[20px]">edit</span>
                    </button>
                    <button type="button" className={btn} aria-label="Rafraîchir depuis YouTube" title="Rafraîchir depuis YouTube" onClick={() => rafraichir(t)}>
                      <span className="material-symbols-outlined text-[20px]">sync</span>
                    </button>
                    {sections.length > 1 && (
                      <select
                        aria-label="Changer de section"
                        value={t.section_id}
                        onChange={(e) => {
                          const cible = sections.find((x) => x.id === e.target.value);
                          ecrire(() => table('tutos').update({ section_id: e.target.value, position: maxPosition(cible?.videos ?? []) + 1 }).eq('id', t.id));
                        }}
                        className="ml-1 max-w-36 rounded-lg border border-outline-variant bg-surface px-2 py-1 text-xs"
                      >
                        {sections.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.title}
                          </option>
                        ))}
                      </select>
                    )}
                    <button type="button" className={btn} aria-label="Supprimer la vidéo" onClick={() => supprimerVideo(t)}>
                      <span className="material-symbols-outlined text-[20px]">delete</span>
                    </button>
                  </div>
                </li>
              ))}
              {s.videos.length === 0 && <li className="text-sm italic text-on-surface-variant">Aucune vidéo dans cette section.</li>}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
