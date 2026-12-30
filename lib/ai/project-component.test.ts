import { describe, expect, it } from 'vitest';
import { buildComponentContenu, draftToText, normaliseComponentRecipe } from './project-component';

describe('proposition d’une préparation', () => {
  it('interdit dans les textes les chiffres qui dépendent de la quantité', () => {
    const invite = buildComponentContenu('Génoise', null, { titre: null, format: null, parts: null });
    expect(invite).toContain('AUCUN chiffre qui dépend de la');
    expect(invite).toContain('"commentaire"');
  });

  it('garde deux lignes du même ingrédient, distinguées par leur commentaire', () => {
    const { steps } = normaliseComponentRecipe({
      titre: 'Pâte',
      etapes: [
        {
          titre: 'Pâte',
          sous_etapes: ["Mélanger la farine et l'eau de l'autolyse"],
          ingredients: [
            { nom: 'Eau', quantite: '320', unite: 'g', commentaire: "pour l'autolyse" },
            { nom: 'Eau', quantite: '30', unite: 'g', commentaire: 'pour dissoudre le sel' },
            { nom: 'Sel fin', quantite: '17', unite: 'g', commentaire: '' },
          ],
        },
      ],
    });
    expect(steps[0].ingredients.map((i) => [i.name, i.comment])).toEqual([
      ['Eau', "pour l'autolyse"],
      ['Eau', 'pour dissoudre le sel'],
      ['Sel fin', null],
    ]);
    expect(draftToText(steps)).toContain("320 g Eau (pour l'autolyse)");
  });
});
