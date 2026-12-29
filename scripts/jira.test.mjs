// Les deux fonctions pures de `scripts/jira.mjs` — le reste du script est du
// réseau et de l'affichage. `texteVersAdf` y est une réécriture en JS de
// celle de `lib/jira.ts` (le script ne peut pas importer du TypeScript) :
// c'est justement ce qui justifie de la tester ici aussi, sinon les deux
// versions divergeraient sans que rien ne le signale.
import { describe, expect, it } from 'vitest';
import { adfVersTexte, remplacerDansAdf, resoudreTransition, texteVersAdf, verifierConfigADeployer } from './jira.mjs';

describe('adfVersTexte', () => {
  it('aplatit paragraphes, sauts de ligne et listes', () => {
    const doc = {
      type: 'doc',
      version: 1,
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Première ligne' }, { type: 'hardBreak' }, { type: 'text', text: 'suite' }] },
        {
          type: 'bulletList',
          content: [
            { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'un' }] }] },
            { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'deux' }] }] },
          ],
        },
      ],
    };
    expect(adfVersTexte(doc).trim()).toBe('Première ligne\nsuite\n\n- un\n- deux');
  });

  it('rend une description absente comme une chaîne vide', () => {
    expect(adfVersTexte(null)).toBe('');
    expect(adfVersTexte(undefined)).toBe('');
  });

  it('traverse un nœud inconnu au lieu de perdre son contenu', () => {
    const doc = { type: 'expand', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'caché' }] }] };
    expect(adfVersTexte(doc).trim()).toBe('caché');
  });

  it('signale une pièce jointe plutôt que de la taire', () => {
    expect(adfVersTexte({ type: 'media', attrs: { id: 'x' } })).toBe('[pièce jointe]');
  });
});

describe('texteVersAdf', () => {
  it('sépare les paragraphes sur les lignes vides et pose un hardBreak sinon', () => {
    expect(texteVersAdf('a\nb\n\nc')).toEqual({
      type: 'doc',
      version: 1,
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'a' }, { type: 'hardBreak' }, { type: 'text', text: 'b' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'c' }] },
      ],
    });
  });

  it('ne produit jamais un content vide, que Jira refuserait', () => {
    expect(texteVersAdf('').content).toHaveLength(1);
    expect(texteVersAdf('\n\n').content[0].content[0].text).toBe('—');
  });
});

describe('resoudreTransition', () => {
  const DEPLOYE_ID = '10002';
  const DEPLOYE_NOM = 'Déployé';
  const transitions = [
    { id: '11', name: 'Rouvrir', to: { id: '10000', name: 'À faire' } },
    { id: '21', name: 'Commencer', to: { id: '10001', name: 'En cours' } },
    { id: '31', name: 'Déployer', to: { id: DEPLOYE_ID, name: DEPLOYE_NOM } },
  ];

  it('retient la transition qui mène au statut visé', () => {
    const decision = resoudreTransition(transitions, null, 'En cours', DEPLOYE_ID, DEPLOYE_NOM);
    expect(decision.action).toBe('transitionner');
    expect(decision.transition.id).toBe('21');
  });

  it('rend « introuvable » plutôt qu’une transition au hasard', () => {
    expect(resoudreTransition([transitions[0]], null, 'En cours', DEPLOYE_ID, DEPLOYE_NOM).action).toBe('introuvable');
    expect(resoudreTransition(undefined, null, 'En cours', DEPLOYE_ID, DEPLOYE_NOM).action).toBe('introuvable');
  });

  // Le garde-fou : même si la cible demandée correspond, par erreur de
  // configuration, au statut « Déployé », la transition n'est jamais rendue
  // utilisable — c'est ce qui empêche ces verbes de déclencher l'e-mail
  // irréversible au demandeur (docs/contact-jira.md §2).
  it('refuse toute transition qui mènerait au statut Déployé, même si elle correspond à la cible demandée', () => {
    const decision = resoudreTransition(transitions, DEPLOYE_ID, DEPLOYE_NOM, DEPLOYE_ID, DEPLOYE_NOM);
    expect(decision.action).toBe('refuse_deploiement');
    expect(decision.transition.id).toBe('31');
  });

  it('reconnaît le statut par id en priorité, ce qui survit à un renommage', () => {
    const decision = resoudreTransition(transitions, '10001', 'Peu importe', DEPLOYE_ID, DEPLOYE_NOM);
    expect(decision.action).toBe('transitionner');
    expect(decision.transition.id).toBe('21');
  });
});

// Rejoue précisément l'incident du 15/09 : dans une session sans
// JIRA_STATUS_TO_DEPLOY ni JIRA_STATUS_DEPLOYED, `lireConfigStatuts` replie
// sur des noms génériques (« Terminé » / « Déployé ») qui ne sont pas ceux
// de ce projet — et le garde-fou de `resoudreTransition` ne détecte rien
// puisqu'il compare à ce même repli fautif. `a-deployer` doit donc refuser
// de deviner, plutôt que de répéter la transition non voulue de JEP-131.
describe('verifierConfigADeployer', () => {
  it('signale les deux variables manquantes — le scénario exact de l’incident', () => {
    expect(verifierConfigADeployer({})).toEqual(['JIRA_STATUS_TO_DEPLOY', 'JIRA_STATUS_DEPLOYED']);
  });

  it('ne signale rien quand les deux noms sont renseignés', () => {
    expect(verifierConfigADeployer({ JIRA_STATUS_TO_DEPLOY: 'A déployer', JIRA_STATUS_DEPLOYED: 'Terminé' })).toEqual([]);
  });

  it('accepte un id à la place du nom, même priorité que memeStatut', () => {
    expect(verifierConfigADeployer({ JIRA_STATUS_TO_DEPLOY_ID: '10010', JIRA_STATUS_DEPLOYED_ID: '10011' })).toEqual([]);
  });

  it('signale seulement la variable réellement absente', () => {
    expect(verifierConfigADeployer({ JIRA_STATUS_TO_DEPLOY: 'A déployer' })).toEqual(['JIRA_STATUS_DEPLOYED']);
  });
});


describe('remplacerDansAdf', () => {
  const texte = (text, marks) => ({ type: 'text', text, ...(marks ? { marks } : {}) });

  it('remplace dans les textes seuls, casse et mise en forme gardées', () => {
    const doc = {
      type: 'doc',
      version: 1,
      content: [
        { type: 'heading', attrs: { level: 2 }, content: [texte('Feuilletine pralinée', [{ type: 'strong' }])] },
        { type: 'mediaSingle', content: [{ type: 'media', attrs: { id: 'feuilletine' } }] },
        { type: 'paragraph', content: [texte('50 g de feuilletine, FEUILLETINE')] },
      ],
    };
    const original = structuredClone(doc);
    const { document, nombre } = remplacerDansAdf(doc, 'feuilletine', 'feuillantine');
    const attendu = structuredClone(doc);
    attendu.content[0].content[0].text = 'Feuillantine pralinée';
    attendu.content[2].content[0].text = '50 g de feuillantine, FEUILLANTINE';
    expect(nombre).toBe(3);
    expect(document).toEqual(attendu);
    expect(doc).toEqual(original);
  });

  it('ne trouve rien sans erreur, description absente comprise', () => {
    expect(remplacerDansAdf(null, 'a', 'b')).toEqual({ document: null, nombre: 0 });
    // Le mot cherché n'est pas une expression régulière.
    expect(remplacerDansAdf(texte('abc'), 'a.c', 'x').nombre).toBe(0);
  });
});
