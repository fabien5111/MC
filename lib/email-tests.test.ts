// Catalogue des e-mails de test du back-office (Admin → Test e-mail).
import { describe, expect, it } from 'vitest';
import { habillerEmail } from '@/lib/email-gabarit';
import { EVENEMENTS } from '@/lib/notification-events';
import { FAMILLES_TEST, TYPES_EMAIL_TEST, typeEmailTest } from '@/lib/email-tests';

const CTX = { urlSite: 'https://dev.jepatisse.com', prenom: 'Camille', tutos: true };

describe('catalogue des e-mails de test', () => {
  it('chaque type compose un objet et un texte complets, sans valeur manquante', () => {
    for (const t of TYPES_EMAIL_TEST) {
      const m = t.composer(CTX);
      expect(m.sujet.trim(), t.cle).not.toBe('');
      expect(m.texte.trim(), t.cle).not.toBe('');
      const tout = `${m.sujet}\n${m.texte}\n${m.html ?? ''}`;
      expect(tout, t.cle).not.toMatch(/undefined|\[object|NaN|\{\{/);
      // L'habillage ne doit jamais échouer, quel que soit le type.
      expect(() => habillerEmail({ texte: m.texte, contenuHtml: m.html, pied: m.pied, urlSite: CTX.urlSite })).not.toThrow();
    }
  });
  it('clés uniques, familles connues, libellés non vides', () => {
    const cles = TYPES_EMAIL_TEST.map((t) => t.cle);
    expect(new Set(cles).size).toBe(cles.length);
    for (const t of TYPES_EMAIL_TEST) {
      expect(FAMILLES_TEST, t.cle).toContain(t.famille);
      expect(t.libelle.trim(), t.cle).not.toBe('');
    }
    expect(typeEmailTest('inconnu')).toBeNull();
  });
  it('chaque événement du catalogue des notifications a son e-mail de test', () => {
    // Les événements « précomposés » ont leur propre entrée (abonnement, compte, contact).
    const couverts = new Set(TYPES_EMAIL_TEST.map((t) => t.cle));
    const precomposes: Record<string, string> = {
      TRIAL_J3: 'abonnement:TRIAL_J3', TRIAL_J1: 'abonnement:TRIAL_J1', SUB_J3: 'abonnement:SUB_J3',
      SUB_J1: 'abonnement:SUB_J1', EXPIRED_J1: 'abonnement:EXPIRED_J1', PAYMENT_FAILED: 'abonnement:echec_paiement',
      SUBSCRIPTION_CONFIRMED: 'abonnement:souscription', SUBSCRIPTION_CANCELLED: 'abonnement:resiliation',
      contact_deploye: 'contact:deploiement', contact_reponse: 'contact:reponse_admin',
      mot_de_passe_change: 'compte:mot_de_passe_change', compte_suspendu: 'compte:moderation_suspendre',
      compte_desactive: 'compte:moderation_desactiver', compte_retabli: 'compte:moderation_lever',
    };
    for (const nom of Object.keys(EVENEMENTS)) {
      const cle = precomposes[nom] ?? `evenement:${nom}`;
      expect(couverts.has(cle), `événement « ${nom} » sans e-mail de test (${cle})`).toBe(true);
    }
  });
  it('le mail de confirmation d’inscription cite les tutos seulement s’il y en a', () => {
    const t = typeEmailTest('gotrue:confirmation-inscription')!;
    expect(t.composer(CTX).html).toContain('Pour bien démarrer');
    expect(t.composer({ ...CTX, tutos: false }).html).not.toContain('Pour bien démarrer');
  });
});
