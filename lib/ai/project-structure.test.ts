import { describe, expect, it } from 'vitest';

import { buildStructureContenu, FORMAT_CONNU_MAX } from './project-structure';

describe('buildStructureContenu — format déjà fixé', () => {
  it('ne mentionne aucun format fixé par défaut', () => {
    expect(buildStructureContenu('Une tarte aux fruits rouges')).not.toContain('DÉJÀ FIXÉ');
  });

  it('impose le format saisi à l\'IA, sans le remettre en cause', () => {
    const p = buildStructureContenu('Une tarte aux fruits rouges', 'Cercle ou moule rond — Ø 22 cm — 8 parts');
    expect(p).toContain('DÉJÀ FIXÉ');
    expect(p).toContain('Ø 22 cm');
  });

  it('borne la longueur du format transmis', () => {
    const p = buildStructureContenu('Une tarte', 'x'.repeat(FORMAT_CONNU_MAX + 50));
    expect(p).not.toContain('x'.repeat(FORMAT_CONNU_MAX + 1));
  });
});
