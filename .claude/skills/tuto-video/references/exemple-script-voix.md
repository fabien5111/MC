# Script — Import d'une recette, partie 3 sur 7 : Relire l'essentiel

> Série « Import d'une recette ». Voix : Victoria, vitesse 1,15. Règles : `regles-voix-elevenlabs.md` (même dossier).
> Écran relevé sur dev le 01/12/2026 (import n° 244, issu des photos du cahier ; compte Julie, formule Pro, 97 crédits restants).
> Écran de relecture : alerte « Points à vérifier » ; « Informations générales » (titre, photo principale, catégories et tags,
> description rapide, taille / nombre de portions, difficulté, source, URL d'origine, URL de la vidéo) ; rail de gauche
> (« Créer la recette dans mon carnet », « Enregistrer les corrections », « Compléter avec l'IA (N champs vides · N crédits IA) »,
> « Quitter », « Abandonner l'import »).

## Page de garde

Import d'une recette · Partie 3 sur 7 · **Relire l'essentiel** · Dans cette partie : comprendre l'écran · le titre, la source et
les catégories · la description · la photo de la recette.

## Texte de voix (15 phrases, une par ligne, 2 s de silence entre elles)

```
Dans cette partie, nous allons relire ce que l'I A a compris : le titre, les catégories, la description et la photo de la recette. Rien n'entre dans votre carnet tant que vous ne l'avez pas décidé.
<break time="2.0s" />
Premier point : comprendre l'écran de relecture.
<break time="2.0s" />
En haut, l'encadré « Points à vérifier » liste ce que l'I A n'a pas su trancher : une unité inconnue, un chiffre douteux. Commencez par lui.
<break time="2.0s" />
Plus bas, pour chaque ingrédient, le contenu d'origine est rappelé à gauche, et le champ à corriger se trouve à droite.
<break time="2.0s" />
Vous pouvez vous arrêter à tout moment : « Enregistrer les corrections », dans le rail, garde votre travail, et l'import reste disponible 30 jours.
<break time="2.0s" />
Deuxième point : le titre, la source et les catégories.
<break time="2.0s" />
Le titre est repris du document : modifiez-le si besoin. Ici, la source indique « d'après mamie Jeanne » : l'I A l'a trouvée dans le cahier. Vous pouvez la corriger, ou ajouter l'adresse de la recette d'origine et un lien vidéo.
<break time="2.0s" />
Les catégories se choisissent avec « Ajouter un tag » : elles servent à retrouver la recette dans votre carnet.
<break time="2.0s" />
Troisième point : la description.
<break time="2.0s" />
La description rapide s'affiche sur la carte de la recette. Relisez celle de l'I A : elle doit rester fidèle à votre recette.
<break time="2.0s" />
Elle est trop courte, ou vous préférez qu'on la réécrive ? Le bouton « Proposer avec l'I A » en rédige une pour 1 crédit : vous relisez, puis vous ajoutez, vous remplacez ou vous annulez.
<break time="2.0s" />
Quatrième point : la photo de la recette.
<break time="2.0s" />
Les photos de pages que vous avez importées ne deviennent pas la photo de la recette. Ajoutez la vôtre : déposez-la, collez-la avec l'icône du presse-papiers, ou choisissez-la dans votre stockage en ligne avec l'icône nuage.
<break time="2.0s" />
Si vous importez un PDF qui contenait des images, elles sont proposées dans un bloc « Photos extraites du PDF » : glissez-les vers la photo de la recette, ou vers une étape.
<break time="2.0s" />
Voilà : l'essentiel de la fiche est relu, et vous gardez la main sur chaque champ.
```

Estimation : environ 345 mots, soit 1 min 50 de voix ; avec les écrans de chapitre et l'attente de l'IA coupée, 2 min 20.

## Plans (compte Julie, relecture de l'import n° 244)

| Phrase | Écran | Gestes |
|---|---|---|
| 1 | Page de garde | — |
| 2 | Écran « 1 — Comprendre l'écran » | — |
| 3 | Haut de la relecture | Curseur sur l'encadré « Points à vérifier », puis sur ses 2 lignes |
| 4 | Un ingrédient de la pâte sucrée (défilement) | Curseur sur « Contenu importé » (gauche), puis sur le champ (droite) |
| 5 | Rail de gauche | Curseur sur l'icône « Enregistrer les corrections » (infobulle) |
| 6 | Écran « 2 — Titre, source et catégories » | — |
| 7 | « Informations générales » | Curseur : titre, puis source (« d'après mamie Jeanne »), URL d'origine, URL vidéo |
| 8 | Idem | Clic sur « + Ajouter un tag » : liste ouverte, fermeture |
| 9 | Écran « 3 — La description » | — |
| 10 | Description rapide | Curseur le long du texte |
| 11 | Idem | Clic sur « Proposer avec l'IA · 1 crédit IA » (attente coupée), panneau Ajouter / Remplacer / Annuler, clic sur Annuler |
| 12 | Écran « 4 — La photo de la recette » | — |
| 13 | Photo principale (emplacement vide) | Curseur sur l'emplacement, sur l'icône presse-papiers, sur l'icône nuage (clic : fenêtre des stockages, fermeture) |
| 14 | Idem | Plan fixe sur l'emplacement (le bloc « Photos extraites du PDF » n'est pas filmé : aucun PDF de démo ne contient d'images) |
| 15 | Haut de la relecture | Plan fixe |

## À vérifier avant tournage

- **Phrase 4** : le rappel « contenu importé » à gauche existe pour les ingrédients ; il n'y en a pas pour le titre ni la description.
- **Phrase 8** : « Ajouter un tag » est une liste de catégories existantes ; seul un administrateur peut en créer (comme dans `/creer`).
  Vérifier à l'écran ce qu'ouvre le clic (liste, recherche) avant d'écrire la voix définitive.
- **Phrase 11** : coût du bouton relevé à l'écran : « Proposer avec l'IA · 1 crédit IA ». Un clic = 1 crédit débité ; la proposition n'est jamais enregistrée.
- **Phrase 13** : « les photos de pages ne deviennent pas la photo de la recette » constaté sur les imports 239 et 244 (emplacement vide).
- **Phrase 14** : décrit le bloc « Photos extraites du PDF » (`components/relecture/PhotoBank.tsx`), non filmé. Si un PDF de démo avec images est
  fourni plus tard, remplacer le plan fixe par un glisser (le glisser-déposer se capte mal : plutôt un plan sur le bloc).
- **Photo de la recette** : aucune photo de tarte au citron n'est disponible : le plan montre l'emplacement et ses icônes sans en déposer une.
- **Nettoyage** : 1 crédit de la proposition IA ; la relecture n'écrit rien tant que « Enregistrer » n'est pas cliqué.
