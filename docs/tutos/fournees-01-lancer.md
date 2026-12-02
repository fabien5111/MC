# Script — Les fournées, partie 1 sur 10 : Lancer une fournée

> Série « Les fournées ». Recette : Macarons à la pistache (meringue française), de Julie.
> Voix : Victoria, vitesse 1,15. Règles : `regles-voix-elevenlabs.md`. Plan général : `fournees-00-plan-et-blocs-aide.md`.

## Page de garde

Partie 1 sur 10 · **Lancer une fournée** · Dans cette partie : ouvrir le panneau · ajuster les quantités · lancer la fournée.

## Texte de voix — version finale de l'utilisateur (02/12/2026), 16 phrases

> Voix reçue en 2 fichiers : phrases 1 à 8, puis 9 à 16. Correspondance phrase ↔ segment déduite des durées
> (q02, q06 et q13, les annonces de chapitre, sont les 3 segments les plus courts : 1,47 / 1,76 / 1,69 s).

1. Dans cette partie, nous allons voir comment lancer une fournée depuis la fiche d'une recette : choisir la date, ajuster les quantités, puis entrer dans la fournée.
2. Premier point : ouvrir le panneau.
3. Sur la fiche de la recette, cliquez sur « Lancer une fournée », dans le menu de gauche ou avec l'icône calendrier sous le titre.
4. Choisissez d'abord la date de dégustation : les étapes de la recette se répartiront sur les jours qui la précède en fonction du planning défini dans la recette.
5. Le cadre « Recette d'origine » rappelle ce que produit la recette : ici, 32 macarons, soit 64 coques.
6. Deuxième point : ajuster les quantités.
7. La liste « Type d'ajustement » propose 4 choix. Avec « Quantité à produire », vous indiquez combien vous voulez en faire.
8. Nous voulons faire une fournée de 50 macarons  : saisissez 50. La ligne « Calcul » affiche aussitôt le coefficient appliqué à toute la recette.
9. Avec « D'après un ingrédient disponible », vous partez de la quantité que vous avez d'un ingrédient, et toutes les quantités sont recalculéés.
10. Avec « Coefficient saisi », vous indiquez directement le multiplicateur.
11. Enfin, « Par IA » vous permet de décrire votre besoin avec vos mots. Il est réservé aux formules payantes, et chaque demande coûte 1 crédit IA.
12. Vous pouvez aussi ajouter un commentaire pour vous retrouvez dans vos fournées, par exemple « Goûter du dimanche ».
13. Troisième point : lancer la fournée.
14. « Lancer et préparer » ouvre la fournée en mode Préparer : vous organisez le planning de réalisation, les ingrédients et vos courses avant de cuisiner.
15. « Lancer et pâtisser » vous emmène directement en cuisine, étape par étape. Vous pourrez toujours basculer du mode préparer vers patisser et inversement quand votre fournée sera crée.
16. Voilà : votre fournée est lancée. C'est une copie de la recette, ajustée pour vous : si la recette d'origine change, votre fournée reste telle que vous l'avez lancée.

## Plans (fiche des macarons, 1920 × 1080)

| Phrase | Écran | Gestes |
|---|---|---|
| 1 | Page de garde | — |
| 2 | Écran « 1 — Ouvrir le panneau » | — |
| 3 | Fiche recette | Curseur sur « Lancer une fournée » du rail, puis sur l'icône calendrier sous le titre ; clic : le panneau s'ouvre |
| 4 | Panneau | Curseur sur « Date de dégustation », choix d'une date à J+3 |
| 5 | Cadre « Recette d'origine » | Clic : le cadre se déplie (« 32 macarons Ø 4 cm (64 coques) garnis ») |
| 6 | Écran « 2 — Ajuster les quantités » | — |
| 7 | « Type d'ajustement » | Curseur sur la liste (liste native non filmée : on montre l'option choisie) |
| 8 | « Quantité à produire » | Saisie de 50 ; curseur sur « Calcul ×1,56 → 50 unité(s) » (+2 s) |
| 9 | Option « D'après un ingrédient disponible » | Sélection ; champs ingrédient / quantité visibles |
| 10 | Option « Coefficient saisi » | Sélection ; champ coefficient |
| 11 | Option « Par IA · 1 crédit IA » | Sélection ; zone de saisie et solde ; puis **retour sur « Quantité à produire » à 50** |
| 12 | « + Ajouter un commentaire » | Clic, saisie « Goûter du dimanche » |
| 13 | Écran « 3 — Lancer la fournée » | — |
| 14 | Bouton « Lancer et préparer » | Curseur, clic mimé, puis ouverture de la fournée n° 231 (créée hors caméra : la création réelle dure plus de 8 s sous le voile) |
| 15 | Bouton « Lancer et pâtisser », puis fournée en mode Pâtisser | Curseur sur le bouton (pas de clic), puis la fournée ouverte en mode Pâtisser, curseur sur l'onglet « Pâtisser » puis « Préparer » |
| 16 | Fournée en mode Préparer | Plan fixe (+2 s) |

## À vérifier avant tournage

- Valeur affichée par « Calcul » pour 50 (×1,5625 : arrondi à l'écran à relever, la voix ne cite pas le chiffre).
- La liste déroulante native n'apparaît pas dans la vidéo (piège connu) : sélection par `selectOption`, curseur posé sur la liste.
- La fournée créée en phrase 14 sert aux parties 2, 4, 7 à 10 : ne pas la supprimer avant la fin de la série.
- Le commentaire de la phrase 12 (« Goûter du dimanche », `batches.notes`) est distinct de la note personnelle de la partie 2 (« Pour l'anniversaire de Chloé », `user_note`).

## Production (02/12/2026)

- Sources : `tutos-video/fournees-1/` (`chap.js`, `spec.json`, `cartes.json`, voix en FLAC, plans filmés). Vidéo : `tutos-video/videos/fournees-1-lancer.mp4` (1 min 57, jingle compris). Remontage : `tutos-video/produire.sh fournees-1`.
- Fournée de tournage : **n° 232** (recréée le 02/12 : la n° 231 avait perdu les photos d'étape, la recette ayant été réenregistrée après son lancement) (50 macarons, dégustation le 05/12/2026, commentaire « Goûter du dimanche »), conservée pour les parties suivantes ; à supprimer en fin de série.

- 02/12/2026 : **dates refilmées au format JJ/MM/AAAA** (le navigateur de tournage affichait les champs de date en MM/JJ/AAAA). `rec.js` et `connexion.js` lancent désormais Chromium avec `--lang=fr-FR`, `locale: 'fr-FR'` et `timezoneId: 'Europe/Zurich'` ; tous les plans de la partie ont été refilmés et la vidéo remontée.
