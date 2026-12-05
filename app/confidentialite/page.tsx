// Politique de confidentialité — page publique, statique.
//
// Contenu établi à partir de ce que le code du site fait réellement (RLS,
// sous-traitants effectivement intégrés depuis la migration Infomaniak,
// usages de l'IA, impersonation journalisée, durées de conservation codées
// en base — cf. CLAUDE.md et docs/contact-jira.md pour le module contact).
// Règle de rédaction : ne rien promettre que le code ne tienne pas. La purge
// des comptes inactifs n'existant pas, elle n'y figure pas — la réintroduire
// ici en même temps que son implémentation, jamais avant. La déclaration
// d'âge (JEP-34, tracée sur le profil par JEP-270) y figure aux §§ 2, 3, 8, 9.
//
// Ce n'est PAS un avis juridique : une relecture par un professionnel reste
// recommandée avant l'ouverture publique. Plus aucun passage n'est entre
// crochets ; reste à préciser un jour. Atlassian : offre gratuite, donc pas de choix
// de région (localisation « Global », AWS) et pas de facture qui nomme
// l'entité contractante — formulation volontairement générale ; à préciser
// après lecture de son accord de traitement des données. Anthropic est
// nommé par son entité PBC (États-Unis) : c'est elle qui facture l'achat de
// crédits d'API de la console (facture du 20/08/2026). Ses conditions
// commerciales prévoient pourtant Anthropic Ireland, Limited pour un client de
// l'EEE : écart non expliqué, à revérifier si Anthropic confirme l'entité
// irlandaise (auquel cas la nommer aux § 4 et § 6). Conservation (30 jours) : article « How long
// do you store my organization's data? » du centre de confidentialité Anthropic. Les durées de conservation annoncées au
// § 8 sont appliquées par pg_cron et pgBackRest : cf. DEPLOY.md, « Tâches
// planifiées » — ne pas en changer une ici sans changer la tâche qui la tient.
//
// Cookies (JEP-128) : le § 10 EST la politique de cookies — `/cookies` n'est
// qu'une redirection vers son ancre (next.config.mjs). Ne pas en créer une
// seconde copie ailleurs. Il décrit Google Analytics tel que configuré dans
// `components/CookieConsent.tsx` (cookies 13 mois, signaux Google désactivés) :
// changer l'un impose de changer l'autre.
//
// Identité de l'éditeur (nom, statut, SIREN, adresse) lue dans `lib/legal.ts`,
// partagée avec les mentions légales (JEP-17) : une seule copie, sinon les
// deux pages finissent par se contredire au premier changement.
import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MobileNav } from '@/components/MobileNav';
import { EDITEUR } from '@/lib/legal';
import { GererCookiesButton } from '@/components/CookieConsent';

export const metadata: Metadata = { title: 'Confidentialité | Je pâtisse !' };

const CONTACT_EMAIL = 'contact@jepatisse.com';

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mb-10 scroll-mt-24">
      <h2 className="font-headline-md text-primary mb-3 text-titre-sous">{title}</h2>
      <div className="flex flex-col gap-3 font-body-md text-body-md text-on-surface-variant leading-relaxed">
        {children}
      </div>
    </section>
  );
}

function SousTitre({ children }: { children: React.ReactNode }) {
  return <h3 className="mt-2 font-semibold text-on-surface">{children}</h3>;
}

function Liste({ children }: { children: React.ReactNode }) {
  return <ul className="list-disc pl-5 flex flex-col gap-1.5">{children}</ul>;
}

