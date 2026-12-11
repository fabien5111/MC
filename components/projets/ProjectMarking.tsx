'use client';

// Marquage d'une recette issue du mode projet, sur sa propre fiche (spec
// §8.4) : discret, sans hiérarchiser les recettes entre elles — un badge et
// une liste de crédits, pas un habillage différent du reste de la fiche.
//
// Affiché pour TOUTE recette `kind = 'project'`, quel que soit son
// `project_stage` (`ready` ou `dissolved`) : le marquage et les crédits
// survivent à la dissolution (spec §9, CLAUDE.md « Dissolution assumée dans
// /creer »). Seule la réversibilité (repasser en brouillon) est réservée à
// `ready` — un projet dissous n'a plus de dialogue où retourner. Le geste lui-même
// (« Rouvrir le projet », ou « Dupliquer pour retravailler » pour une recette
// publiée) vit dans components/projets/RouvrirProjet.tsx, partagé avec le rail.
import { useState } from 'react';
import { BoutonRouvrirProjet } from '@/components/projets/RouvrirProjet';
import type { ProjectCredit } from '@/lib/projects-data';

export function ProjectMarking({
  recipeId,
  stage,
  isOwner,
  status,
  credits,
}: {
  recipeId: string;
  stage: string | null;
  isOwner: boolean;
  status: string | null;
  credits: ProjectCredit[];
}) {
  const [ouvert, setOuvert] = useState(false);

  return (
    <div className="no-print mb-8 rounded-xl border border-outline-variant bg-surface-container-low px-5 py-3">
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        className="flex w-full items-center gap-2 text-left"
      >
        <span className="material-symbols-outlined text-[18px] text-on-surface-variant">account_tree</span>
        <span className="font-body-md text-[13px] text-on-surface-variant">
          Recette composée à partir de plusieurs recettes de base
          {stage === 'dissolved' ? ' (composants dissous depuis)' : ''}
        </span>
        <span className="material-symbols-outlined ml-auto text-[18px] text-on-surface-variant">
          {ouvert ? 'expand_less' : 'expand_more'}
        </span>
      </button>

      {ouvert && (
        <div className="mt-3 border-t border-outline-variant pt-3">
          {credits.length > 0 && (
            <ul className="mb-3 space-y-1">
              {credits.map((c, i) => (
                <li key={i} className="text-[13px] text-on-surface">
                  <span className="font-semibold">{c.name}</span>
                  {c.role ? ` (${c.role})` : ''}
                  {c.sourceTitle && (
                    <>
                      {' — '}
                      {/* Lien inactif (recette source supprimée ou
                          dépubliée) : le nom de l'auteur reste affiché quand
                          même (§9). `sourceRecipeId` non nul suffit pour
                          tenter le lien — la RLS décide s'il mène quelque
                          part. */}
                      {c.sourceRecipeId ? (
                        <a href={`/recette/${c.sourceRecipeId}`} className="text-primary hover:underline">
                          {c.sourceTitle}
                        </a>
                      ) : (
                        c.sourceTitle
                      )}
                      {c.sourceAuthorName ? ` (${c.sourceAuthorName})` : ''}
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}

          {/* Les fournées d'essai ne sont pas sur la fiche (JEP-430) : elles
              restent sur la page du projet validé. */}
          {isOwner && (
            <a href={`/projets/${recipeId}`} className="mb-2 mr-4 inline-block font-label-md text-[12px] font-semibold text-primary hover:underline">
              Voir le projet et ses essais
            </a>
          )}
          {isOwner && stage === 'ready' && (
            <BoutonRouvrirProjet recette={{ id: recipeId, kind: 'project', project_stage: stage, status }} />
          )}
          {isOwner && stage === 'dissolved' && (
            <p className="text-[11.5px] text-outline">
              Recette modifiée dans l’éditeur classique : ses préparations sont dissoutes, ce projet ne peut plus être rouvert.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
