'use client';

import Link from 'next/link';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useMutation } from '@/lib/use-mutation';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { CLE_TUTOS_ACCUEIL_MASQUE } from '@/lib/tutos-accueil';

// Membre connecté : bandeau « Bien démarrer en vidéo » (maquette, proposition 1),
// ou, s'il a un tuto en cours, le rappel de ce tuto. « Ne plus afficher » le
// masque définitivement : l'indicateur vit dans les métadonnées du COMPTE
// (comme l'attestation d'âge), donc d'un appareil à l'autre, sans migration.
//
// Le serveur lit l'indicateur dans le jeton de session : après l'écriture, la
// session est rafraîchie pour que le jeton le porte, sans quoi le bandeau
// reviendrait au prochain rendu. `mutate` refuse d'écrire en session « en tant
// que » en lecture seule.
export function BandeauTutosMembre({ enCours }: { enCours: { titre: string; progression: number } | null }) {
  const { mutate, busy } = useMutation();
  const [masque, setMasque] = useState(false);

  if (masque) return null;

  const masquer = async () => {
    const ok = await mutate(
      async () => {
        const supabase = createClient();
        const { error } = await supabase.auth.updateUser({ data: { [CLE_TUTOS_ACCUEIL_MASQUE]: true } });
        if (error) return { error };
        // Nouveau jeton portant l'indicateur ; un échec ici n'annule pas l'écriture
        // (le bandeau se masque quand même, au pire jusqu'à la prochaine session).
        await supabase.auth.refreshSession();
        return { error: null };
      },
      {
        // Confirmation : le geste est définitif, on rassure sur où retrouver les tutos.
        confirm: 'Masquer ce bandeau ? Les tutos restent disponibles à tout moment dans la rubrique Aide (picto « ? » en haut de page).',
        errorLabel: 'Bandeau non masqué',
      },
    );
    if (ok) setMasque(true);
  };

  return (
    <section className="mb-8 md:mb-12" aria-label="Tutos vidéo">
      <LoadingOverlay visible={busy} />
      <div className="relative flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container p-3 pr-12 md:gap-6 md:p-6 md:pr-14">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-fixed-dim text-primary md:h-[72px] md:w-[72px] md:rounded-xl">
          <span className="material-symbols-outlined text-[22px] md:text-[36px]">smart_display</span>
        </span>
        <div className="min-w-0 flex-1">
          {enCours ? (
            <>
              <p className="font-label-md text-[12px] font-semibold uppercase tracking-[0.06em] text-secondary">Reprendre où vous en étiez</p>
              <h2 className="mt-1 font-headline-md text-[16px] text-primary md:text-[20px]">{enCours.titre}</h2>
              <div className="mt-2 flex items-center gap-3">
                <span className="h-1 max-w-[260px] flex-1 rounded-sm bg-outline-variant" role="progressbar" aria-valuenow={enCours.progression} aria-valuemin={0} aria-valuemax={100} aria-label="Progression du tuto">
                  <span className="block h-1 rounded-sm bg-primary" style={{ width: `${enCours.progression}%` }} />
                </span>
                <span className="whitespace-nowrap text-[13px] text-on-surface-variant">{enCours.progression} % vu</span>
              </div>
            </>
          ) : (
            <>
              <h2 className="font-headline-md text-[16px] leading-tight text-primary md:text-[22px]">Bien démarrer en vidéo</h2>
              <p className="mt-1 hidden text-[15px] leading-relaxed text-on-surface-variant md:block">
                Des tutos courts pour créer, ajuster et planifier vos recettes.
              </p>
            </>
          )}
          {/* Téléphone : le bouton plein cède la place à un lien, pour tenir sur une ligne. */}
          <Link href="/aide" className="mt-0.5 inline-block text-[13px] font-semibold text-primary underline underline-offset-4 md:hidden">
            {enCours ? 'Voir mes tutos' : 'Tutos courts · Voir les tutos'}
          </Link>
        </div>
        <Link
          href="/aide"
          className="hidden self-start whitespace-nowrap rounded-pill bg-primary px-6 py-3 font-label-md text-[14px] text-on-primary transition-all hover:shadow-lg active:scale-95 md:inline-block md:self-center"
        >
          {enCours ? 'Voir mes tutos' : 'Voir les tutos'}
        </Link>
        <button
          type="button"
          onClick={masquer}
          disabled={busy}
          aria-label="Ne plus afficher ce bandeau"
          title="Ne plus afficher"
          className="absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary"
        >
          <span className="material-symbols-outlined text-[22px]">close</span>
        </button>
      </div>
    </section>
  );
}