// Tableau à deux ou trois colonnes. Défile horizontalement dans son propre
// cadre plutôt que de faire déborder la page sur mobile.
function Tableau({ entetes, lignes }: { entetes: string[]; lignes: React.ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-outline-variant">
      <table className="w-full border-collapse text-left text-[14px]">
        <thead className="bg-surface-container">
          <tr>
            {entetes.map((e) => (
              <th key={e} className="px-3 py-2 font-semibold text-on-surface align-top">
                {e}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne, i) => (
            <tr key={i} className="border-t border-outline-variant">
              {ligne.map((cellule, j) => (
                <td key={j} className="px-3 py-2 align-top">
                  {cellule}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Fort({ children }: { children: React.ReactNode }) {
  return <strong className="text-on-surface">{children}</strong>;
}

function LienContact() {
  return (
    <Link href="/contact" className="text-primary underline underline-offset-2">
      formulaire de contact
    </Link>
  );
}

function LienEmail() {
  return (
    <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary underline underline-offset-2">
      {CONTACT_EMAIL}
    </a>
  );
}

export default function ConfidentialitePage() {
  return (
    <>
      <Header />
      <main className="mx-auto mb-24 max-w-[760px] px-margin-mobile py-12 md:px-margin-desktop">
        <h1 className="font-headline-lg text-primary mb-2 text-titre-page">
          Politique de confidentialité
        </h1>
        <p className="mb-10 text-[13px] text-on-surface-variant">Dernière mise à jour : 14 novembre 2026.</p>

        <Section title="1. Responsable du traitement">
          <p>
            {EDITEUR.nom}, {EDITEUR.statut}, SIREN {EDITEUR.siren} (
            <Link href="/mentions-legales" className="text-primary underline underline-offset-2">
              mentions légales
            </Link>
            )
            <br />
            {EDITEUR.adresse}
          </p>
          <p>
            Contact : <LienEmail />, ou le <LienContact /> en choisissant le type « Mes données personnelles ».
          </p>
        </Section>

        <Section title="2. Données collectées">
          <SousTitre>Compte</SousTitre>
          <Liste>
            <li>
              Adresse e-mail, pseudo, mot de passe (stocké uniquement sous forme hachée), photo de profil si vous en
              ajoutez une.
            </li>
            <li>
              En cas de connexion avec Google : votre nom et votre adresse e-mail transmis par Google. Ce nom sert de
              suggestion de pseudo, que vous pouvez modifier lors de votre première connexion.
            </li>
            <li>
              La date à laquelle vous avez déclaré avoir 15 ans ou plus (ou disposer de l&apos;accord de votre
              représentant légal), et la version du texte déclaré. Nous ne vous demandons ni ne conservons votre âge ni
              votre date de naissance.
            </li>
          </Liste>

          <SousTitre>Contenus et usage du service</SousTitre>
          <Liste>
            <li>Recettes, photos (couverture, étapes), fournées et leurs notes, listes de courses, favoris.</li>
            <li>
              Photos de réalisation de vos fournées et leur légende : visibles de vous seul sur le site, jusqu&apos;à ce
              que vous en choisissiez une pour un avis publié ou pour la galerie de votre profil public. Vous pouvez
              aussi ajouter à votre profil des photos qui ne viennent pas d&apos;une fournée (votre portfolio, 24 photos
              au plus), visibles de tous.
            </li>
            <li>
              Vos préférences de notification (sur le site, par e-mail, sur le téléphone, rythme des récapitulatifs),
              réglables à tout moment depuis les réglages du compte.
            </li>
            <li>
              Si vous activez les notifications sur un appareil : l&apos;adresse technique d&apos;abonnement fournie
              par votre navigateur, ses clés de chiffrement et le type de navigateur. Elles sont supprimées quand vous
              désactivez l&apos;appareil, quand le navigateur les abandonne, ou avec votre compte.
            </li>
            <li>Avis et notes laissés sur les recettes, idées proposées et votes dans la boîte à idées.</li>
            <li>Pâtissiers que vous suivez, partages de votre carnet ou de vos recettes avec d&apos;autres membres.</li>
            <li>
              Vos favoris restent absents de votre profil public, mais <strong>l&apos;auteur d&apos;une recette est
              informé, avec votre pseudo, que vous l&apos;avez mise en favori</strong> (de même que lorsque vous le
              suivez, partagez un contenu avec lui ou laissez un avis publié).
            </li>
            <li>Projets de dessert (mode projet), y compris l&apos;intention que vous rédigez en texte libre.</li>
          </Liste>

          <SousTitre>Demandes de contact</SousTitre>
          <Liste>
            <li>Message, type de demande, photos jointes le cas échéant, réponses échangées.</li>
            <li>
              Une empreinte de votre adresse IP (hachée, jamais stockée en clair), pour lutter contre les envois
              abusifs.
            </li>
          </Liste>

          <SousTitre>Abonnement payant (le cas échéant)</SousTitre>
          <Liste>
            <li>
              Formule souscrite, statut et historique de l&apos;abonnement, identifiant client chez notre prestataire
              de paiement.
            </li>
            <li>
              <Fort>Nous ne voyons ni ne stockons jamais vos données bancaires</Fort> : elles sont saisies directement
              chez Stripe.
            </li>
          </Liste>

          <SousTitre>Données techniques</SousTitre>
          <Liste>
            <li>
              Cookies et stockage local strictement nécessaires ; avec votre accord uniquement, cookies de mesure
              d&apos;audience (voir § 10).
            </li>
            <li>Journaux de connexion et adresse IP.</li>
            <li>
              Historique de connexion à votre compte : pour chaque visite, la date de début, la dernière activité et
              le nombre de pages vues (jamais le détail des pages). Il n&apos;est enregistré que si vous êtes
              connecté, et il est consultable par l&apos;administrateur.
            </li>
            <li>
              Affichages et clics sur les encarts de nos partenaires, rattachés à votre compte si vous êtes connecté.
              Ils servent à établir des statistiques et ne sont jamais transmis aux partenaires sous une forme
              permettant de vous identifier.
            </li>
          </Liste>
        </Section>

        <Section title="3. Finalités et bases légales">
          <Tableau
            entetes={['Finalité', 'Base légale (art. 6 du RGPD)']}
            lignes={[
              ['Création et gestion du compte', 'Exécution du contrat'],
              [
                "Conservation de la preuve de votre déclaration d'âge (15 ans ou plus)",
                'Obligation légale (art. 8 du RGPD et art. 45 de la loi Informatique et Libertés : pouvoir justifier du respect de la condition d’âge)',
              ],
              [
                'Fourniture du service : carnet, fournées, listes de courses, partages, boîte à idées, mode projet',
                'Exécution du contrat',
              ],
              [
                'Fonctions assistées par IA que vous déclenchez (import, ajustement des quantités, propositions du mode projet)',
                'Exécution du contrat',
              ],
              [
                "Gestion de l'abonnement payant et facturation",
                'Exécution du contrat ; obligation légale pour la conservation comptable',
              ],
              [
                "E-mails liés au service (confirmation d'inscription, réponse à une demande, notifications d'abonnement, alertes de sécurité)",
                'Exécution du contrat',
              ],
              [
                'Notifications facultatives sur le site, par e-mail et sur le téléphone (avis, favoris, abonnés, rappels de fournée, boîte à idées), réglables par catégorie',
                'Intérêt légitime (informer les membres de ce qui les concerne) ; vous les désactivez dans vos réglages',
              ],
              [
                'Traitement des demandes de contact et suivi des signalements techniques',
                'Intérêt légitime (répondre aux demandes, corriger les anomalies)',
              ],
              [
                'Modération des contenus : pseudos, avis, idées, détection des idées en double',
                'Intérêt légitime (qualité et sécurité de la communauté)',
              ],
              ['Sécurité du site, prévention des abus, lutte contre le spam', 'Intérêt légitime'],
              [
                "Accès d'un administrateur à un compte à des fins d'assistance ou de modération (voir § 5)",
                'Intérêt légitime',
              ],
              [
                'Historique de connexion des membres (assistance, sécurité, statistiques d’usage)',
                'Intérêt légitime',
              ],
              [
                'Statistiques des encarts partenaires',
                'Intérêt légitime (rendre compte de la diffusion aux partenaires)',
              ],
              [
                'Mesure d’audience (Google Analytics) : statistiques de fréquentation pour améliorer le site',
                'Consentement (art. 82 de la loi Informatique et Libertés), retirable à tout moment',
              ],
              ['Conservation des données de connexion', 'Obligation légale (LCEN, décret n° 2021-1362)'],
            ]}
          />
          <p>Aucune donnée n&apos;est vendue, ni utilisée à des fins publicitaires par un tiers.</p>
        </Section>

        <Section title="4. Recours à l'intelligence artificielle">
          <p>Certaines fonctionnalités s&apos;appuient sur l&apos;API Claude d&apos;Anthropic PBC (États-Unis) :</p>
          <Liste>
            <li>
              lecture des photos de pages et structuration des recettes importées (texte collé, photo, PDF) ;
            </li>
            <li>ajustement des quantités à partir d&apos;une consigne en texte libre ;</li>
            <li>
              mode projet : proposition de format, de composants et de recettes de base à partir de l&apos;intention
              que vous rédigez ;
            </li>
            <li>contrôle des pseudos à l&apos;inscription ;</li>
            <li>score indicatif sur les avis soumis à modération ;</li>
            <li>
              détection d&apos;idées en double dans la boîte à idées, qui compare le texte des idées déjà publiées ;
            </li>
            <li>
              contrôle des recettes soumises à la publication publique : modération du contenu et détection de
              reprises de textes existants, y compris par une recherche web de quelques phrases de la recette.
            </li>
          </Liste>
          <p>
            Seuls les contenus nécessaires à chaque traitement sont transmis (recette importée, pseudo choisi, avis
            rédigé, texte des idées, recette soumise à la publication). Selon les conditions commerciales
            d&apos;Anthropic, ces données <Fort>ne servent pas à entraîner ses modèles</Fort>. Anthropic les supprime
            automatiquement de ses serveurs <Fort>au plus tard 30 jours</Fort> après leur réception, sauf si une
            conservation plus longue est nécessaire pour faire respecter sa politique d&apos;utilisation ou pour se
            conformer à la loi.
          </p>
          <SousTitre>Décisions automatisées</SousTitre>
          <Liste>
            <li>
              <Fort>Pseudo</Fort> : un pseudo jugé inapproprié par le contrôle automatique est refusé sans
              intervention humaine. Si vous estimez ce refus injustifié, écrivez-nous via le <LienContact /> : une
              personne réexaminera votre demande.
            </li>
            <li>
              <Fort>Avis</Fort> : le score calculé par l&apos;IA ne sert qu&apos;à prioriser la file de modération.
              Tout avis commenté est validé ou refusé par une personne.
            </li>
            <li>
              <Fort>Recettes</Fort> : le contrôle automatique produit un verdict indicatif pour le modérateur. Une
              recette publique d&apos;un membre n&apos;est publiée qu&apos;après validation par une personne.
            </li>
            <li>
              <Fort>Idées</Fort> : la détection de doublons ne fait que suggérer. Aucune idée n&apos;est fusionnée
              ni refusée sans décision d&apos;un administrateur.
            </li>
          </Liste>
        </Section>

        <Section title="5. Accès par l'équipe du site">
          <p>
            Pour l&apos;assistance aux membres et la modération, un administrateur peut se connecter temporairement
            « en tant que » votre compte. Cet accès est :
          </p>
          <Liste>
            <li>limité à une heure par session ;</li>
            <li>
              en lecture seule par défaut — la possibilité d&apos;écrire est réservée aux administrateurs
              expressément habilités ;
            </li>
            <li>
              <Fort>enregistré dans un journal d&apos;audit</Fort> : date, administrateur concerné, écritures
              effectuées ou refusées.
            </li>
          </Liste>
          <p>
            Il n&apos;est jamais utilisé à d&apos;autres fins que l&apos;assistance, la modération ou la sécurité du
            service.
          </p>
        </Section>

        <Section title="6. Destinataires des données">
          <p>
            Vos données ne sont accessibles qu&apos;à l&apos;éditeur du site et aux prestataires suivants, dans la
            limite de ce qui est nécessaire à leur prestation.
          </p>
          <SousTitre>Sous-traitants (art. 28 du RGPD), liés par un contrat de sous-traitance</SousTitre>
          <Liste>
            <li>
              <Fort>Infomaniak Network SA</Fort> (Suisse) — hébergement de l&apos;application, de la base de données
              et des photos, à Genève.
            </li>
            <li>
              <Fort>Anthropic PBC</Fort> (États-Unis) — traitements par IA (voir § 4). Pour la recherche web du contrôle des recettes, Anthropic s&apos;appuie sur des
              sous-traitants situés aux États-Unis (Brave Search et TurboPuffer). La liste complète de ses
              sous-traitants est{' '}
              <a
                href="https://trust.anthropic.com/subprocessors"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-2"
              >
                publique
              </a>
              .
            </li>
            <li>
              <Fort>Brevo (Sendinblue SAS)</Fort> (France) — envoi des e-mails.
            </li>
            <li>
              Notifications sur le téléphone, <Fort>uniquement si vous les avez activées</Fort> : elles transitent
              par le service de notification de l&apos;éditeur de votre navigateur (Google, Apple, Mozilla ou
              Microsoft selon le cas), qui les achemine jusqu&apos;à votre appareil. Leur contenu (titre et texte de
              la notification) est chiffré de bout en bout : ce service ne peut pas le lire.
            </li>
            <li>
              <Fort>Atlassian (Jira)</Fort> — suivi des signalements techniques. Le ticket ne contient ni votre e-mail, ni votre nom, ni votre adresse IP : seulement un
              identifiant technique interne. Une demande de type « Mes données personnelles » ne crée jamais de
              ticket.
            </li>
          </Liste>
          <Liste>
            <li>
              <Fort>Google Analytics</Fort> (Google Ireland Limited, Irlande) — mesure d&apos;audience,{' '}
              <Fort>uniquement si vous l&apos;avez acceptée</Fort> (voir § 10).
            </li>
          </Liste>
          <SousTitre>Responsables de traitement indépendants</SousTitre>
          <Liste>
            <li>
              <Fort>Stripe</Fort> (Stripe Payments Europe Ltd, Irlande) — traitement des paiements. Stripe traite
              aussi certaines données pour son propre compte (lutte contre la fraude, obligations réglementaires),
              selon sa propre politique de confidentialité.
            </li>
            <li>
              <Fort>Google</Fort> — uniquement si vous choisissez de vous connecter avec votre compte Google, selon
              sa propre politique de confidentialité.
            </li>
          </Liste>
          <SousTitre>Stockages en ligne que vous choisissez d&apos;utiliser</SousTitre>
          <p>
            Pour ajouter une photo ou importer une recette, vous pouvez choisir un fichier dans{' '}
            <Fort>Google Drive, Google Photos ou Dropbox</Fort>. Vous vous connectez alors
            directement chez ce service, qui reste responsable de vos données selon sa propre politique de
            confidentialité :
          </p>
          <Liste>
            <li>
              seuls les fichiers que <Fort>vous sélectionnez</Fort> sont lus — pour Google Drive, l&apos;accès
              accordé est d&apos;ailleurs limité à ces seuls fichiers ;
            </li>
            <li>
              l&apos;accès accordé n&apos;est <Fort>jamais conservé</Fort> : ni en base de données, ni dans votre
              navigateur. Il sert le temps du choix, puis disparaît ;
            </li>
            <li>
              une photo choisie est traitée exactement comme une photo de votre appareil (compressée puis hébergée
              chez Infomaniak) ; un texte ou un PDF suit l&apos;import habituel (voir § 4) ;
            </li>
            <li>
              pour Google Photos, quand votre navigateur ne peut pas récupérer la photo lui-même, la demande
              transite par nos serveurs, sans qu&apos;aucune copie n&apos;y soit gardée ;
            </li>
            <li>
              pour <Fort>Google Photos</Fort>, nous n&apos;utilisons que la sélection que vous faites vous-même
              dans le sélecteur de Google (accès en lecture seule aux photos choisies). Ces photos servent
              uniquement à les ajouter à la recette, à l&apos;étape ou à la fournée où vous les déposez. Elles ne
              sont ni utilisées à des fins publicitaires, ni vendues, ni transmises à des tiers, ni utilisées pour
              entraîner des modèles d&apos;intelligence artificielle, et aucun humain ne les consulte, sauf
              accord de votre part ou obligation légale.
            </li>
          </Liste>
          <p>
            L&apos;utilisation et le transfert vers toute autre application des informations reçues des API Google
            respectent la{' '}
            <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-2"
              >
                Politique de données utilisateur des services d&apos;API Google
              </a>
            , y compris les exigences d&apos;utilisation limitée.
          </p>
          <p lang="en">
            <em>Je pâtisse !</em>&apos;s use and transfer to any other app of information received from Google
            APIs will adhere to{' '}
            <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-2"
              >
                Google API Services User Data Policy
              </a>
            , including the Limited Use requirements.
          </p>
        </Section>

        <Section title="7. Transferts hors de l'Union européenne">
          <Liste>
            <li>
              <Fort>Suisse (Infomaniak)</Fort> : la Suisse bénéficie d&apos;une décision d&apos;adéquation de la
              Commission européenne.
            </li>
            <li>
              <Fort>États-Unis (Anthropic)</Fort> : transferts encadrés par les clauses contractuelles types de la
              Commission européenne, incorporées à l&apos;accord de traitement des données d&apos;Anthropic.
            </li>
            <li>
              <Fort>États-Unis (Stripe, Inc.)</Fort> : transferts de Stripe Payments Europe vers sa maison mère,
              encadrés par les clauses contractuelles types et le cadre de protection des données UE–États-Unis
              (Data Privacy Framework).
            </li>
            <li>
              <Fort>États-Unis (Google LLC)</Fort> : si vous acceptez la mesure d&apos;audience, les données de
              navigation collectées par Google Analytics peuvent être transférées à Google LLC. Ces transferts sont
              encadrés par le cadre de protection des données UE–États-Unis (Data Privacy Framework), auquel Google
              LLC est certifiée, et par les clauses contractuelles types de la Commission européenne.
            </li>
            <li>
              <Fort>Atlassian</Fort> : les données de suivi des signalements sont hébergées sur l&apos;infrastructure
              d&apos;AWS, sans choix de région, et peuvent être traitées hors de l&apos;Union européenne, notamment
              aux États-Unis. Atlassian encadre ces transferts par ses accords de traitement des données.
            </li>
          </Liste>
        </Section>

        <Section title="8. Durées de conservation">
          <Tableau
            entetes={['Données', 'Durée']}
            lignes={[
              ['Compte et contenus', 'Tant que le compte existe'],
              ['Date de la déclaration d’âge (§ 9)', 'Conservée avec le compte, supprimée avec lui'],
              [
                'Après suppression du compte',
                'Effacement sous 30 jours, sauvegardes comprises',
              ],
              [
                'Demande de contact',
                '12 mois après sa clôture (24 mois pour un signalement technique, le temps de suivre le correctif jusqu’à sa mise en ligne)',
              ],
              ['Empreinte de l’adresse IP liée à une demande de contact', '30 jours'],
              ['Ticket Jira (sans donnée nominative)', 'Sans limite de durée'],
              ['Journal des accès « en tant que » (§ 5)', '1 an'],
              ['Affichages et clics sur les encarts partenaires (§ 2)', '13 mois'],
              ['Historique de connexion à votre compte (§ 2)', '13 mois, et supprimé avec le compte'],
              ['Données de connexion', '1 an (LCEN, décret n° 2021-1362)'],
              ['Pièces comptables et factures', '10 ans (art. L123-22 du code de commerce)'],
            ]}
          />
          <p>
            Vous pouvez supprimer votre compte à tout moment depuis les réglages de votre compte (« Supprimer mon
            compte »), ou en faire la demande via le <LienContact /> (type « Mes données personnelles »). Un e-mail
            vous confirme la suppression ; un abonnement en cours est résilié immédiatement.
          </p>
          <SousTitre>Contenus publiés, à la suppression du compte</SousTitre>
          <p>
            Vos recettes, y compris celles que vous avez publiées, sont supprimées avec votre compte, ainsi que vos
            fournées, listes, favoris, abonnements et partages. Toutefois :
          </p>
          <Liste>
            <li>
              vos notes et avis sur les recettes, ainsi que vos idées de la boîte à idées, restent en ligne, signés
              « Membre supprimé » ;
            </li>
            <li>
              un membre qui a créé une fournée à partir de l&apos;une de vos recettes en conserve une copie du texte
              — jamais des photos, qui ne sont pas copiées ;
            </li>
            <li>
              dans les projets de dessert d&apos;autres membres qui ont repris l&apos;une de vos recettes, le crédit
              d&apos;auteur reste, signé « Membre supprimé » ;
            </li>
            <li>
              l&apos;historique de vos paiements est conservé pour nos obligations comptables, détaché de votre
              identité dans notre base ; vos factures restent chez notre prestataire de paiement (10 ans).
            </li>
          </Liste>
        </Section>

        <Section title="9. Âge minimum">
          <p>
            Le service est destiné aux personnes de <Fort>15 ans ou plus</Fort>. L&apos;abonnement payant est
            réservé aux personnes majeures.
          </p>
          <p>
            Lors de la création de votre compte, par e-mail comme avec Google, vous déclarez avoir 15 ans ou plus, ou
            disposer de l&apos;accord de votre représentant légal. Sans cette déclaration, le compte ne peut pas être
            créé. Nous conservons la date de cette déclaration (§ 2), pas votre âge.
          </p>
          <p>
            Si nous apprenons qu&apos;un compte a été créé par une personne de moins de 15 ans sans l&apos;autorisation
            du titulaire de l&apos;autorité parentale, ce compte est suspendu et ses données supprimées, sauf
            confirmation de cette autorisation sous un mois. Tout signalement peut être adressé à <LienEmail />.
          </p>
        </Section>

        <Section id="cookies" title="10. Cookies et stockage local">
          <p>
            Un cookie est un petit fichier déposé sur votre appareil lors de la visite du site, qui permet de le
            reconnaître lors de vos visites suivantes. Le stockage local du navigateur joue un rôle voisin et suit
            les mêmes règles.
          </p>

          <SousTitre>Strictement nécessaires — sans consentement</SousTitre>
          <p>Ces éléments sont indispensables au fonctionnement du site et exemptés de consentement.</p>
          <Tableau
            entetes={['Élément', 'Rôle', 'Durée']}
            lignes={[
              [
                'Cookies de session d’authentification',
                'Maintenir votre connexion à votre compte de manière sécurisée',
                'Jusqu’à la déconnexion ou l’expiration du jeton de sécurité',
              ],
              [
                'Cookies techniques d’hébergement (Infomaniak)',
                'Stabilité, répartition de charge et sécurité de l’infrastructure',
                'Durée de la session de navigation',
              ],
              [
                'Cookie témoin d’assistance (mc_imp)',
                'Signaler une session « en tant que » ouverte par l’administration sur un compte, à des fins de traçabilité (§ 5)',
                '1 heure au plus',
              ],
              [
                'Cookies de paiement (Stripe)',
                'Déposés par Stripe sur sa page de paiement : authentifier la transaction, sécuriser le paiement, prévenir la fraude',
                'Limitée à la transaction et aux obligations légales de prévention de la fraude',
              ],
              [
                'Choix de consentement (stockage local)',
                'Mémoriser votre acceptation ou votre refus de la mesure d’audience',
                '6 mois, puis la question vous est reposée',
              ],
              [
                'Stockage local du navigateur',
                'Mémoriser la fermeture de la bannière d’installation de l’application',
                '30 jours',
              ],
              [
                'Préférence du sommaire des recettes (stockage local)',
                'Mémoriser que vous avez épinglé le sommaire',
                'Jusqu’à ce que vous effaciez les données du navigateur',
              ],
              [
                'Compteur de visite (stockage de session)',
                'Compter les pages vues de votre visite en cours pour l’historique de connexion (§ 2)',
                'Jusqu’à la fermeture de l’onglet',
              ],
              [
                'Cache de l’application installée',
                'Afficher une page hors connexion',
                'Jusqu’à la mise à jour suivante du site',
              ],
            ]}
          />

          <SousTitre>Mesure d&apos;audience — avec votre consentement</SousTitre>
          <Tableau
            entetes={['Élément', 'Rôle', 'Durée']}
            lignes={[
              [
                'Google Analytics 4 (cookies _ga et _ga_NCXHK395QN)',
                'Statistiques de fréquentation et d’utilisation, pour améliorer le site',
                'Cookies : 13 mois au plus. Données dans Google Analytics : 14 mois au plus',
              ],
            ]}
          />
          <p>
            Ces cookies ne sont déposés, et aucun script de Google n&apos;est chargé,{' '}
            <Fort>qu&apos;après avoir cliqué sur « Accepter »</Fort> dans le bandeau affiché lors de votre première
            visite. Les signaux publicitaires de Google sont désactivés.
          </p>

          <SousTitre>Cookies publicitaires</SousTitre>
          <p>Je pâtisse ! n&apos;utilise aucun cookie publicitaire.</p>

          <SousTitre>Modifier votre choix</SousTitre>
          <p>
            Vous pouvez accepter ou refuser la mesure d&apos;audience à tout moment, avec le bouton « Gérer mes
            cookies » en bas de chaque page. Retirer votre accord supprime les cookies de Google Analytics.
          </p>
          <p>
            <GererCookiesButton className="rounded-full border border-primary px-4 py-2 font-label-md text-sm font-semibold text-primary" />
          </p>
          <p>
            Vous pouvez aussi configurer votre navigateur pour refuser les cookies. Certaines fonctionnalités
            (connexion, paiement) ont toutefois besoin des cookies strictement nécessaires pour fonctionner. Pour
            exercer vos droits sur vos données, voir le § 12.
          </p>
        </Section>

        <Section title="11. Sécurité">
          <Liste>
            <li>Échanges chiffrés (HTTPS imposé, HSTS).</li>
            <li>Mots de passe stockés uniquement sous forme hachée.</li>
            <li>
              Contrôle d&apos;accès au niveau de la base de données (Row Level Security) : chaque requête ne peut lire
              ou modifier que ce que votre session autorise.
            </li>
            <li>Hébergement en Suisse (Genève).</li>
            <li>Accès administrateur restreint et journalisé (§ 5).</li>
            <li>
              Photos jointes aux demandes de contact stockées dans un espace privé, distinct des photos publiques.
            </li>
          </Liste>
          <p>
            Les photos que vous publiez sur vos recettes et votre profil sont accessibles à toute personne disposant
            de leur adresse. Il en va de même des photos de réalisation de vos fournées : tant que vous ne les montrez
            pas sur votre profil, le site ne les montre qu&apos;à vous et n&apos;en publie aucune liste, mais leur
            adresse, longue et impossible à deviner, n&apos;est pas un secret — ne la communiquez pas si vous voulez que
            la photo reste privée. Retirer une photo de votre profil la cache du site, sans rendre secrète une adresse
            déjà communiquée.
          </p>
        </Section>

        <Section title="12. Vos droits">
          <p>
            Conformément au RGPD et à la loi Informatique et Libertés, vous disposez d&apos;un droit d&apos;accès, de
            rectification, d&apos;effacement, de portabilité, de limitation et d&apos;opposition (pour les
            traitements fondés sur l&apos;intérêt légitime), ainsi que du droit de définir des{' '}
            <Fort>directives sur le sort de vos données après votre décès</Fort>.
          </p>
          <p>
            Pour les exercer : <LienContact /> (type « Mes données personnelles ») ou <LienEmail />. Nous répondons{' '}
            <Fort>sous un mois</Fort>. En cas de doute raisonnable sur votre identité, nous pourrons vous demander de
            la justifier.
          </p>
          <p>
            Vous pouvez aussi télécharger vous-même une copie de vos données, au format JSON, depuis vos réglages
            (« Télécharger mes données », une fois par jour).
          </p>
          <p>
            Vous pouvez aussi introduire une réclamation auprès de la CNIL :{' '}
            <a
              href="https://www.cnil.fr/fr/plaintes"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2"
            >
              cnil.fr/fr/plaintes
            </a>
            .
          </p>
        </Section>

        <Section title="13. Modification de la politique">
          <p>
            Cette politique peut évoluer ; la date de dernière mise à jour figure en haut de ce document.
          </p>
        </Section>

        <p className="mt-12 text-[12px] text-on-surface-variant italic">
          Cette page décrit nos pratiques réelles au meilleur de notre connaissance. La date de mise à jour
          ci-dessus fait foi.
        </p>
      </main>
      <Footer />
      <MobileNav />
    </>
  );
}
