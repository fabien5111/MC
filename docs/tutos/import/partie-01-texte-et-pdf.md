# Script — Import d'une recette, partie 1 sur 8 : Importer un texte ou un PDF

> Série « Import d'une recette ». Formules Plus et Pro (import IA). Voix : Victoria, vitesse 1,15.
> Règles : `../regles-voix-elevenlabs.md`. Écran relevé sur dev le 01/12/2026 (compte Julie, formule Pro).
> Sources de démo : `tutos-video/import-commun/sources/tarte-texte.txt` (texte à coller) et
> `tarte-citron-meringuee.pdf` (2 pages, texte réel), tous deux tirés de la « Tarte au citron meringuée » de Julie.

## Page de garde

Import d'une recette · Partie 1 sur 8 · **Importer un texte ou un PDF** · Dans cette partie : ouvrir l'import ·
coller un texte · importer un PDF · retrouver ses imports.

## Texte de voix (19 phrases, une par ligne, 2 s de silence entre elles)

```
Dans cette partie, nous allons importer une recette déjà écrite, à partir d'un texte collé ou d'un fichier PDF. L'I A la lit, et la transforme en un brouillon prêt à être relu.
<break time="2.0s" />
Premier point : ouvrir l'import.
<break time="2.0s" />
Dans votre carnet, cliquez sur « Créer », puis sur « Importer une recette ». L'import est réservé aux formules Plus et Pro.
<break time="2.0s" />
3 onglets s'affichent : texte collé, PDF et photo. Ils mènent tous au même résultat : un brouillon privé, que vous relirez avant de créer la recette.
<break time="2.0s" />
Deuxième point : coller un texte.
<break time="2.0s" />
Copiez la recette entière, depuis un e-mail, un document ou une page web : le titre, les ingrédients et toutes les étapes. Puis collez-la dans le champ.
<break time="2.0s" />
Plus le texte est complet, meilleur est le résultat : l'I A n'invente pas une étape qui manque.
<break time="2.0s" />
Le bouton « Importer » annonce son coût : 3 crédits I A pour une recette ordinaire, davantage pour un texte très long. Votre solde du mois est affiché juste à côté.
<break time="2.0s" />
Votre recette est rangée dans Google Docs ? Le bouton « Depuis… » l'ouvre directement, sans copier-coller.
<break time="2.0s" />
Cliquez sur « Importer » : la lecture prend quelques secondes.
<break time="2.0s" />
Troisième point : importer un PDF.
<break time="2.0s" />
Dans l'onglet PDF, déposez le fichier, ou choisissez-le sur votre appareil ou dans votre stockage en ligne.
<break time="2.0s" />
Le fichier est lu dans votre navigateur : seul son texte est envoyé à l'I A. Les photos qu'il contient sont récupérées, pour illustrer vos étapes.
<break time="2.0s" />
Un PDF scanné ne contient que des images, sans texte : le site vous le signale. Photographiez alors les pages, et passez par l'onglet Photo.
<break time="2.0s" />
Quatrième point : retrouver ses imports.
<break time="2.0s" />
Une fois l'import terminé, un résumé s'affiche : le titre, le nombre d'étapes et d'ingrédients, et les points à vérifier en priorité.
<break time="2.0s" />
Cliquez sur « Relire et créer la recette » : vous corrigez ce qui doit l'être, puis la recette rejoint votre carnet, en brouillon privé.
<break time="2.0s" />
Vos imports restent listés sous « Mes imports », 30 jours après leur dernière modification. La recette créée, elle, reste dans votre carnet.
<break time="2.0s" />
Voilà : un texte ou un PDF suffit pour démarrer. L'I A fait le gros de la saisie, et vous gardez la main à la relecture.
```

Estimation : 358 mots, soit environ 2 min 05 de voix à 170 mots/min ; avec les écrans de chapitre et l'attente de l'IA coupée au montage, 2 min 20 à 2 min 30. Si c'est trop long, la phrase 7 peut partir.

## Plans (compte Julie, formule Pro, départ sur le carnet)

| Phrase | Écran | Gestes |
|---|---|---|
| 1 | Page de garde | — |
| 2 | Écran « 1 — Ouvrir l'import » | — |
| 3 | Carnet | Curseur sur « Créer », menu ouvert, clic sur « Importer une recette » |
| 4 | `/importer`, onglet « Texte collé » | Curseur sur les 3 onglets, l'un après l'autre |
| 5 | Écran « 2 — Coller un texte » | — |
| 6 | Onglet « Texte collé » | Le texte de la tarte apparaît dans le champ (collage), défilement léger |
| 7 | Idem | Curseur le long du texte (ingrédients, étapes) |
| 8 | Idem | Curseur sur « Importer · 3 crédits IA », puis sur le solde |
| 9 | Idem | Curseur sur « Depuis… », clic : fenêtre des sources (Google Docs), fermeture |
| 10 | Idem | Clic sur « Importer », voile de chargement (attente coupée au montage) |
| 11 | Écran « 3 — Importer un PDF » | — |
| 12 | Onglet PDF | Clic sur l'onglet, curseur sur la zone de dépôt, fichier déposé (`setInputFiles`) |
| 13 | Idem | Curseur sur le texte « La recette est lue dans votre navigateur… » |
| 14 | Idem | Plan fixe sur la zone, curseur vers l'onglet « Photo » (sans cliquer) |
| 15 | Écran « 4 — Retrouver ses imports » | — |
| 16 | Résumé de l'import (texte collé, phrase 10) | Curseur : titre, « N étapes · N ingrédients », bloc « À vérifier à la relecture » (+2 s) |
| 17 | Idem | Curseur sur « Relire et créer la recette », clic : relecture ouverte (+2 s) |
| 18 | `/importer`, « Mes imports » | Défilement jusqu'à la liste, curseur sur la ligne du nouvel import |
| 19 | Idem | Plan fixe |

## À vérifier avant tournage

- **Coût** : la tarte en texte fait environ 1 500 caractères (3 crédits) ; le PDF environ 2 800 (3 crédits). Chaque essai
  débite 3 crédits sur le compte Julie (170 restants au 01/12). Un import de test d'abord, pour voir le résumé réel
  (nombre d'étapes, alertes) et vérifier que la recette est bien lue.
- **Phrase 9** : la fenêtre « Depuis… » de l'onglet texte doit proposer Google Docs. Sans compte Google sur le navigateur
  de tournage, on ne montre que l'ouverture de la fenêtre et sa liste.
- **Phrase 14** : le site, sur un PDF sans texte, conseille de copier-coller dans « Texte collé ». La voix conseille la photo,
  plus réaliste pour un scan. À trancher : garder la voix, ou s'aligner sur le message du site (à corriger alors).
- **Phrase 12** : le PDF de démo n'a pas de photo ; « les photos sont récupérées » est dit, pas montré.
- **Bloc d'aide `importer.intro`** (picto « ? » à droite des onglets) : texte à relire pour ne pas le répéter.
- **Nettoyage** : 2 imports créés (texte, PDF), et la recette si on va jusqu'à « Créer la recette » (pas dans cette partie).
