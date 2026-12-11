'use client';

// Boutons d'action du rail sur la fiche recette : Éditer / Lancer une fournée /
// Dupliquer — remontés depuis l'ancienne rangée d'actions sous le titre.
// Doit être monté sous <PlanProvider> (cf. app/recette/[id]/page.tsx) : le
// bouton « Lancer une fournée » partage l'état du panneau via usePlanCtx(), comme
// l'ancien PlanToggleButton qu'il remplace.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { usePlanCtx } from '@/components/recipe/PlanContext';
import { EVENEMENT_OUVRIR_SECTION } from '@/components/recipe/RepliableListe';
import { RecipeToc, stepAnchorId, type TocSections, type TocStep } from '@/components/recipe/RecipeToc';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { useDialog } from '@/components/Dialog';
import { useMutation } from '@/lib/use-mutation';
import { translateQuotaError } from '@/lib/quota-message-client';
import { PlanningIcon, DISC } from '@/components/PlanningIcon';
import { useHelpBlocks } from '@/components/help/useHelpBlocks';
import type { VisibleHelpBlock } from '@/lib/help';
import { ExtractStepsDialog, type EtapeAExtraire } from '@/components/recipe/ExtractStepsDialog';
import { actionRapideActive, declencherActionRapide } from '@/lib/actions-rapides';
import type { ConversionRef, UnitRef } from '@/lib/ingredient-conversions';
import { useRouvrirProjet } from '@/components/projets/RouvrirProjet';

// Même seuil que `SPY_THRESHOLD` dans lib/use-toc.ts : on veut retrouver la
// même étape que celle mise en surbrillance dans le sommaire au moment du
// clic sur « Éditer ».
const SPY_THRESHOLD = 160;

// Étape actuellement franchie (dernière ancre `sec-etape-N` passée sous le
// seuil de lecture), pour rouvrir l'éditeur au même endroit de la recette
// plutôt que toujours en haut du formulaire.
function currentStepIndex(stepCount: number): number | null {
  const limit = window.scrollY + SPY_THRESHOLD;
  let current: number | null = null;
  for (let i = 0; i < stepCount; i++) {
    const el = document.getElementById(stepAnchorId(i));
    if (!el) continue;
    if (el.getBoundingClientRect().top + window.scrollY <= limit) current = i;
  }
  return current;
}

