// Rubriques des réglages du compte et index de recherche (menu latéral de
// `/reglages`). Logique pure, sans import serveur : lue par le menu (client),
// les pages et les tests.
//
// Une rubrique = une route (`/reglages/<route>`). Un réglage de l'index vise une
// rubrique et, quand son bloc porte une ancre (`SettingsCard id`), ce bloc.
// **Tout bloc ajouté à une rubrique doit entrer dans `REGLAGES_INDEX`** : un
// test (`reglages-rubriques.test.ts`) vérifie que chaque ancre existe.
import { matchesSearch } from '@/lib/text-search';

export type RubriqueId = 'profil' | 'securite' | 'forfait' | 'notifications' | 'partages' | 'demandes' | 'donnees';

export type Rubrique = {
  id: RubriqueId;
  route: string;
  /** Nom de l'icône Material Symbols (champ `icon` : lu par scripts/material-symbols.mjs). */
  icon: string;
  libelle: string;
  description: string;
  groupe: 'Moi' | 'Préférences' | 'Aide';
};

export const RUBRIQUES: Rubrique[] = [
  { id: 'profil', route: '/reglages/profil', icon: 'person', libelle: 'Profil', description: 'Photo, pseudo, bio, liens', groupe: 'Moi' },
  { id: 'securite', route: '/reglages/securite', icon: 'lock', libelle: 'Connexion et sécurité', description: 'E-mail, mot de passe', groupe: 'Moi' },
  { id: 'forfait', route: '/reglages/forfait', icon: 'workspace_premium', libelle: 'Forfait et crédits IA', description: 'Formule, usage, historique', groupe: 'Moi' },
  { id: 'notifications', route: '/reglages/notifications', icon: 'notifications', libelle: 'Notifications', description: 'Cloche, e-mail, téléphone', groupe: 'Préférences' },
  { id: 'partages', route: '/reglages/partages', icon: 'group', libelle: 'Partages et abonnements', description: 'Pâtissiers suivis, carnet, recettes', groupe: 'Préférences' },
  { id: 'demandes', route: '/reglages/demandes', icon: 'support_agent', libelle: 'Mes demandes', description: 'Contact et suivi', groupe: 'Aide' },
  { id: 'donnees', route: '/reglages/donnees', icon: 'shield_person', libelle: 'Mes données', description: 'Export et suppression', groupe: 'Aide' },
];

export type ReglageIndex = {
  libelle: string;
  rubrique: RubriqueId;
  /** Ancre d'un bloc (`SettingsCard id`) ; absente = la rubrique entière. */
  ancre?: string;
  /** Mots que le membre peut taper sans qu'ils figurent dans le libellé. */
  mots?: string[];
};

export const REGLAGES_INDEX: ReglageIndex[] = [
  { libelle: 'Photo de profil', rubrique: 'profil', mots: ['avatar', 'image', 'bannière'] },
  { libelle: 'Pseudo', rubrique: 'profil', mots: ['nom', 'adresse du profil'] },
  { libelle: 'Biographie', rubrique: 'profil', mots: ['bio', 'présentation', 'devise'] },
  { libelle: 'Ville et âge', rubrique: 'profil', mots: ['date de naissance', 'localité'] },
  { libelle: 'Liens et réseaux', rubrique: 'profil', mots: ['instagram', 'site', 'facebook'] },
  { libelle: 'Adresse e-mail', rubrique: 'securite', ancre: 'adresse-email', mots: ['mail', 'courriel', 'changer'] },
  { libelle: 'Mot de passe', rubrique: 'securite', ancre: 'mot-de-passe', mots: ['connexion', 'sécurité', 'password'] },
  { libelle: 'Mon forfait', rubrique: 'forfait', mots: ['formule', 'abonnement', 'plus', 'pro', 'essai', 'résilier', 'facturation', 'stripe'] },
  { libelle: 'Historique des crédits IA', rubrique: 'forfait', ancre: 'credits-ia', mots: ['intelligence artificielle', 'import', 'ajustement', 'solde'] },
  { libelle: 'Notifications', rubrique: 'notifications', ancre: 'notifications', mots: ['alertes', 'cloche', 'e-mails', 'téléphone', 'push', 'récapitulatif'] },
  { libelle: 'Mes abonnements', rubrique: 'partages', ancre: 'abonnements', mots: ['pâtissiers suivis', 'suivre', 'abonné'] },
  { libelle: 'Partages de mon carnet', rubrique: 'partages', ancre: 'partages-carnet', mots: ['partager', 'accès', 'brouillons'] },
  { libelle: 'Partages de mes recettes', rubrique: 'partages', ancre: 'partages-recettes', mots: ['partager', 'accès'] },
  { libelle: 'Mes demandes de contact', rubrique: 'demandes', ancre: 'mes-demandes', mots: ['support', 'ticket', 'signalement', 'bug', 'aide'] },
  { libelle: 'Télécharger mes données', rubrique: 'donnees', ancre: 'mes-donnees', mots: ['export', 'rgpd', 'archive'] },
  { libelle: 'Supprimer mon compte', rubrique: 'donnees', ancre: 'supprimer-compte', mots: ['effacer', 'désinscrire', 'anonymiser'] },
];

/** Terme minimum, comme la recherche de recettes (`MIN_QUERY_LENGTH`). */
export const RECHERCHE_REGLAGES_MIN = 2;

export function rubriqueParId(id: RubriqueId): Rubrique {
  return RUBRIQUES.find((r) => r.id === id) as Rubrique;
}

/** Adresse d'un réglage : la rubrique, plus l'ancre de son bloc s'il en a une. */
export function lienReglage(r: ReglageIndex): string {
  return rubriqueParId(r.rubrique).route + (r.ancre ? `#${r.ancre}` : '');
}

/** Réglages dont le libellé, la rubrique ou un mot-clé contient le terme (casse et accents ignorés). */
export function chercherReglages(terme: string): ReglageIndex[] {
  if (terme.trim().length < RECHERCHE_REGLAGES_MIN) return [];
  return REGLAGES_INDEX.filter((r) => matchesSearch([r.libelle, rubriqueParId(r.rubrique).libelle, ...(r.mots ?? [])], terme));
}

/**
 * Anciennes ancres de `/reglages` (un fragment n'atteint jamais le serveur :
 * la redirection se fait dans le navigateur). Rend la nouvelle adresse, ou
 * `null` si l'ancre n'a pas de rubrique connue.
 */
export function adresseDepuisAncienneAncre(hash: string): string | null {
  const ancre = hash.replace(/^#/, '');
  if (!ancre) return null;
  const trouve = REGLAGES_INDEX.find((r) => r.ancre === ancre);
  return trouve ? lienReglage(trouve) : null;
}
