// Catalogue des e-mails de TEST du back-office (Admin → Test e-mail) — PUR :
// aucune lecture de base, aucun envoi. Chaque type compose le MÊME contenu que
// le vrai e-mail (mêmes composeurs que la production), mais à partir de données
// FICTIVES : une fausse recette, un faux pseudo, de fausses adresses. Ainsi on
// peut relire un e-mail même quand rien ne le déclenche (aucun rappel de
// fournée à envoyer, aucun abonnement à résilier…).
//
// **Rien d'ici n'écrit** : pas de `notifier()`, pas de cloche, pas de file. La
// route d'envoi ne fait que composer puis `sendEmail`, avec un objet préfixé
// « [TEST] » pour qu'un test ne soit jamais pris pour un vrai message.
//
// Un événement ajouté au catalogue des notifications est repris d'office
// (`TYPES_EVENEMENTS`) ; le test `email-tests.test.ts` échoue si l'un d'eux n'a
// aucune donnée fictive exploitable. Les messages « précomposés » (abonnement,
// compte, contact…) sont listés à la main plus bas.
import { composeNotification, type NotificationContext } from '@/lib/notification-content';
import {
  emailConfirmationResiliation,
  emailConfirmationSouscription,
  emailEchecPaiement,
} from '@/lib/billing';
import {
  composeEmailDeploiement,
  composeNotificationAdmin,
  composeNotificationReponseMembre,
  composeReponseAdmin,
} from '@/lib/contact';
import { composerEmailConfirmation } from '@/lib/email-confirmation';
import { type PiedEmail } from '@/lib/email-gabarit';
import { corpsModeleGoTrue, type ModeleGoTrue } from '@/lib/gotrue-modeles';
import { composerEmailModeration } from '@/lib/moderation';
import { composerEmailSuppression } from '@/lib/anonymisation';
import { composerEmailNotification, composerRecapitulatif, type LigneRecap } from '@/lib/notification-email';
import {
  composerNotification,
  EVENEMENTS,
  lienNotification,
  type DefinitionEvenement,
  type DonneesEvenement,
} from '@/lib/notification-events';

/** Préfixe de l'objet : un test ne se confond jamais avec un vrai message. */
export const PREFIXE_TEST = '[TEST] ';

export type ContexteTest = {
  /** Origine du site (`siteUrl()`), pour les liens absolus. */
  urlSite: string;
  /** Prénom du destinataire fictif. */
  prenom: string;
  /** Au moins un tuto vidéo est visible (reflète la vraie signature). */
  tutos: boolean;
};

export type EmailTest = {
  sujet: string;
  /** Texte brut — toujours fourni (version texte du message). */
  texte: string;
  /** Corps HTML ; absent : le texte est mis en paragraphes, comme en production. */
  html?: string;
  /** Pied du message, comme le vrai e-mail (facultatif, obligatoire, interne). */
  pied: PiedEmail;
};

export type FamilleTest = 'Compte et sécurité' | 'Abonnement' | 'Notifications' | 'Récapitulatifs' | 'Contact';

export type TypeEmailTest = {
  cle: string;
  famille: FamilleTest;
  libelle: string;
  composer: (c: ContexteTest) => EmailTest;
};

/** Ordre d'affichage des familles dans la liste déroulante. */
export const FAMILLES_TEST: FamilleTest[] = ['Compte et sécurité', 'Abonnement', 'Notifications', 'Récapitulatifs', 'Contact'];

// ── Données fictives ───────────────────────────────────────────────────────
const RECETTE = 'Tarte au citron meringuée (test)';
const FAUX_LIEN = (c: ContexteTest) => `${c.urlSite}/auth/callback?token_hash=exemple-de-lien-de-test&type=signup`;
const DANS_3_JOURS = () => new Date(Date.now() + 3 * 86_400_000).toISOString();
const AUJOURDHUI = () => new Date().toISOString();

