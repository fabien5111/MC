'use client';

// Étape 1 du mode projet : une seule question, l'intention du projet. Plus de
// choix entre « IA » et « manuel » — l'IA se sollicite ensuite, depuis le bloc
// « Structure » de la page projet (bouton « Proposer avec l'IA »).
//
// Composant de pure saisie : il n'écrit rien. C'est l'appelant qui décide de
// ce que « Créer le projet » veut dire (`/projets/nouveau` : créer la recette-
// projet, rien n'existant encore en base).
import { useState } from 'react';
import { INTENT_MAX } from '@/lib/ai/project-structure';

// Exemples d'amorce (spec §4, étape 1). Trois suffisent : ils montrent la
// forme attendue d'une intention — un dessert, un format, un nombre de
// parts — sans transformer l'écran en catalogue.
const EXEMPLES = [
  'Une tarte aux fruits rouges pour 8 personnes',
  'Un entremets chocolat-passion en cercle de 20 cm',
  'Une bûche marron-cassis pour 10 personnes',
];

// Seuil aligné sur celui de `/api/projet/structure` : une intention plus
// courte ne pourrait pas servir plus tard à la proposition de l'IA.
const INTENT_MIN = 5;

const btnPrimary =
  'rounded-pill bg-primary px-6 py-3 font-label-md text-[13px] font-semibold text-on-primary transition-all hover:shadow-lg active:scale-95 disabled:opacity-40';

export function ProjectIntentStep({
  initialIntent = '',
  disabled = false,
  onSubmit,
}: {
  initialIntent?: string;
  disabled?: boolean;
  onSubmit: (intent: string) => void;
}) {
  const [intent, setIntent] = useState(initialIntent);
  const [erreur, setErreur] = useState<string | null>(null);

  function continuer() {
    const texte = intent.replace(/\s+/g, ' ').trim().slice(0, INTENT_MAX);
    if (texte.length < INTENT_MIN) {
      setErreur('Décrivez en une phrase le dessert que vous voulez réaliser.');
      return;
    }
    setErreur(null);
    onSubmit(texte);
  }

  return (
    <section className="space-y-5">
      <h2 className="font-headline-md text-primary text-titre-section">Quelle est votre intention ?</h2>
      <p className="text-sm text-on-surface-variant">
        Une phrase suffit : le dessert, son format, le nombre de parts — ce qui vous vient. Vous pourrez ensuite
        composer le projet à la main, ou demander à l’IA de proposer les préparations.
      </p>
      <textarea
        value={intent}
        onChange={(e) => setIntent(e.target.value.slice(0, INTENT_MAX))}
        rows={3}
        placeholder="Une tarte aux fruits rouges pour 8 personnes"
        className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-4 font-body-md text-[15px] outline-none focus:border-primary"
      />
      <div className="flex flex-wrap gap-2">
        {EXEMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setIntent(ex)}
            className="rounded-pill border border-outline-variant px-3 py-1.5 text-[12.5px] text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
          >
            {ex}
          </button>
        ))}
      </div>

      {erreur && <p className="text-[13px] text-error">{erreur}</p>}

      <button type="button" onClick={continuer} disabled={disabled} className={btnPrimary}>
        Créer le projet
      </button>
    </section>
  );
}
