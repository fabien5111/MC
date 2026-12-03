# Script — Les fournées, partie 4 sur 10 : Remplacer par une recette

> Série « Les fournées ». Fournée de tournage n° 232 (macarons, 50 macarons, dégustation le 05/12/2026).
> Recettes de remplacement : « Pâte de pistache » (`a9393f07`, 300 g) et « Coques de macarons à la meringue
> italienne » (`787284fc`, 110 coques, 4 étapes dont « Clarifier les blancs »). Libellés relevés sur dev le 02/12/2026.

## Page de garde

Partie 4 sur 10 · **Remplacer par une recette** · Dans cette partie : remplacer un ingrédient · remplacer une étape.

## Texte de voix — 16 phrases

1. Dans cette partie, nous allons voir comment remplacer, dans une fournée, un ingrédient ou une étape par une recette : vous fabriquez vous-même ce que la recette prévoit d'acheter, ou vous réalisez une étape à votre façon.
2. Premier point : remplacer un ingrédient.
3. Notre ganache utilise de la pâte de pistache, et nous préférons la fabriquer. Cliquez sur l'icône à double flèche de sa ligne.
4. La recherche s'ouvre sur le nom de l'ingrédient. Cochez « Toutes les recettes » pour chercher aussi dans celles de la communauté, puis choisissez « Pâte de pistache ».
5. La quantité à produire est déjà remplie, ici 94 grammes, et les quantités de la recette sont ajustées en conséquence.
6. Choisissez ensuite la position et le jour de chaque étape insérée. Par défaut, elle se place juste avant l'étape qui utilise l'ingrédient.
7. Cliquez sur « Insérer les étapes » : la fabrication de la pâte de pistache apparaît en vert dans le déroulé, et l'ingrédient est barré en rouge. Il sort aussi de votre liste de courses.
8. Pour annuler, cliquez sur la flèche de retour de la ligne barrée : l'ingrédient revient, et les étapes ajoutées disparaissent.
9. Deuxième point : remplacer une étape.
10. Nous voulons faire nos coques à la meringue italienne. Cliquez sur l'icône à double flèche, à côté du titre de l'étape « Coques en meringue française ».
11. Cherchez « meringue italienne », puis choisissez la recette « Coques de macarons à la meringue italienne ».
12. Indiquez la quantité voulue, ici 100 coques : le coefficient de la recette est calculé tout seul.
13. Ses 4 étapes se placent à la place de l'étape remplacée, chacune au jour qu'impose la recette : les blancs à clarifier sont ainsi prévus plus tôt.
14. Cliquez sur « Insérer les étapes » : l'ancienne étape est barrée, et les nouvelles apparaissent en vert.
15. Pour revenir en arrière, annulez le remplacement : l'étape d'origine revient telle quelle.
16. Voilà : votre fournée suit vos propres recettes, sans rien changer à la recette d'origine.

## Plans (fournée n° 232, mode Préparer)

| Phrase | Écran | Gestes |
|---|---|---|
| 3 | Étape 2 « Ganache à la pistache », ligne « Pâte de pistache » | Icône « Remplacer cet ingrédient par une recette » |
| 4 | Fenêtre « Remplacer par une recette » | Case « Toutes les recettes », clic sur « Pâte de pistache · Par Fabien » |
| 5 | « Quantité à produire » | Curseur sur 94 g et « Quantités de la recette multipliées par 0,31 » |
| 6 | « Où insérer les étapes » | Curseur sur POSITION puis JOUR (valeurs par défaut gardées) |
| 7 | Bouton « Insérer les étapes » | Clic ; étape « Pâte de pistache » en vert, ligne barrée (voile coupé au montage si long) |
| 8 | Ligne barrée | « Annuler le remplacement et retirer les étapes ajoutées », confirmation |
| 10 | Étape 1, titre | Icône « Remplacer cette étape par une recette » |
| 11 | Fenêtre | Recherche « meringue italienne », clic sur la recette |
| 12 | Quantité | 100 unité(s), coefficient affiché |
| 13 | « Où insérer les étapes » | Défilement sur les 4 étapes (Clarifier les blancs, Tant pour tant, Meringue italienne, Macaronage et cuisson) |
| 14 | « Insérer les étapes » | Clic ; ancienne étape barrée, nouvelles en vert |
| 15 | Étape barrée | Annulation du remplacement, confirmation |
| 16 | Haut de la fournée | Plan fixe |

## À vérifier avant tournage

- La fenêtre de remplacement d'étape n'affiche que des jours à partir d'aujourd'hui : le jour proposé pour « Clarifier les blancs » (4 jours avant les coques) est ramené au premier jour disponible. La voix ne cite pas de date.
- Les deux annulations demandent confirmation (« Annuler le remplacement de … ? »).
- Fournée n° 232 à remettre dans son état d'origine après chaque prise (aucun remplacement actif).

## Production (02/12/2026)

- Texte final de l'utilisateur : phrases 5, 6 et 7 complétées (autre quantité pour garder de la pâte de pistache, position libre, ingrédients de la sous-recette ajoutés à la liste totale et aux courses), phrase 10 « avec une meringue italienne ». Voix en 2 fichiers : phrases 1 à 7, puis 8 à 16 ; correspondance par les durées (q02, q09 = annonces de chapitre), aucun segment parasite.
- Les deux fenêtres ne trouvent les recettes de Fabien qu'avec « Toutes les recettes » cochée (cochée à l'écran pour l'ingrédient, hors caméra pour l'étape).
- Remplacement d'étape : 100 coques → coefficient 0,91 (la recette en produit 110). L'étape « Pâte de pistache » s'insère après les coques (position par défaut).
- `node chap.js reset` annule tout remplacement actif. Fournée n° 232 sans remplacement après tournage.
- Sources : `tutos-video/fournees-4/`, vidéo `tutos-video/videos/fournees-4-remplacer.mp4` (2 min 19). Remontage : `tutos-video/produire.sh fournees-4`.

- 02/12/2026 : phrase 5 remplacée par un nouveau fichier de l'utilisateur. Plans du remplacement d'étape refilmés après le correctif du site [fabien5111/MC#510](https://github.com/fabien5111/MC/pull/510) (liste des jours bornée : « Clarifier les blancs » était proposé le jour de la dégustation) : il est désormais proposé le LUN. 30 NOV., avant les coques (VEN. 4 DÉC.) ; l'ancienne étape barrée « Remplacée — fabriquée à partir de… » est montrée.

- 02/12/2026 : **dates refilmées au format JJ/MM/AAAA** (le navigateur de tournage affichait les champs de date en MM/JJ/AAAA). `rec.js` et `connexion.js` lancent désormais Chromium avec `--lang=fr-FR`, `locale: 'fr-FR'` et `timezoneId: 'Europe/Zurich'` ; tous les plans de la partie ont été refilmés et la vidéo remontée.