/** Données fictives d'un événement du catalogue des notifications. */
const DONNEES_FICTIVES: DonneesEvenement = {
  acteur: 'Camille (test)',
  acteurHandle: 'camille-test',
  titre: RECETTE,
  detail: 'Texte d’exemple pour le test',
  recetteId: 'recette-de-test',
  batchId: 'fournee-de-test',
  restants: 24,
  limite: 120,
  rechargeLe: '1 janvier',
};

/** Précisions propres à certains événements (motif, statut d'idée, objet partagé…). */
const PRECISIONS: Record<string, DonneesEvenement> = {
  recette_refusee: { detail: 'La photo est floue : merci d’en proposer une plus nette.' },
  avis_refuse: { detail: 'Le commentaire ne respecte pas la charte.' },
  partage_recu: { detail: 'la recette « Tarte au citron meringuée (test) »' },
  rappel_etape: { detail: 'Préparer la pâte sucrée' },
  rappel_veille: { dejaCommencee: false },
  idee_statut: { detail: 'in_progress', note: 'Nous commençons à y travailler, merci pour l’idée !' },
  idee_fusionnee: { detail: 'Un chronomètre qui se lance tout seul' },
  moderation_avis: { detail: '12' },
};

const LIBELLES_EVENEMENTS: Record<string, string> = {
  credits_ia_80: 'Crédits IA : 80 % utilisés',
  recette_publiee: 'Recette publiée',
  recette_refusee: 'Recette refusée',
  avis_recu: 'Avis reçu sur une recette',
  recette_favori: 'Recette mise en favori',
  recette_composant: 'Recette utilisée dans un projet',
  recette_mise_en_avant: 'Recette mise en avant',
  avis_publie: 'Avis publié',
  avis_refuse: 'Avis refusé',
  nouvel_abonne: 'Nouvel abonné',
  recette_suivi: 'Recette d’un pâtissier suivi',
  partage_recu: 'Partage reçu',
  rappel_etape: 'Rappel : étape du jour',
  rappel_veille: 'Rappel : fournée demain',
  invitation_avis: 'Invitation à donner son avis',
  idee_statut: 'Boîte à idées : statut d’une idée',
  idee_fusionnee: 'Boîte à idées : idée fusionnée',
  idee_realisee: 'Boîte à idées : idée réalisée',
  moderation_recette: 'Modération : recette à valider',
  moderation_avis: 'Modération : avis à valider',
};

/**
 * Événements dont le texte est composé par un appelant (abonnement, contact,
 * compte…) : ils ont leur propre entrée plus bas, pas de gabarit générique.
 */
const PRECOMPOSES = new Set([
  'TRIAL_J3', 'TRIAL_J1', 'SUB_J3', 'SUB_J1', 'EXPIRED_J1', 'PAYMENT_FAILED',
  'SUBSCRIPTION_CONFIRMED', 'SUBSCRIPTION_CANCELLED', 'contact_deploye', 'contact_reponse',
  'mot_de_passe_change', 'compte_suspendu', 'compte_desactive', 'compte_retabli',
]);

/** Données fictives complètes d'un événement du catalogue. */
export function donneesFictives(nom: string): DonneesEvenement {
  return { ...DONNEES_FICTIVES, ...(PRECISIONS[nom] ?? {}) };
}

function typeEvenement(nom: string, def: DefinitionEvenement): TypeEmailTest {
  return {
    cle: `evenement:${nom}`,
    famille: 'Notifications',
    libelle: LIBELLES_EVENEMENTS[nom] ?? nom,
    composer: (c) => {
      const d = donneesFictives(nom);
      const g = composerNotification(def, d);
      const m = composerEmailNotification({
        prenom: c.prenom,
        titre: g.titre,
        corps: g.corps,
        urlSite: c.urlSite,
        lien: lienNotification(def, d),
      });
      return { sujet: m.sujet, texte: m.texte, html: m.html, pied: def.verrouille ? 'obligatoire' : 'preferences' };
    },
  };
}

/** Un type par événement du catalogue qui n'a pas de composeur dédié. */
export const TYPES_EVENEMENTS: TypeEmailTest[] = (Object.entries(EVENEMENTS) as [string, DefinitionEvenement][])
  .filter(([nom]) => !PRECOMPOSES.has(nom))
  .map(([nom, def]) => typeEvenement(nom, def));

