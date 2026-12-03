# Script — Import d'une recette, partie 7 sur 7 : Vérifier et créer la recette

> Série « Import d'une recette ». Voix : Victoria, vitesse 1,15. Règles : `../regles-voix-elevenlabs.md`.
> Écran relevé sur dev le 01/12/2026. **Cette partie crée une vraie recette sur le compte de Julie** (brouillon privé), avec l'accord de l'utilisateur (01/12/2026) :
> elle est faite sur un import de démonstration dédié (n° 238, issu des photos) et la recette sera supprimée au nettoyage final.
> Comportement lu dans `components/RelectureEditor.tsx` (`onCreate`) : une unité invalide bloque la création (alerte « Choisissez une unité pour « … » avant de créer la recette. »
> + défilement jusqu'à la ligne) ; puis confirmation « Créer cette recette dans votre carnet (brouillon privé) ? » ; puis ouverture de la recette dans l'éditeur (`/creer?id=…`) ;
> l'import passe à « Vérifiée » (lien vers la recette dans « Mes imports »).

## Page de garde

Import d'une recette · Partie 7 sur 7 · **Vérifier et créer la recette** · Dans cette partie : le récapitulatif des ingrédients · les conseils et les indications globales ·
créer la recette.

## Texte de voix (15 phrases, une par ligne, 2 s de silence entre elles)

```
Dans cette partie, nous allons faire les dernières vérifications, puis créer la recette dans votre carnet. Elle y arrivera en brouillon privé : vous restez le seul à la voir.
<break time="2.0s" />
Premier point : le récapitulatif des ingrédients.
<break time="2.0s" />
Le site additionne les ingrédients de toutes les étapes. Ici, le beurre : 165 grammes en tout, dont 90 grammes pour le lémeune keurd et 75 grammes pour la pâte sucrée.
<break time="2.0s" />
Il sert à repérer les doublons : un même ingrédient sur deux lignes, ou un nom écrit de deux façons. Cliquez sur le nom d'une étape pour aller la corriger.
<break time="2.0s" />
Deuxième point : les conseils et les indications globales.
<break time="2.0s" />
Les conseils de dégustation et de conservation s'affichent sur la fiche de la recette : relisez-les, surtout la durée de conservation. Le bouton « Proposer avec l'I A » peut les rédiger pour 2 crédits.
<break time="2.0s" />
Le bloc « Indications globales » résume la recette : réalisation, attente, cuisson, temps total, rendement et nombre d'étapes. Vérifiez que ces chiffres vous conviennent.
<break time="2.0s" />
Troisième point : créer la recette.
<break time="2.0s" />
Le rail de gauche regroupe les actions. « Enregistrer les corrections » garde votre travail sans créer la recette. « Quitter » vous ramène à vos imports, et « Abandonner l'import » supprime définitivement l'import.
<break time="2.0s" />
Quand tout est relu, cliquez sur « Créer la recette dans mon carnet ».
<break time="2.0s" />
Si une unité manque encore, le site vous l'indique et vous emmène sur la ligne concernée. Ici, les citrons jaunes : choisissez l'unité, puis cliquez de nouveau.
<break time="2.0s" />
Le site demande confirmation : la recette arrive en brouillon privé. Confirmez.
<break time="2.0s" />
La recette est créée, et s'ouvre dans l'éditeur : vous pouvez la compléter, la modifier, ou lui ajouter une photo.
<break time="2.0s" />
Dans « Mes imports », l'import passe à « Vérifiée », avec un lien vers la recette. Vous la retrouvez aussi dans votre carnet.
<break time="2.0s" />
Voilà : d'un texte, d'un PDF ou de photos, à la recette de votre carnet, en quelques minutes.
```

Estimation : environ 325 mots, soit 1 min 35 de voix ; avec les écrans de chapitre, 2 min 10.

## Plans (compte Julie, import n° 238)

| Phrase | Écran | Gestes |
|---|---|---|
| 1 | Page de garde | — |
| 2 | Écran « 1 — Le récapitulatif des ingrédients » | — |
| 3 | « Récapitulatif des ingrédients » | Curseur sur « 165 g Beurre », puis « 90 g » et « 75 g » |
| 4 | Idem | Curseur sur le nom d'une étape (lien souligné), clic : défilement vers l'étape |
| 5 | Écran « 2 — Les conseils et les indications globales » | — |
| 6 | « Conseils de dégustation et de conservation » | Curseur sur le texte, puis sur « Proposer avec l'IA · 2 crédits IA » (sans cliquer) |
| 7 | « Indications globales de la recette » | Curseur sur les 6 indications |
| 8 | Écran « 3 — Créer la recette » | — |
| 9 | Rail de gauche | Survol de « Enregistrer les corrections », « Quitter », « Abandonner l'import » (sans cliquer) |
| 10 | Rail | Curseur sur « Créer la recette dans mon carnet », clic |
| 11 | Alerte « Choisissez une unité pour « Citrons jaunes »… » | Clic sur OK, défilement vers l'unité en rouge, choix de « unité(s) », nouveau clic sur « Créer… » |
| 12 | Fenêtre de confirmation | Curseur sur le texte, clic sur « Créer »/« Confirmer » |
| 13 | Éditeur de la recette créée (`/creer?id=…`) | Plan fixe sur le titre, défilement léger |
| 14 | « Mes imports » | Curseur sur la ligne « Vérifiée » et son icône livre |
| 15 | Carnet, filtre « Brouillons » | Plan fixe sur la carte « Brouillon · Privée » de la recette créée |

## À vérifier avant tournage

- **Création réelle** : la recette est créée sur le compte de Julie ; à supprimer au nettoyage final (recette + import), avec l'accord de l'utilisateur.
- **Phrase 11** : l'alerte « Choisissez une unité… » n'apparaît que si l'import a une unité invalide ; sur l'import n° 238, seuls les citrons jaunes.
- **Phrase 12** : libellés exacts des boutons de la fenêtre de confirmation à relever à l'écran.
- **Phrase 13** : l'éditeur s'ouvre après quelques secondes (écritures en base) ; l'attente est coupée au montage.
- **Phrase 14** : la ligne de l'import n° 238 doit porter le badge « Vérifiée » après la création.
- **Phrase 6** : « 2 crédits » = coût affiché sur le bouton ; non cliqué.
