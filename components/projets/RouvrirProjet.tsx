'use client';

// « Rouvrir le projet » : défaire la validation d'un projet quand on s'est
// trompé. Un seul geste, monté à quatre endroits — action du rail et de la
// feuille « Actions » de la fiche, bandeau du projet sur la fiche
// (`ProjectMarking`), page du projet validé, carte du carnet.
//
// - projet validé en brouillon (ou refusé) : confirmation qui dit ce qui va se
//   passer, puis `rouvrirProjet` et ouverture de la page projet ;
// - recette publiée ou en modération : elle ne redevient pas un projet sous les
//   yeux des visiteurs ; on propose de la dupliquer, et la copie s'ouvre comme
//   un projet en cours (`duplicate_recipe` recopie les composants) ;
// - projet dissous : rien à rouvrir, le bouton n'est pas proposé.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useMutation } from '@/lib/use-mutation';
import { useDialog } from '@/components/Dialog';
import { useWriteGuard } from '@/components/ImpersonationProvider';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { translateQuotaError } from '@/lib/quota-message-client';
import { etatReouverture, messageDuplicationProjet, messageReouverture, type ProjectMarks } from '@/lib/projects';
import { compterFourneesLevees, rouvrirProjet } from '@/lib/projects-write';

type Recette = ProjectMarks & { id: string; status?: string | null };

export function useRouvrirProjet(recette: Recette) {
  const router = useRouter();
  const dialog = useDialog();
  const writeGuard = useWriteGuard();
  const { mutate, busy } = useMutation();
  // Le voile reste posé jusqu'à la navigation (on quitte la page).
  const [navigation, setNavigation] = useState<string | null>(null);
  const etat = etatReouverture(recette);

  async function dupliquer(motif: 'publiee' | 'moderation') {
    if (!writeGuard('Dupliquer pour retravailler')) return;
    if (
      !(await dialog.confirm(messageDuplicationProjet(motif), {
        okLabel: 'Dupliquer pour retravailler',
        largeur: 'large',
      }))
    )
      return;
    setNavigation('Duplication du projet…');
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('duplicate_recipe' as never, { p_recipe_id: recette.id } as never);
      if (error) {
        const educatif = await translateQuotaError(error.message);
        dialog.alert(educatif ?? `Duplication impossible : ${error.message}`);
        setNavigation(null);
        return;
      }
      const copie = data as unknown as string;
      // La copie redevient un projet en cours. Filtre sur `kind` : si la
      // duplication n'a pas gardé la nature de projet, on ouvre l'éditeur
      // classique plutôt qu'une page projet sans composants.
      const { data: maj } = await supabase
        .from('recipes')
        .update({ project_stage: 'wizard' } as never)
        .eq('id', copie)
        .eq('kind' as never, 'project' as never)
        .select('id');
      router.push(maj?.length ? `/projets/${copie}` : `/creer?id=${copie}`);
    } catch (e) {
      dialog.alert(`Duplication impossible : ${(e as Error).message || 'erreur inattendue'}`);
      setNavigation(null);
    }
  }

  async function rouvrir() {
    if (etat === 'publiee' || etat === 'moderation') return dupliquer(etat);
    if (etat !== 'possible') return;
    if (!writeGuard('Rouvrir le projet')) return;
    const restaurees = await compterFourneesLevees(createClient(), recette.id);
    if (
      !(await dialog.confirm(messageReouverture(restaurees), {
        okLabel: 'Rouvrir le projet',
        largeur: 'large',
        focus: 'annuler',
      }))
    )
      return;
    const ok = await mutate(
      async () => {
        await rouvrirProjet(createClient(), recette.id);
        return { error: null };
      },
      { errorLabel: 'Réouverture du projet impossible', refresh: false },
    );
    if (!ok) return;
    setNavigation('Ouverture du projet…');
    router.push(`/projets/${recette.id}`);
  }

  const libelle = etat === 'publiee' || etat === 'moderation' ? 'Dupliquer pour retravailler' : 'Rouvrir le projet';
  const voile = <LoadingOverlay visible={busy || navigation !== null} label={navigation ?? 'Réouverture du projet…'} />;
  return { etat, disponible: etat === 'possible' || etat === 'publiee' || etat === 'moderation', libelle, rouvrir, voile };
}

// Bouton autonome (page du projet validé, carte du carnet, bandeau de la fiche).
export function BoutonRouvrirProjet({
  recette,
  variante = 'lien',
}: {
  recette: Recette;
  variante?: 'lien' | 'bouton' | 'picto';
}) {
  const { disponible, libelle, rouvrir, voile } = useRouvrirProjet(recette);
  if (!disponible) return null;
  if (variante === 'picto') {
    return (
      <>
        <button
          type="button"
          title={libelle}
          aria-label={libelle}
          onClick={() => void rouvrir()}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/90 shadow transition-transform hover:scale-110"
        >
          <span className="material-symbols-outlined text-[20px] text-primary">construction</span>
        </button>
        {voile}
      </>
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => void rouvrir()}
        className={
          variante === 'bouton'
            ? 'inline-flex items-center gap-1.5 rounded-full border border-primary px-4 py-1.5 font-label-md text-[13px] font-semibold text-primary hover:bg-primary/5'
            : 'inline-flex items-center gap-1 font-label-md text-[12px] font-semibold text-primary hover:underline'
        }
      >
        <span className="material-symbols-outlined text-[18px]">construction</span>
        {libelle}
      </button>
      {voile}
    </>
  );
}