// ── Abonnement ─────────────────────────────────────────────────────────────
const CONTEXTE_ABONNEMENT: NotificationContext = {
  fullName: 'Camille',
  planLabel: 'Plus',
  dateIso: DANS_3_JOURS(),
  lostFeatures: ['Import de recettes par IA', 'Stockage en ligne'],
  reducedFeatures: ['Crédits IA mensuels'],
};

function typeCronAbonnement(type: 'TRIAL_J3' | 'TRIAL_J1' | 'SUB_J3' | 'SUB_J1' | 'EXPIRED_J1', libelle: string): TypeEmailTest {
  return {
    cle: `abonnement:${type}`,
    famille: 'Abonnement',
    libelle,
    composer: () => {
      const n = composeNotification(type, { ...CONTEXTE_ABONNEMENT, dateIso: type === 'EXPIRED_J1' ? AUJOURDHUI() : DANS_3_JOURS() });
      return { sujet: n.emailSubject, texte: n.emailText, html: n.emailHtml, pied: 'preferences' };
    },
  };
}

const TYPES_ABONNEMENT: TypeEmailTest[] = [
  typeCronAbonnement('TRIAL_J3', 'Essai : fin dans 3 jours'),
  typeCronAbonnement('TRIAL_J1', 'Essai : fin demain'),
  typeCronAbonnement('SUB_J3', 'Abonnement : renouvellement dans 3 jours'),
  typeCronAbonnement('SUB_J1', 'Abonnement : renouvellement demain'),
  typeCronAbonnement('EXPIRED_J1', 'Abonnement : expiré hier'),
  {
    cle: 'abonnement:souscription',
    famille: 'Abonnement',
    libelle: 'Confirmation de souscription',
    composer: (c) => {
      const m = emailConfirmationSouscription({
        planLabel: 'Plus',
        details: { montantCentimes: 490, devise: 'eur', intervalle: 'month', cgvVersion: null },
        finPeriodeIso: new Date(Date.now() + 30 * 86_400_000).toISOString(),
        souscritLeIso: AUJOURDHUI(),
        urlSite: c.urlSite,
        cgvChemin: '/cgv',
        cgvVersionEnVigueur: '2026-11-01',
        delaiRetractationJours: 14,
      });
      return { sujet: m.sujet, texte: m.texte, pied: 'obligatoire' };
    },
  },
  {
    cle: 'abonnement:resiliation',
    famille: 'Abonnement',
    libelle: 'Confirmation de résiliation',
    composer: (c) => {
      const m = emailConfirmationResiliation({
        planLabel: 'Plus',
        finPeriodeIso: new Date(Date.now() + 20 * 86_400_000).toISOString(),
        resilieLeIso: AUJOURDHUI(),
        urlSite: c.urlSite,
      });
      return { sujet: m.sujet, texte: m.texte, pied: 'obligatoire' };
    },
  },
  {
    cle: 'abonnement:echec_paiement',
    famille: 'Abonnement',
    libelle: 'Échec de prélèvement',
    composer: (c) => ({
      sujet: 'Le paiement de votre abonnement a échoué',
      texte: emailEchecPaiement({
        corps: 'Bonjour,\n\nLe dernier prélèvement de votre abonnement Plus n’a pas pu être effectué.',
        urlSite: c.urlSite,
        urlPortail: 'https://billing.stripe.com/p/login/exemple-de-test',
      }),
      pied: 'preferences',
    }),
  },
];

// ── Compte et sécurité ─────────────────────────────────────────────────────
function typeGoTrue(modele: ModeleGoTrue, libelle: string): TypeEmailTest {
  return {
    cle: `gotrue:${modele}`,
    famille: 'Compte et sécurité',
    libelle,
    composer: (c) => {
      const m = corpsModeleGoTrue(modele, { urlSite: c.urlSite, lien: FAUX_LIEN(c), tutos: c.tutos });
      const texte = m.html.replace(/<br\s*\/?>/g, '\n').replace(/<\/p>/g, '\n\n').replace(/<[^>]+>/g, '').trim();
      return { sujet: m.objet, texte, html: m.html, pied: 'obligatoire' };
    },
  };
}

