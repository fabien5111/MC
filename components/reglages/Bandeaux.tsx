// Bandeaux d'information posés en tête d'une rubrique des réglages : retour de
// paiement (rubrique Forfait) et refus de lecture seule (Profil et liste).
export function Bandeaux({ impersonation, abonnement }: { impersonation?: string; abonnement?: string }) {
  return (
    <>
      {abonnement === 'confirme' && (
        <p className="mb-6 flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant">
          <span className="material-symbols-outlined text-[20px]" aria-hidden>
            hourglass_top
          </span>
          {/* Le paiement est confirmé côté Stripe, mais c'est le webhook —
              asynchrone — qui écrit l'abonnement. Ne JAMAIS annoncer « activé »
              ici : au moment du retour de redirection, l'écriture peut ne pas
              avoir encore eu lieu. « Mon forfait » reflète l'état réel dès que
              le webhook est passé, sans action du membre. */}
          Paiement reçu — votre abonnement est en cours d&apos;activation, quelques instants suffisent.
        </p>
      )}
      {impersonation === 'lecture-seule' && (
        <p className="mb-6 flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant">
          <span className="material-symbols-outlined text-[20px]" aria-hidden>
            visibility
          </span>
          Cette page n&apos;est pas accessible en session de consultation (lecture seule).
        </p>
      )}
    </>
  );
}
