'use client';

// `/projets/nouveau` — étape 1 d'un projet qui n'existe pas encore (JEP-254,
// point 1). Rien n'est écrit tant que l'utilisateur ne valide pas : c'est
// alors seulement que /api/projet crée la recette-projet avec son intention.
// Aucun appel à l'IA ici : la proposition de préparations se demande ensuite,
// depuis le bloc « Structure » de `/projets/[id]`. La page projet se relit
// depuis la base — aucune donnée ne voyage d'une page à l'autre par le
// navigateur.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDialog } from '@/components/Dialog';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { ProjectIntentStep } from '@/components/projets/ProjectIntentStep';

export function NewProjectStart() {
  const router = useRouter();
  const dialog = useDialog();
  const [busy, setBusy] = useState(false);

  async function demarrer(intent: string) {
    if (busy) return;
    setBusy(true);
    try {
      const r = await fetch('/api/projet', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ intent }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data?.id) {
        dialog.alert(data?.erreur || 'La création du projet a échoué.');
        setBusy(false);
        return;
      }
      // `replace` : revenir en arrière depuis le projet ne doit pas rouvrir
      // un écran de création, qui en créerait un second. Le voile reste
      // affiché jusqu'au démontage par la navigation.
      router.replace(`/projets/${data.id}`);
    } catch {
      dialog.alert('La création du projet a échoué.');
      setBusy(false);
    }
  }

  return (
    <>
      <LoadingOverlay visible={busy} label="Création du projet…" />
      <ProjectIntentStep disabled={busy} onSubmit={(intent) => void demarrer(intent)} />
    </>
  );
}
