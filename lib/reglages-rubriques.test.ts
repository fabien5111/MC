import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  adresseDepuisAncienneAncre,
  chercherReglages,
  lienReglage,
  REGLAGES_INDEX,
  RUBRIQUES,
} from './reglages-rubriques';

describe('chercherReglages', () => {
  it('ignore la casse et les accents', () => {
    expect(chercherReglages('MOT DE PASSE').map((r) => r.rubrique)).toContain('securite');
    expect(chercherReglages('telephone').map((r) => r.rubrique)).toContain('notifications');
  });
  it('trouve par mot-clé absent du libellé', () => {
    expect(chercherReglages('rgpd')[0]?.libelle).toBe('Télécharger mes données');
  });
  it('trouve par nom de rubrique', () => {
    expect(chercherReglages('sécurité').length).toBeGreaterThan(0);
  });
  it('ne cherche pas sous deux caractères', () => {
    expect(chercherReglages('m')).toEqual([]);
    expect(chercherReglages('  ')).toEqual([]);
  });
});

describe('index des réglages', () => {
  it('rend la route de la rubrique, avec l\'ancre quand il y en a une', () => {
    const notif = REGLAGES_INDEX.find((r) => r.ancre === 'notifications')!;
    expect(lienReglage(notif)).toBe('/reglages/notifications#notifications');
    const pseudo = REGLAGES_INDEX.find((r) => r.libelle === 'Pseudo')!;
    expect(lienReglage(pseudo)).toBe('/reglages/profil');
  });
  it('vise des rubriques qui existent, chacune au moins une fois', () => {
    const ids = new Set(RUBRIQUES.map((r) => r.id));
    for (const r of REGLAGES_INDEX) expect(ids.has(r.rubrique)).toBe(true);
    for (const rub of RUBRIQUES) expect(REGLAGES_INDEX.some((r) => r.rubrique === rub.id)).toBe(true);
  });
  it('ne vise que des ancres posées sur un bloc (SettingsCard id)', () => {
    const dossier = join(process.cwd(), 'components/profile');
    const source = readdirSync(dossier)
      .filter((f) => f.endsWith('.tsx'))
      .map((f) => readFileSync(join(dossier, f), 'utf8'))
      .join('\n');
    for (const r of REGLAGES_INDEX) {
      if (r.ancre) expect(source, `ancre « ${r.ancre} » introuvable`).toContain(`id="${r.ancre}"`);
    }
  });
});

describe('adresseDepuisAncienneAncre', () => {
  it('renvoie l\'ancien lien des e-mails vers la rubrique Notifications', () => {
    expect(adresseDepuisAncienneAncre('#notifications')).toBe('/reglages/notifications#notifications');
  });
  it('renvoie l\'ancre « crédits IA » et « supprimer le compte »', () => {
    expect(adresseDepuisAncienneAncre('#credits-ia')).toBe('/reglages/forfait#credits-ia');
    expect(adresseDepuisAncienneAncre('#supprimer-compte')).toBe('/reglages/donnees#supprimer-compte');
  });
  it('ignore une ancre inconnue ou vide', () => {
    expect(adresseDepuisAncienneAncre('#nimporte-quoi')).toBeNull();
    expect(adresseDepuisAncienneAncre('')).toBeNull();
  });
});