const TYPES_COMPTE: TypeEmailTest[] = [
  typeGoTrue('confirmation-inscription', 'Confirmation d’inscription'),
  typeGoTrue('mot-de-passe-oublie', 'Mot de passe oublié'),
  typeGoTrue('changement-email', 'Changement d’adresse e-mail'),
  {
    cle: 'compte:relance_confirmation',
    famille: 'Compte et sécurité',
    libelle: 'Relance de confirmation d’adresse (admin)',
    composer: (c) => {
      const m = composerEmailConfirmation({ lien: FAUX_LIEN(c), pseudo: c.prenom });
      return { sujet: m.sujet, texte: m.texte, html: m.html, pied: 'obligatoire' };
    },
  },
  {
    cle: 'compte:mot_de_passe_change',
    famille: 'Compte et sécurité',
    libelle: 'Alerte : mot de passe modifié',
    composer: (c) => ({
      sujet: 'Votre mot de passe a été modifié',
      texte:
        `Le mot de passe de votre compte Je pâtisse ! vient d’être modifié.\n\nSi vous êtes à l’origine de ce changement, ` +
        `vous n’avez rien à faire. Sinon, contactez-nous sans attendre : ${c.urlSite}/contact`,
      pied: 'obligatoire',
    }),
  },
  ...(['suspendre', 'desactiver', 'lever'] as const).map(
    (action): TypeEmailTest => ({
      cle: `compte:moderation_${action}`,
      famille: 'Compte et sécurité',
      libelle: { suspendre: 'Compte suspendu', desactiver: 'Compte désactivé', lever: 'Compte rétabli' }[action],
      composer: (c) => {
        const m = composerEmailModeration({
          action,
          motif: action === 'lever' ? null : 'Propos contraires à la charte (motif d’exemple)',
          jusquAu: action === 'suspendre' ? new Date(Date.now() + 7 * 86_400_000).toISOString() : null,
          abonnement: 'aucune',
          finPeriode: null,
          urlSite: c.urlSite,
          urlPortail: null,
        });
        return { sujet: m.sujet, texte: m.texte, pied: 'obligatoire' };
      },
    }),
  ),
  ...(['membre', 'admin'] as const).map(
    (origine): TypeEmailTest => ({
      cle: `compte:suppression_${origine}`,
      famille: 'Compte et sécurité',
      libelle: origine === 'membre' ? 'Compte supprimé (à la demande du membre)' : 'Compte supprimé (par l’équipe)',
      composer: (c) => {
        const m = composerEmailSuppression({ origine, motif: 'Motif d’exemple', abonnementResilie: true, urlSite: c.urlSite });
        return { sujet: m.sujet, texte: m.texte, pied: 'obligatoire' };
      },
    }),
  ),
];

// ── Récapitulatifs ─────────────────────────────────────────────────────────
function lignesRecapFictives(c: ContexteTest): LigneRecap[] {
  const lignes: LigneRecap[] = [];
  for (const nom of ['rappel_etape', 'rappel_veille', 'recette_favori', 'nouvel_abonne', 'idee_realisee']) {
    const def = EVENEMENTS[nom as keyof typeof EVENEMENTS] as DefinitionEvenement;
    const d = donneesFictives(nom);
    const g = composerNotification(def, d);
    lignes.push({ categorie: def.categorie, rubrique: def.rubrique, titre: g.titre, corps: g.corps, lien: lienNotification(def, d) });
  }
  void c;
  return lignes;
}

