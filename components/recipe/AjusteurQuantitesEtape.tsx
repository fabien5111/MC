'use client';

// « Ajuster les quantités » d'une étape de l'éditeur de recette, SANS fournée
// (JEP-435). L'auteur dit ce qu'il a obtenu (« 50 g en trop »), le poids qu'il
// vise, ou un coefficient ; le panneau montre l'aperçu ligne à ligne, puis
// « Appliquer » réécrit les quantités du FORMULAIRE — rien n'est enregistré
// avant « Enregistrer », comme le bouton d'ajustement des retours de fournée.
//
// Sur ordinateur le panneau se déplie dans la carte de l'étape ; sous 768 px il
// remonte du bas dans une feuille (`BottomSheet`), comme les autres tiroirs.
// Le calcul est dans `lib/ajustement-etape.ts` (pur, testé) ; l'écran parent
// possède l'état du formulaire et applique le coefficient (`onAppliquer`).
import { useEffect, useRef, useState } from 'react';
import { BottomSheet } from '@/components/BottomSheet';
import { useEcartProposeEtape, type AjustementEcart } from '@/components/batch/DerniereFois';
import {
  apercuAjustement,
  coefficientAjustement,
  coefficientSuspect,
  lignesChiffrees,
  type ModeAjustement,
  type SensEcart,
} from '@/lib/ajustement-etape';
import type { SeuilsArrondi } from '@/lib/arrondi-unite';
import type { EstimateurMasse, LigneMasse } from '@/lib/batch-lecons';
import { fmtNum } from '@/lib/recipe-plan';

export type PorteeAjustement = 'etape' | 'recette';

// Demande d'ouverture venue d'ailleurs (bouton des retours de fournée) : `n`
// change à chaque clic, pour rouvrir même un panneau déjà ouvert puis refermé.
export type DemandeAjusteur = { n: number; mode: ModeAjustement; sens: SensEcart; valeur: string; note?: string };

type Props = {
  lignes: { name: string; qty: string; unit: string }[];
  lignesMasse: LigneMasse[];
  estimerMasse: EstimateurMasse;
  seuils: SeuilsArrondi | null;
  // Nombre d'étapes et de lignes chiffrées de TOUTE la recette (portée « recette »).
  totalEtapes: number;
  totalLignes: number;
  // Étape vue par les retours de fournée : quand l'un d'eux propose déjà un
  // ajustement, son bouton (sous « Retours de mes fournées ») est l'unique
  // porte vers ce panneau — le bouton « Ajuster les quantités » se masque.
  stepId: number;
  ajustement: AjustementEcart;
  demande: DemandeAjusteur | null;
  // Dernier ajustement appliqué sur cette étape et non encore annulé.
  dernier: { coef: number; portee: PorteeAjustement } | null;
  onAppliquer: (coef: number, portee: PorteeAjustement) => void;
  onAnnuler: () => void;
};

const MODES: { id: ModeAjustement; label: string }[] = [
  { id: 'ecart', label: 'Quantité obtenue' },
  { id: 'poids', label: 'Poids visé' },
  { id: 'coefficient', label: 'Coefficient' },
];