export function RecetteToc({
  recipeId,
  isOwner,
  sections,
  steps,
  status,
  isPublic,
  isAdmin,
  extraction,
  connecte = false,
  helpBlocks = [],
  kind = null,
  projectStage = null,
}: {
  // Membre connecté : la tuile « Listes » n'existe que pour lui (le bouton
  // « Listes » sous le titre n'est rendu qu'à un membre connecté).
  connecte?: boolean;
  recipeId: string;
  isOwner: boolean;
  sections: TocSections;
  steps: TocStep[];
  // Statut de la recette + visibilité + rôle du visiteur, uniquement pour
  // décider des actions « Publier » / « Repasser en brouillon » ci-dessous
  // (propriétaire seul) — mêmes règles que CreerForm.submit(), reproduites
  // ici pour publier/dépublier sans rouvrir l'éditeur.
  status: string;
  isPublic: boolean;
  isAdmin: boolean;
  // « Extraire des étapes » (JEP-258) : membre connecté seulement, toute
  // recette lisible (la sienne comme celle d'un autre). `allowed` = droit
  // `extraction_etapes` (plan Pro) ; sans lui l'action reste visible et
  // explique ce qui manque (doctrine de `LockedAction`). Absent : pas d'action.
  extraction?: {
    allowed: boolean;
    recipeTitle: string;
    steps: EtapeAExtraire[];
    conversions: ConversionRef[];
    units: UnitRef[];
    densities: { name: string; density_g_per_ml: number }[];
  };
  // Blocs d'aide de la page `recette` (JEP-373) : fenêtre d'extraction.
  helpBlocks?: VisibleHelpBlock[];
  // Nature de la recette : un projet validé propose « Rouvrir le projet »
  // (propriétaire seul, cf. components/projets/RouvrirProjet.tsx).
  kind?: string | null;
  projectStage?: string | null;
}) {
  const router = useRouter();
  const help = useHelpBlocks(helpBlocks);
  const dialog = useDialog();
  const { mutate, busy: statusBusy } = useMutation();
  const { open, editMode, openCreate, close } = usePlanCtx();
  // Distingue Éditer (navigation) de Dupliquer (écriture puis navigation) :
  // chacun a son propre libellé de spinner.
  const [pending, setPending] = useState<'edit' | 'duplicate' | null>(null);
  const [extracting, setExtracting] = useState(false);
  const reouverture = useRouvrirProjet({ id: recipeId, kind, project_stage: projectStage, status });

  async function extract() {
    if (pending || !extraction) return;
    if (!extraction.allowed) {
      if (
        await dialog.confirm('L’extraction d’étapes en recette n’est pas incluse dans votre formule.', {
          okLabel: 'Voir les formules',
          cancelLabel: 'Fermer',
        })
      )
        router.push('/plans');
      return;
    }
    setExtracting(true);
  }

  function edit() {
    if (pending) return;
    setPending('edit');
    // Repositionne l'éditeur sur l'étape que l'on était en train de consulter,
    // au lieu de toujours le rouvrir en haut du formulaire.
    const stepIndex = currentStepIndex(steps.length);
    const suffix = stepIndex !== null ? `&step=${stepIndex + 1}` : '';
    router.push(`/creer?id=${recipeId}${suffix}`);
  }

  async function duplicate() {
    if (pending) return;
    if (!(await dialog.confirm('Dupliquer cette recette ? Une copie en brouillon sera créée.'))) return;
    setPending('duplicate');
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('duplicate_recipe' as never, { p_recipe_id: recipeId } as never);
      if (error) {
        // Même oubli du lot 5a que dans ShoppingWidget (§15) : un plafond de
        // recettes atteint affichait « MC_QUOTA_EXCEEDED:recettes_max:… »
        // tel quel.
        const educatif = await translateQuotaError(error.message);
        dialog.alert(educatif ?? `Duplication impossible : ${error.message}`);
        setPending(null);
        return;
      }
      // Pas de reset ensuite : on quitte la page, autant garder le spinner
      // affiché jusqu'à la navigation (cf. l'ancien DuplicateButton).
      router.push(`/creer?id=${data as unknown as string}`);
    } catch (e) {
      dialog.alert(`Duplication impossible : ${(e as Error).message || 'erreur inattendue'}`);
      setPending(null);
    }
  }

  // « Publier » depuis la consultation, sans rouvrir l'éditeur — réservé aux
  // brouillons (une recette refusée reste à corriger dans l'éditeur). Mêmes
  // règles que CreerForm.submit() : une recette publique soumise par un
  // non-admin part en file de modération (statut « pending »), le reste
  // (privée, ou auteur admin) publie directement.
  async function publish() {
    const toModeration = isPublic && !isAdmin;
    const confirmMsg = toModeration
      ? "Votre recette sera soumise à la validation d'un modérateur avant d'apparaître publiquement sur le site. Continuer ?"
      : undefined;
    const newStatus = toModeration ? 'pending' : 'published';
    const ok = await mutate(() => createClient().from('recipes').update({ status: newStatus }).eq('id', recipeId), {
      confirm: confirmMsg,
      errorLabel: 'Publication impossible',
    });
    if (!ok) return;
    const endpoint = toModeration ? '/api/moderation-recette' : '/api/reindex-recette';
    fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ recipeId }) }).catch(() => {});
  }

  // « Repasser en brouillon » depuis la consultation — même avertissement que
  // dans l'éditeur (CreerForm.submit()) avant de retirer une recette publiée
  // de l'accueil et des recherches.
  async function unpublish() {
    const msg = isPublic
      ? "Cette recette est publique et visible par tous. La repasser en brouillon la retirera immédiatement de l'accueil et des recherches. Continuer ?"
      : 'Cette recette est publiée. La repasser en brouillon la retirera de votre carnet publié. Continuer ?';
    const ok = await mutate(() => createClient().from('recipes').update({ status: 'draft' }).eq('id', recipeId), {
      confirm: msg,
      errorLabel: 'Opération impossible',
    });
    if (!ok) return;
    // Maintenance de l'index de similarité (§6.3) : la recette dépubliée doit
    // en être retirée.
    fetch('/api/reindex-recette', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ recipeId }) }).catch(() => {});
  }

  const actions = [
    ...(isOwner
      ? [{ id: 'edit', icon: 'edit_note', label: 'Éditer la recette', variant: 'outline' as const, onClick: edit, disabled: pending !== null }]
      : []),
    // Correctif d'une recette d'un membre par un admin (jamais pour sa propre
    // recette, déjà couverte par « Éditer la recette » ci-dessus) — même cible
    // que le bouton « Modifier » de /admin/recettes (cf. RecipesManager.tsx),
    // autorisée côté serveur par app/creer/page.tsx.
    ...(!isOwner && isAdmin
      ? [{ id: 'edit-admin', icon: 'edit_note', label: 'Modifier (admin)', variant: 'outline' as const, onClick: edit, disabled: pending !== null }]
      : []),
    ...(isOwner && status === 'draft'
      ? [{ id: 'publish', icon: 'send', label: 'Publier la recette', variant: 'filled' as const, onClick: publish, disabled: pending !== null || statusBusy }]
      : []),
    ...(isOwner && status === 'published'
      ? [{ id: 'unpublish', icon: 'unpublished', label: 'Repasser en brouillon', variant: 'outline' as const, onClick: unpublish, disabled: pending !== null || statusBusy }]
      : []),
    {
      id: 'plan',
      // Même picto que la planification ailleurs sur le site (cartes recette,
      // carnet) — pas l'icône Material générique `calendar_today` que
      // portaient les autres entrées de ce rail, pour que ce déclencheur se
      // reconnaisse au premier coup d'œil comme le même geste.
      icon: <PlanningIcon size={20} discFill={DISC.surface} />,
      label: 'Lancer une fournée',
      variant: 'outline' as const,
      // Le geste principal d'une fiche recette : grand bouton plein en tête de
      // la feuille mobile (maquette D).
      role: 'principale' as const,
      onClick: () => (open && !editMode ? close() : openCreate()),
      disabled: pending !== null,
    },
    ...(isOwner
      ? [{ id: 'duplicate', icon: 'content_copy', label: 'Dupliquer la recette', variant: 'outline' as const, onClick: duplicate, disabled: pending !== null }]
      : []),
    ...(isOwner && reouverture.disponible
      ? [
          {
            id: 'rouvrir-projet',
            icon: 'construction',
            label: reouverture.libelle,
            variant: 'outline' as const,
            onClick: () => void reouverture.rouvrir(),
            disabled: pending !== null,
          },
        ]
      : []),
    ...(extraction && extraction.steps.length > 0
      ? [
          {
            id: 'extract',
            // Sans le droit, le picto `block` remplace celui de l'action, comme
            // partout où une action est hors formule (LockedAction).
            icon: extraction.allowed ? 'content_cut' : 'block',
            label: 'Extraire des étapes en recette',
            variant: 'outline' as const,
            onClick: extract,
            disabled: pending !== null,
          },
        ]
      : []),
  ];

  // Gestes rapides de la feuille mobile : ils actionnent les boutons déjà
  // présents sous le titre (`lib/actions-rapides.ts`). Jamais dans le rail du
  // bureau, où ces boutons sont visibles.
  const rapides = [
    {
      id: 'favori',
      icon: 'favorite',
      label: 'Favori',
      variant: 'outline' as const,
      role: 'rapide' as const,
      actif: () => actionRapideActive('favori'),
      onClick: () => declencherActionRapide('favori'),
    },
    ...(connecte
      ? [
          {
            id: 'listes',
            icon: 'playlist_add',
            label: 'Listes',
            variant: 'outline' as const,
            role: 'rapide' as const,
            onClick: () => declencherActionRapide('listes'),
          },
        ]
      : []),
    {
      id: 'partager',
      icon: 'share',
      label: 'Partager',
      variant: 'outline' as const,
      role: 'rapide' as const,
      onClick: () => declencherActionRapide('partager'),
    },
    {
      id: 'imprimer',
      icon: 'print',
      label: 'Imprimer',
      variant: 'outline' as const,
      role: 'rapide' as const,
      onClick: () => declencherActionRapide('imprimer'),
    },
  ];
  // La principale en tête, puis les gestes rapides, puis le reste dans l'ordre.
  const toutes = [...actions.filter((a) => a.role === 'principale'), ...rapides, ...actions.filter((a) => a.role !== 'principale')];

  return (
    <>
      {/* `mobile="drawer"` : sous 700 px le rail disparaît, et avec lui la
          seule voie d'accès à Lancer une fournée / Éditer / Dupliquer — `BatchWidget`
          n'a pas de déclencheur propre. Le tiroir reprend les sections *et*
          ces actions. `mobileInset="nav"` pour la barre de navigation basse,
          que la fiche recette monte. */}
      <RecipeToc
        sections={sections}
        steps={steps}
        actions={toutes}
        mobile="drawer"
        mobileInset="nav"
        // Ustensiles et ingrédients sont repliés : on ouvre le bloc visé avant de défiler.
        onNavigateToSection={(id) => window.dispatchEvent(new CustomEvent(EVENEMENT_OUVRIR_SECTION, { detail: id }))}
      />
      <LoadingOverlay visible={pending !== null} label={pending === 'duplicate' ? 'Duplication de la recette…' : 'Ouverture de l’éditeur…'} />
      <LoadingOverlay visible={statusBusy} label="Mise à jour du statut…" />
      {reouverture.voile}
      {extracting && extraction && (
        <ExtractStepsDialog
          recipeId={recipeId}
          recipeTitle={extraction.recipeTitle}
          steps={extraction.steps}
          conversions={extraction.conversions}
          units={extraction.units}
          densities={extraction.densities}
          onClose={() => setExtracting(false)}
          help={help}
        />
      )}
    </>
  );
}
