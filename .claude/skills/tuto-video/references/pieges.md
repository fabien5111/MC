# Pièges rencontrés (chacun a coûté un tournage)

## Données de démonstration
- **Enregistrer = supprimer puis réinsérer** les étapes de la recette. Quitter ou recharger la page avant la fin
  (≈ 5 à 10 s) laisse une recette amputée (étapes perdues). Toujours attendre **≥ 12 s** après « Enregistrer en brouillon »,
  puis relire les titres d'étapes. Une copie abîmée se supprime et se refait ; ne jamais réparer à la main.
- **Duplication** : `waitForURL(/recette/)` est vrai tout de suite (l'adresse courante contient déjà `/recette/`). Attendre
  `/creer?id=` et **vérifier ensuite qu'il n'existe qu'une copie** ; deux duplications silencieuses ont déjà créé deux copies.
- **Suppression** d'une carte : remonter depuis le lien `a[href^="/recette/<id>"]` jusqu'au plus petit ancêtre qui ne contient
  qu'un seul `button[title="Supprimer"]` — jamais le premier bouton Supprimer de la page.
- Nettoyer à la fin, **avec l'accord de l'utilisateur** : copie de la recette et fournées créées (carte « En cuisine », corbeille).

## Dates et langue
- **Format des dates à l'écran** : un champ `<input type=date>` suit la langue d'interface de Chromium, pas celle du site. Par défaut (anglais) : MM/JJ/AAAA, soit « 12/05/2026 » pour le 5 décembre. `rec.js` et `connexion.js` imposent `--lang=fr-FR`, `locale: 'fr-FR'` et `timezoneId: 'Europe/Zurich'` ; un script qui ouvre son propre navigateur doit faire de même. `locale` seul ne suffit pas : l'argument `--lang` est nécessaire pour les champs natifs. Découvert le 02/12/2026 (série « Les fournées », parties 1 à 5 refilmées).
- Contrôle : une image du plan avec le champ de date lisible, avant de monter.

## Sélecteurs
- **Jamais `following::button[1]` depuis un titre** : sur une étape, le premier bouton suivant est « Insérer une étape avant
  celle-ci » ; il a créé des étapes vides. Utiliser les attributs `title` (`button[title="Replier / déplier l'étape"]`, `button[title="Supprimer"]`).
- `locator` strict : plusieurs éléments → erreur. Utiliser `.first()`, un texte plus précis, ou `:visible`.
- Les listes natives (`<select>`) ne se dessinent pas dans la vidéo : changer la valeur avec `selectOption` (la valeur affichée change).
- Un champ caché identique (`select` `invisible`) précède parfois le champ visible : filtrer sur `:visible` après avoir replié les autres étapes.
- Libellé « Tout replier / Tout déplier » pour isoler une étape ; un volet replié ne rend pas ses champs.

## Synchronisation
- **Éclair « délavé » en vue 1280×720** (≈ 181,71,181) : l'ancien détecteur (r > 200, g < 60, b > 200) le ratait (« éclair à null »). Détection par la teinte depuis le 03/12/2026.
- Le début réel de la vidéo ≠ l'instant mesuré dans le script (écart de 0 à 2 s selon la charge). **L'éclair magenta** inséré par
  `rec.js` donne l'instant exact : c'est lui qui coupe le début du clip. Ne pas s'en passer.
- Un déplacement de curseur « par pas » dure bien plus que prévu (chaque pas coûte un aller-retour) et décale tout ce qui suit :
  `glide()` est donc basé sur l'horloge.
- Les actions ne peuvent que **retarder** (`at()` n'avance jamais) : prévoir une marge en fin de plan et garder des gestes courts.
- Les plans qui enregistrent (`after`) ne doivent pas faire partie de la durée filmée.

## Interface
- **Vue 1280×720 rendue en 1920×1080** (défaut depuis le 03/12/2026) : seule `--force-device-scale-factor=1.5 --window-size=1280,720` + `viewport: null` donne une
  vidéo pleine image. `viewport` + `deviceScaleFactor` laisse un fond gris autour d'une page restée en 1280×720. Les coordonnées des scripts sont en pixels CSS
  de la fenêtre (centre 640, 360) : utiliser `vue` exporté par `rec.js`. Un plan refilmé pour un tutoriel d'avant le 03/12/2026 doit l'être avec `TUTO_VUE=1920x1080`.
- **Les écrans évoluent** : l'écran « Lancer une fournée » (type d'ajustement, bloc « Calcul ×… » dépliable, « Lancer et préparer ») et
  l'éditeur (bouton « Ajuster les quantités ») ont changé pendant le projet. Avant chaque tournage : capture de l'écran réel, lecture
  des libellés, puis script. Ne jamais filmer sur la foi d'une ancienne capture.
- Un « Calcul » déplié donne des chiffres vrais à citer (coefficients surface / volume) : les lire à l'écran plutôt que les calculer.
- Bandeau de cookies : cliquer « Refuser » avant de filmer (déjà fait par `rec.js` et `connexion.js`).
- Le libellé d'ajustement dépend du mode de taille : « Ajustement selon la taille du moule (volume) » en mode moule,
  « Proportionnel à la quantité à produire » en mode nombre d'unités / poids.

## Audio
- ElevenLabs lit tout ce qui est écrit : pas de numéros, identifiants ni titres dans le texte. Nombres en chiffres.
- Un seul fichier avec des silences de 2 s : le découpage est automatique, mais il faut **exactement** autant de segments que de phrases.
- Claude ne peut ni écouter ni transcrire. Si l'utilisateur ajuste le texte, il faut lui demander le texte final.
- La durée réelle d'une phrase est connue après découpe : les plans se calent sur elle, pas sur l'estimation.
- Retirer un « Bonjour » : couper juste avant la fin du silence suivant (`silencedetect`), avec un fondu de 20 ms.

## Montage
- Les clips filmés doivent être au moins aussi longs que planifiés (`monter.py` avertit sinon).
- Le jingle (1920×1080, 30 i/s, AAC 48 kHz stéréo) est converti en 25 i/s et 48 kHz stéréo avant concaténation.
- Vérifier sur planche-contact ; regarder aussi les cartes à l'œil (texte non chevauché avec le logo du visuel).