const TYPES_RECAP: TypeEmailTest[] = (['quotidien', 'hebdo'] as const).map(
  (rythme): TypeEmailTest => ({
    cle: `recap:${rythme}`,
    famille: 'Récapitulatifs',
    libelle: rythme === 'quotidien' ? 'Récapitulatif quotidien' : 'Récapitulatif hebdomadaire',
    composer: (c) => {
      const m = composerRecapitulatif({ prenom: c.prenom, lignes: lignesRecapFictives(c), rythme, urlSite: c.urlSite });
      return { sujet: m.sujet, texte: m.texte, html: m.html, pied: 'preferences' };
    },
  }),
);

// ── Contact ────────────────────────────────────────────────────────────────
const TYPES_CONTACT: TypeEmailTest[] = [
  {
    cle: 'contact:notification_admin',
    famille: 'Contact',
    libelle: 'Nouvelle demande de contact (à l’équipe)',
    composer: (c) => {
      const m = composeNotificationAdmin({
        reference: 'JP-TEST-0001',
        type: 'bug',
        subject: 'Le bouton Enregistrer ne répond pas (test)',
        message: 'Bonjour,\n\nQuand je clique sur Enregistrer, rien ne se passe. Message d’exemple.',
        authorLabel: 'Camille (test)',
        authorEmail: 'camille.test@example.com',
        createdAtIso: AUJOURDHUI(),
        pageUrl: `${c.urlSite}/creer`,
        browserContext: 'Chrome 130, Android 14 (exemple)',
        jiraIssueKey: 'JEP-0',
        adminUrl: `${c.urlSite}/admin/contact/JP-TEST-0001`,
      });
      return { sujet: m.subject, texte: m.text, html: m.html, pied: 'interne' };
    },
  },
  {
    cle: 'contact:reponse_admin',
    famille: 'Contact',
    libelle: 'Réponse de l’équipe au demandeur',
    composer: (c) => {
      const m = composeReponseAdmin({
        reference: 'JP-TEST-0001',
        authorFirstName: c.prenom,
        replyBody: 'Merci pour votre message. Nous avons identifié le problème et nous le corrigeons. (réponse d’exemple)',
        originalSubject: 'Le bouton Enregistrer ne répond pas (test)',
        originalMessage: 'Quand je clique sur Enregistrer, rien ne se passe.',
        originalDateIso: AUJOURDHUI(),
        photoMemberUrl: `${c.urlSite}/reglages/mes-demandes/JP-TEST-0001`,
        membreConnecte: true,
        siteUrl: c.urlSite,
      });
      return { sujet: m.subject, texte: m.text, html: m.html, pied: 'obligatoire' };
    },
  },
  {
    cle: 'contact:deploiement',
    famille: 'Contact',
    libelle: 'Problème corrigé en ligne (déploiement)',
    composer: (c) => {
      const m = composeEmailDeploiement({
        reference: 'JP-TEST-0001',
        authorFirstName: c.prenom,
        subject: 'Le bouton Enregistrer ne répond pas (test)',
        siteUrl: c.urlSite,
        membreConnecte: true,
      });
      return { sujet: m.subject, texte: m.text, html: m.html, pied: 'obligatoire' };
    },
  },
  {
    cle: 'contact:reponse_membre',
    famille: 'Contact',
    libelle: 'Réponse du demandeur (à l’équipe)',
    composer: (c) => {
      const m = composeNotificationReponseMembre({
        reference: 'JP-TEST-0001',
        subject: 'Le bouton Enregistrer ne répond pas (test)',
        body: 'Merci, mais le problème persiste chez moi. (réponse d’exemple)',
        adminUrl: `${c.urlSite}/admin/contact/JP-TEST-0001`,
      });
      return { sujet: m.subject, texte: m.text, html: m.html, pied: 'interne' };
    },
  },
];

/** Tous les types, dans l'ordre d'affichage (par famille). */
export const TYPES_EMAIL_TEST: TypeEmailTest[] = [
  ...TYPES_COMPTE,
  ...TYPES_ABONNEMENT,
  ...TYPES_EVENEMENTS,
  ...TYPES_RECAP,
  ...TYPES_CONTACT,
];

export function typeEmailTest(cle: string): TypeEmailTest | null {
  return TYPES_EMAIL_TEST.find((t) => t.cle === cle) ?? null;
}

