import { describe, expect, it } from 'vitest';
import { etatReouverture, messageReouverture, messageDuplicationProjet } from '@/lib/projects';

describe('etatReouverture', () => {
  it('rouvre un projet validé en brouillon, privé ou refusé', () => {
    expect(etatReouverture({ kind: 'project', project_stage: 'ready', status: 'draft' })).toBe('possible');
    expect(etatReouverture({ kind: 'project', project_stage: 'ready', status: 'rejected' })).toBe('possible');
  });
  it('propose la duplication pour une recette publiée ou en modération', () => {
    expect(etatReouverture({ kind: 'project', project_stage: 'ready', status: 'published' })).toBe('publiee');
    expect(etatReouverture({ kind: 'project', project_stage: 'ready', status: 'pending' })).toBe('moderation');
  });
  it('refuse un projet dissous, en cours ou une recette ordinaire', () => {
    expect(etatReouverture({ kind: 'project', project_stage: 'dissolved', status: 'draft' })).toBe('dissous');
    expect(etatReouverture({ kind: 'project', project_stage: 'wizard', status: 'draft' })).toBe('aucun');
    expect(etatReouverture({ kind: 'recipe', project_stage: null, status: 'draft' })).toBe('aucun');
  });
});

describe('messageReouverture', () => {
  it('annonce les fournées restaurées quand on les connaît', () => {
    expect(messageReouverture(2)).toMatch(/Les 2 fournées/);
    expect(messageReouverture(1)).toMatch(/La fournée envoyée/);
  });
  it('se tait sur les fournées quand le nombre est inconnu ou nul', () => {
    expect(messageReouverture(null)).not.toMatch(/fournées? envoyée/);
    expect(messageReouverture(0)).not.toMatch(/fournées? envoyée/);
    expect(messageReouverture(null)).toMatch(/assemblage/);
  });
  it('explique la duplication', () => {
    expect(messageDuplicationProjet('publiee')).toMatch(/publiée/);
    expect(messageDuplicationProjet('moderation')).toMatch(/modérateur/);
  });
});