function Segment<T extends string>({
  valeur,
  options,
  onChange,
  label,
  className = '',
}: {
  valeur: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`flex overflow-hidden rounded border border-outline-variant bg-white ${className}`}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={valeur === o.id}
          onClick={() => onChange(o.id)}
          className={`min-w-0 flex-1 border-r border-outline-variant px-2 py-2 text-[13px] last:border-r-0 ${
            valeur === o.id ? 'bg-primary font-semibold text-on-primary' : 'text-on-surface hover:bg-surface-container-low'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function AjusteurQuantitesEtape({
  lignes,
  lignesMasse,
  estimerMasse,
  seuils,
  totalEtapes,
  totalLignes,
  stepId,
  ajustement,
  demande,
  dernier,
  onAppliquer,
  onAnnuler,
}: Props) {
  const masquerBouton = useEcartProposeEtape(stepId, ajustement);
  const [ouvert, setOuvert] = useState(false);
  const [mode, setMode] = useState<ModeAjustement>('ecart');
  const [sens, setSens] = useState<SensEcart>('trop');
  const [valeur, setValeur] = useState('');
  const [portee, setPortee] = useState<PorteeAjustement>('etape');
  // Explication d'une valeur préremplie par une fournée ; effacée dès qu'on retouche.
  const [note, setNote] = useState<string | null>(null);
  const [large, setLarge] = useState(true);
  const racine = useRef<HTMLDivElement>(null);

  // Même seuil que la feuille (`md`) : au-dessus, panneau dans la carte.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const maj = () => setLarge(mq.matches);
    maj();
    mq.addEventListener('change', maj);
    return () => mq.removeEventListener('change', maj);
  }, []);

  // Ouverture demandée par le bouton des retours de fournée.
  const dernierN = useRef(0);
  useEffect(() => {
    if (!demande || demande.n === dernierN.current) return;
    dernierN.current = demande.n;
    setMode(demande.mode);
    setSens(demande.sens);
    setValeur(demande.valeur);
    setPortee('etape');
    setNote(demande.note ?? null);
    setOuvert(true);
    // Le bouton des retours est en haut de la carte, le panneau plus bas.
    requestAnimationFrame(() => racine.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }, [demande]);

  const masse = estimerMasse(lignesMasse);
  const nonConvertis = masse.nonConvertis;
  const coef = coefficientAjustement({ mode, valeur, sens, masse: masse.grammes });
  // Écart et poids reposent sur la masse : une ligne sans conversion la fausse.
  const masseFiable = mode === 'coefficient' || nonConvertis.length === 0;
  const apercu = coef != null ? apercuAjustement(lignes, coef, seuils) : [];
  const chiffrees = lignesChiffrees(lignes);
  const peutAppliquer = coef != null && masseFiable && chiffrees > 0;

  const ouvrir = () => {
    setMode('ecart');
    setSens('trop');
    setValeur('');
    setPortee('etape');
    setNote(null);
    setOuvert(true);
  };
  const fermer = () => setOuvert(false);
  const appliquer = () => {
    if (coef == null || !peutAppliquer) return;
    onAppliquer(coef, portee);
    setOuvert(false);
  };
  const changerMode = (m: ModeAjustement) => {
    setMode(m);
    setValeur('');
    setNote(null);
  };
  const saisir = (v: string) => {
    setValeur(v);
    setNote(null);
  };

  const f = (v: number | null, u: string) => (v == null ? '—' : `${fmtNum(v)}${u ? ` ${u}` : ''}`);
  const totalApres = apercu.reduce((a, l) => a + (l.apres != null && l.unite === 'g' ? l.apres : 0), 0);

  const panneau = (
    <div className="flex flex-col gap-4 rounded border border-primary bg-surface-container-low p-4 max-md:border-0 max-md:bg-transparent max-md:p-0">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="font-headline-md text-[18px] leading-tight text-primary">Ajuster les quantités de cette étape</h4>
          <p className="mt-0.5 text-[13px] text-on-surface-variant">
            Corrige les quantités de la recette elle-même. Rien n&apos;est écrit avant « Enregistrer ».
          </p>
        </div>
        <button type="button" onClick={fermer} aria-label="Fermer" className="p-1 text-outline hover:text-on-surface">
          <span className="material-symbols-outlined">close</span>
        </button>
      </div>

      <Segment valeur={mode} options={MODES} onChange={changerMode} label="Façon de saisir" />

      {mode === 'ecart' && (
        <div className="flex flex-col gap-2">
          <span className="font-label-md text-label-md uppercase text-outline">Qu&apos;avez-vous obtenu en trop ou en moins ?</span>
          <Segment
            valeur={sens}
            options={[
              { id: 'trop' as SensEcart, label: 'En trop' },
              { id: 'manque' as SensEcart, label: 'Manquants' },
            ]}
            onChange={(v) => {
              setSens(v);
              setNote(null);
            }}
            label="Sens de l'écart"
            className="max-w-xs"
          />
          <label className="flex items-center gap-2">
            <input
              value={valeur}
              onChange={(e) => saisir(e.target.value)}
              inputMode="decimal"
              placeholder="0"
              aria-label="Écart en grammes"
              className="editorial-input w-28 text-on-surface"
            />
            <span className="text-on-surface-variant">g</span>
          </label>
          <p className="text-[12px] text-on-surface-variant">
            {masse.grammes > 0 ? `La recette donne ${fmtNum(Math.round(masse.grammes))} g pour cette étape.` : 'La masse de cette étape est inconnue.'} Le coefficient
            ramène la quantité à ce que vous visiez.
          </p>
        </div>
      )}
      {mode === 'poids' && (
        <div className="flex flex-col gap-2">
          <span className="font-label-md text-label-md uppercase text-outline">Poids que vous voulez obtenir</span>
          <label className="flex items-center gap-2">
            <input
              value={valeur}
              onChange={(e) => saisir(e.target.value)}
              inputMode="decimal"
              placeholder="0"
              aria-label="Poids visé en grammes"
              className="editorial-input w-28 text-on-surface"
            />
            <span className="text-on-surface-variant">g</span>
          </label>
          <p className="text-[12px] text-on-surface-variant">
            {masse.grammes > 0 ? `Masse actuelle de l'étape : ${fmtNum(Math.round(masse.grammes))} g.` : 'La masse de cette étape est inconnue.'}
          </p>
        </div>
      )}
      {mode === 'coefficient' && (
        <div className="flex flex-col gap-2">
          <span className="font-label-md text-label-md uppercase text-outline">Coefficient à appliquer</span>
          <label className="flex items-center gap-2">
            <span className="text-on-surface-variant">×</span>
            <input
              value={valeur}
              onChange={(e) => saisir(e.target.value)}
              inputMode="decimal"
              placeholder="1"
              aria-label="Coefficient"
              className="editorial-input w-28 text-on-surface"
            />
          </label>
        </div>
      )}

      {note && <p className="rounded border border-dashed border-primary px-3 py-2 text-[12px] text-primary">{note}</p>}

      {!masseFiable && (
        <p className="rounded bg-amber-50 px-3 py-2 text-[13px] text-amber-900" role="alert">
          Le calcul n&apos;est pas fiable : pas de masse volumique ou de conversion pour {nonConvertis.join(', ')}. À renseigner dans le référentiel des
          ingrédients, ou saisissez un coefficient.
        </p>
      )}

      {totalEtapes > 1 && (
        <div className="flex flex-col gap-2">
          <span className="font-label-md text-label-md uppercase text-outline">Appliquer à</span>
          <Segment
            valeur={portee}
            options={[
              { id: 'etape' as PorteeAjustement, label: 'Cette étape' },
              { id: 'recette' as PorteeAjustement, label: 'Toute la recette' },
            ]}
            onChange={setPortee}
            label="Portée de l'ajustement"
            className="max-w-xs"
          />
        </div>
      )}

      <div className="flex flex-col gap-2 rounded border border-outline-variant bg-white p-3" aria-live="polite">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-label-md text-label-md uppercase text-outline">Aperçu</span>
          {coef != null && <span className="font-headline-md text-[24px] leading-none text-primary tabular-nums">×{fmtNum(Math.round(coef * 100) / 100)}</span>}
        </div>
        {coef == null ? (
          <p className="rounded bg-amber-50 px-3 py-2 text-[13px] text-amber-900">Saisissez une valeur valide pour voir le résultat.</p>
        ) : chiffrees === 0 ? (
          <p className="text-[13px] text-on-surface-variant">Aucune quantité chiffrée dans cette étape.</p>
        ) : (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-baseline gap-x-3 gap-y-1 text-[14px] tabular-nums">
              {apercu.map((l, i) => (
                <div key={i} className="contents">
                  <span className="break-words">{l.nom}</span>
                  <span className="text-right text-on-surface-variant">{f(l.avant, l.unite)}</span>
                  <span className="text-on-surface-variant">→</span>
                  <span className="text-right font-semibold">{f(l.apres, l.unite)}</span>
                </div>
              ))}
              {masse.grammes > 0 && totalApres > 0 && (
                <div className="contents font-semibold">
                  <span className="mt-1 border-t border-outline-variant pt-1">Total en grammes</span>
                  <span className="mt-1 border-t border-outline-variant pt-1 text-right">{fmtNum(Math.round(masse.grammes))} g</span>
                  <span className="mt-1 border-t border-outline-variant pt-1">→</span>
                  <span className="mt-1 border-t border-outline-variant pt-1 text-right">{fmtNum(Math.round(totalApres))} g</span>
                </div>
              )}
            </div>
            {coefficientSuspect(coef) && (
              <p className="rounded bg-amber-50 px-3 py-2 text-[13px] text-amber-900">Coefficient très éloigné de ×1. Vérifiez la valeur saisie.</p>
            )}
            {portee === 'recette' && totalEtapes > 1 && (
              <p className="text-[12px] text-on-surface-variant">
                Le même coefficient sera appliqué aux {totalEtapes} étapes de la recette ({totalLignes} quantité{totalLignes > 1 ? 's' : ''} chiffrée
                {totalLignes > 1 ? 's' : ''}).
              </p>
            )}
          </>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={appliquer}
          disabled={!peutAppliquer}
          className="rounded bg-primary px-4 py-2 text-[14px] font-semibold text-on-primary hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Appliquer
        </button>
        <button type="button" onClick={fermer} className="rounded border border-outline-variant px-4 py-2 text-[14px] text-on-surface-variant hover:bg-surface-container-low">
          Annuler
        </button>
      </div>
    </div>
  );

  return (
    <div ref={racine} className="no-print flex flex-col gap-3 scroll-mt-32">
      {dernier && (
        <div className="flex flex-wrap items-center gap-3 rounded bg-green-50 px-3 py-2 text-[13px] font-medium text-green-800">
          <span className="min-w-0 flex-1">
            Quantités ajustées ×{fmtNum(Math.round(dernier.coef * 100) / 100)}
            {dernier.portee === 'recette' ? ' sur toute la recette' : ''} · à enregistrer avec la recette
          </span>
          <button type="button" onClick={onAnnuler} className="underline hover:opacity-80">
            Annuler l&apos;ajustement
          </button>
        </div>
      )}
      {!masquerBouton && !ouvert && (
        <button
          type="button"
          onClick={ouvrir}
          aria-expanded={false}
          className="self-start inline-flex items-center gap-1.5 rounded border border-on-surface px-3 py-2 text-[13px] font-label-md text-on-surface hover:bg-surface-container-low"
        >
          <span className="material-symbols-outlined text-[18px]">balance</span>
          Ajuster les quantités
        </button>
      )}
      {large && ouvert && panneau}
      <BottomSheet open={!large && ouvert} onClose={fermer} breakpoint="md" label="Ajuster les quantités de cette étape" sheetClassName="max-h-[88vh] overflow-y-auto">
        {!large && ouvert && (
          <div className="flex flex-col gap-3 px-4 pt-2 pb-[calc(16px+env(safe-area-inset-bottom,0px))]">
            <div className="mx-auto mb-1 h-1 w-9 rounded-full bg-outline-variant" aria-hidden />
            {panneau}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
