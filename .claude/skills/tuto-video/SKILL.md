---
name: tuto-video
description: Produire un tutoriel vidéo du site « Je pâtisse ! » — texte de voix off pour ElevenLabs, découpe de l'audio, tournage des gestes sur dev.jepatisse.com avec Playwright, pages de garde et écrans de chapitre, montage ffmpeg avec jingle. À utiliser dès que l'utilisateur parle d'un tuto, d'une partie de la série « Création / modification d'une recette », d'un script de voix, du tournage ou du montage d'une vidéo d'aide.
---

# Produire un tutoriel vidéo du site

Pipeline éprouvé sur les parties 4 et 5 de « Création / modification d'une recette » (novembre 2026).
L'utilisateur **ne filme pas** : il fournit la voix (ElevenLabs) ; Claude écrit le texte, filme les gestes sur dev, monte et livre.
Lire `references/pieges.md` avant de filmer : chaque ligne vient d'une erreur réellement commise.

**Source de vérité : cette skill du dépôt (`.claude/skills/tuto-video/`).** Une copie plus ancienne, sans scripts ni ressources, peut aussi être chargée
depuis le compte (skill « synchronisée ») : elle est périmée (elle dit 1920×1080, ignore la vue de tournage 1280×720, le zoom, la page de garde et le jingle).
Si seul `SKILL.md` est disponible et que `scripts/` manque, **ne pas improviser** : chercher la skill du dépôt (`git fetch`, branche qui la porte) ou le dire à l'utilisateur.

## Ressources déjà dans la skill (ne pas les redemander à l'utilisateur)

| Fichier | Rôle | Où l'utiliser |
|---|---|---|
| `assets/fond-garde.webp` | **Visuel de la page de garde** (fond, logo, 4 icônes, « jepatisse.com ») | `cartes.json` : `"fond": "../../.claude/skills/tuto-video/assets/fond-garde.webp"` (chemin depuis `tutos-video/<dossier>/`) |
| `assets/jingle.mp4` | **Jingle de fin** (≈ 5 s, 1920×1080, ajouté tel quel) | `spec.json` : `"jingle": "../../.claude/skills/tuto-video/assets/jingle.mp4"` |
| `references/regles-voix-elevenlabs.md` | Règles du texte de voix (ElevenLabs) | Étape 1 |
| `references/pieges.md`, `references/exemple-spec.json` | Pièges rencontrés, exemple de `spec.json` | Avant de filmer / pour écrire `spec.json` |
| `references/exemple-script-voix.md` | Script complet d'une partie (texte de voix + plans + points à vérifier) : **modèle à suivre** | Étape 1 |

(Les tutoriels déjà faits utilisent `tutos-video/assets/`, qui contient les mêmes deux fichiers.) Les écrans de chapitre sont générés par `cartes.js` sur ce même visuel.
**Ne redemander le visuel ou le jingle à l'utilisateur que s'il annonce vouloir les changer.**

## Constantes

- **Voix : Victoria (ElevenLabs), vitesse 1,15** ≈ 170 mots/minute. Durée estimée = mots / 170 min + pauses.
- **Durée visée par partie : 60 à 90 s** (90 s visées, dérogation à 120 s possible ; le gabarit `TEMPLATE_tuto.md` cité autrefois n'existe pas : prendre pour modèle `references/exemple-script-voix.md`).
- **Compte de démonstration** : variables d'environnement `DEMO_EMAIL` / `DEMO_PASSWORD` (compte « Julie pâtisse »,
  **formule Pro**, abonnement offert sans date de fin — constaté le 04/12/2026 ; il voit donc aussi les fonctions Pro, et ne montre
  pas l'état verrouillé d'une fonction : la voix dit « réservé à la formule … »). Ne jamais les afficher, les écrire dans un fichier ni les envoyer ailleurs que dans le formulaire de connexion.
- **Environnement** : `https://dev.jepatisse.com` (jamais `www`). Playwright + Chromium et `ffmpeg` sont déjà installés.
- **Résolution** : vidéo finale 1920×1080, 25 images/s. **Vue de tournage (décision du 03/12/2026, voir « Vue de tournage » ci-dessous) :
  le site est filmé dans une fenêtre de 1280×720 rendue en 1920×1080** (échelle 1,5), pour que l'interface reste lisible sur un téléphone.
- **Langue du navigateur de tournage : français, fuseau Europe/Zurich** (`rec.js` et `connexion.js` lancent Chromium avec `--lang=fr-FR`, `locale: 'fr-FR'`, `timezoneId`). Sans cela, les champs de date natifs (`<input type=date>`) s'affichent en MM/JJ/AAAA, format américain, à l'écran de la vidéo. Le vérifier sur une image avant de filmer un plan qui montre une date (« 05/12/2026 », jamais « 12/05/2026 »). Un `p.fill('2026-12-05')` écrit toujours en AAAA-MM-JJ : seul l'affichage dépend de la langue.

## Cadre éditorial (décisions de l'utilisateur, à respecter)

1. **Série « Création / modification d'une recette », en parties numérotées** (« Partie N sur 8 »). Un tutoriel ne
   mélange pas deux sujets : le calendrier d'une étape (jour J, préparation à l'avance) et l'ajustement des
   quantités sont deux parties distinctes. On est dans la **saisie** d'une recette ; la planification n'en est que le résultat.
2. **Page de garde** : le visuel `assets/fond-garde.webp` (déjà dans la skill), grand titre « Création / modification d'une recette »,
   « Partie N sur 8 », titre de la partie et liste « Dans cette partie ». La voix dit l'ouverture pendant la garde.
3. **Un écran titre par chapitre** (numéro + titre), la voix annonce le chapitre pendant l'écran. Les visuels des écrans
   de chapitre sont ceux de l'utilisateur quand il les fournit ; sinon ils sont provisoires (à dire).
4. **Une coupe nette entre deux fonctionnalités** et un état de départ propre à chaque chapitre.
5. **Du temps sur les résultats** : +2 s de plan fixe sur ce que la fonction produit (carte, fiche, fournée).
6. **Voix « formatrice »** : elle explique à voix posée (pourquoi, puis comment), au vouvoiement, sans commenter l'évident.
7. **Jamais de « Bonjour »** en ouverture, **jamais de renvoi vers « la prochaine partie »** (les parties ne se regardent pas dans l'ordre).
8. **Jingle de fin** `assets/jingle.mp4` (déjà dans la skill), ajouté tel quel après la conclusion.
9. Ne pas répéter ce que dit déjà le bloc d'aide « ? » de l'écran : la vidéo le **montre**. Les textes des blocs sont dans
   Admin → Blocs d'aide (en base, illisibles par Claude : demander une capture ou un collage) ; clés dans `lib/help-blocks.ts`.
10. Ne montrer que des fonctions **actives** (OneDrive, OneNote, Notion ne le sont pas) et signaler celles réservées aux formules Plus/Pro.

## Étape 1 — Écrire le texte de voix (format ElevenLabs)

Un fichier = les phrases de la partie, **une par ligne, sans numéro ni identifiant** (ElevenLabs les lirait).
- **Les nombres en chiffres** (« 28 centimètres », « 1,51 »), jamais en lettres.
- Pause dans une phrase : `<break time="0.3s" />`. **Entre deux phrases : `<break time="2.0s" />`** (silence détecté puis
  coupé automatiquement ; maximum 3 s par balise). Pas de pause après la dernière phrase.
- Mots anglais en **prononciation littérale** (« lémeune keurd » pour *lemon curd*) ; à valider à l'oreille par l'utilisateur.
- Les balises `<break>` fonctionnent avec Multilingual v2 / Turbo, pas avec v3.
- Annoncer chaque chapitre par une courte phrase isolée (« Premier point : le jour de préparation. ») : elle passera sur l'écran titre.
- Donner à l'utilisateur la **liste ordonnée** des phrases (chaque phrase = un segment, il générera un seul mp3).
- Se baser sur ce que l'écran **affiche réellement** (libellés exacts, valeurs). Vérifier par une capture avant d'écrire.
  Les écrans changent : l'écran de lancement d'une fournée et l'éditeur ont été modifiés en cours de projet.
- Garder le script (voix + plans) dans `docs/tutos/NN-nom.md` (modèle : `references/exemple-script-voix.md`) ; règles de voix dans `references/regles-voix-elevenlabs.md`.

## Étape 2 — Recevoir et couper l'audio

```bash
python3 .claude/skills/tuto-video/scripts/couper_audio.py <fichier.mp3> seg s01,s02,s03,...
```
Écrit `seg/<nom>.wav` et `seg/durations.json`. **Le nombre de noms doit égaler le nombre de segments** (sinon le script
échoue : demander un nouveau fichier avec des pauses de 2 s). Claude **ne peut pas transcrire** l'audio (Hugging Face
est bloqué) ni l'écouter : si l'utilisateur a modifié le texte, lui demander le texte final pour les scripts. Pour retirer un
mot d'ouverture, couper après le silence qui le suit (`silencedetect` sur les 2 premières secondes) et mettre à jour `durations.json`.

## Étape 3 — Préparer les données de démonstration

1. `node .claude/skills/tuto-video/scripts/connexion.js` → `state.json` (session du compte de démo, cookies refusés).
2. **Ne jamais modifier les vraies recettes du compte.** Dupliquer la recette de référence (« Dupliquer la recette » → « Confirmer »),
   travailler sur la copie « … - copie », puis tout supprimer **avec l'accord de l'utilisateur** (copie, fournées créées).
3. Après chaque duplication : vérifier qu'il n'existe **qu'une** copie (carnet `?scope=mine&q=copie`).
4. **Après chaque « Enregistrer en brouillon », attendre au moins 12 s** et relire les titres d'étapes : une page quittée en cours
   d'enregistrement fait perdre des étapes (la recette est supprimée puis réinsérée).
5. Modifier les données de démo (ex. ajouter une étape) par script, puis **relire** le résultat avant de filmer.

## Vue de tournage : fenêtre 1280×720 rendue en 1920×1080 (décision du 03/12/2026)

Sur un fond 1920×1080, l'interface du site est petite : sur un téléphone (surtout tenu à la verticale), les champs, les quantités et les
étiquettes deviennent difficiles à lire. Les tutoriels sont donc **filmés dans une fenêtre de 1280×720 pixels CSS, enregistrée en 1920×1080**
(échelle 1,5) : tout est 1,5 fois plus grand, et net (rendu en haute définition, contrairement à un zoom ajouté au montage).
Le fichier final reste en 1920×1080 : `monter.py`, `cartes.js`, le jingle et la voix ne changent pas.

- **C'est `rec.js` qui s'en charge, par défaut** (variable `TUTO_VUE=1280x720` ; `TUTO_VUE=1920x1080` pour l'ancienne vue). Méthode testée : Chromium lancé
  avec `--force-device-scale-factor=1.5 --window-size=1280,720` et un contexte `viewport: null`. **Ne pas utiliser** `viewport: {1280, 720}` +
  `deviceScaleFactor: 1.5` de Playwright : l'enregistreur y place la page en 1280×720 dans le coin d'un fond gris, sans l'agrandir.
- **Le site se comporte comme dans une vraie fenêtre de 1280 px** : ses points de rupture, ses largeurs maximales et ses panneaux (rail, sommaire,
  colonnes de la fournée) sont ceux de 1280 px, pas ceux de 1920 px. **Relever les libellés et les positions à cette taille** (captures faites
  avec `TUTO_VUE` par défaut), jamais sur une capture 1920 d'avant.
- **Les pixels des scripts de tournage sont des pixels CSS de la fenêtre 1280×720**, pas de l'image finale : le centre est (640, 360), pas (960, 540).
  `rec.js` exporte `vue` (`vue.w`, `vue.h`, `vue.cx`, `vue.cy`, `vue.echelle`) : écrire `glide(p, vue.cx, vue.cy)` plutôt que `glide(p, 960, 540)`, et
  préférer `glideTo(p, locator)` aux coordonnées en dur. Les anciens scripts (calés sur 1920) restent valables avec `TUTO_VUE=1920x1080`.
- **L'éclair de synchronisation y est délavé** (≈ 181,71,181 au lieu de 253,0,251) : `rec.js` le détecte désormais par sa teinte (magenta) et non par des
  seuils fixes. Si un plan affiche « éclair à null », le montage retombe sur l'instant de repli et sera décalé : regarder l'image avant de continuer.
- **Zoom (étape 6 bis)** : moins utile dans cette vue (l'interface est déjà 1,5 fois plus grande). S'il est produit, mettre `"echelle": 1.5` dans `zoom.json`
  (le bandeau et le rail à écarter de la détection y sont 1,5 fois plus grands).
- **Plans téléphone** (`mobile: true`) : inchangés.
- Les tutoriels déjà publiés (séries « Création » et « Import ») ont été filmés en 1920×1080 : ils ne sont pas refilmés, mais un plan refilmé pour eux
  doit l'être avec `TUTO_VUE=1920x1080`, sinon sa taille d'interface ne correspond plus aux autres plans de la même vidéo.

## Étape 4 — Filmer

`scripts/rec.js` : `clip(nom, { url, prep, act })`. `prep` s'exécute **hors caméra** (chargement, dépliage, défilement) ;
`act(p, { at })` est l'action filmée, planifiée sur le temps de la voix : `await at(décalage)` attend l'instant voulu.
Le clip sort dans `clips/<nom>.mp4`, déjà coupé au bon instant grâce à l'éclair magenta de synchronisation.

1. Écrire `spec.json` (voir `references/exemple-spec.json`), puis `python3 scripts/monter.py spec.json --plan` :
   donne la **longueur à filmer** de chaque plan et le **décalage de chaque phrase** (`plan.json`). Filmer des plans
   de longueur ≥ planifiée ; `await at(plan.nom.longueur)` en fin d'action.
2. Caler chaque geste sur sa phrase : `await at(décalage_de_la_phrase + délai_dans_la_phrase)`. Le geste suit ce que la voix dit.
3. Un plan = un chapitre ou un résultat ; ne pas enchaîner deux fonctions dans le même plan (coupe entre fonctionnalités).
4. Les résultats : curseur **sur l'élément qui prouve** (picto calendrier de la carte, coefficient du tableau), pas à côté ; +2 s de fin.
5. Une action qui **enregistre** (`after` du clip) se fait après l'action filmée et attend 12 s.
6. Contrôler chaque plan par une image (`ffmpeg -ss … -frames:v 1`) avant de continuer ; relancer le plan seul s'il est faux
   (un plan qui ne modifie rien se rejoue sans risque ; un plan qui modifie exige un état de départ propre).

7. **Vue téléphone** : `clip(nom, { mobile: true, … })` filme un téléphone (430 × 932, tactile) et le pose au centre d'un fond crème 1920 × 1080 (filet bordeaux). Les gestes se font avec la souris (le curseur est affiché) ; utile pour une fonction qui n'existe que sous 1024 px (menu « ⋯ », feuilles). `Escape` ferme une feuille.

## Étape 5 — Pages de garde et écrans de chapitre

`node scripts/cartes.js cartes.json cards` (polices et couleurs du site, visuel de l'utilisateur en fond). Le texte de la garde
reste **au-dessus du logo** du visuel : regarder l'image produite, ajuster, renvoyer si le visuel change.

## Étape 6 — Monter

```bash
python3 .claude/skills/tuto-video/scripts/monter.py spec.json
```
Cartes + plans, fondu rapide sur fond crème entre morceaux, voix posée phrase par phrase, jingle en fin. Le script affiche
les instants de chaque phrase et avertit si un plan est plus court que prévu.

## Étape 6 bis — Version avec zooms (décision du 03/12/2026)

Sur un fond 1920 × 1080, les gestes d'un panneau étroit sont difficiles à lire. Après le montage de la version
d'origine (qui reste **inchangée**), proposer une version « zoom » : `<nom>-zoom.mp4` à côté de l'original.

```bash
python3 .claude/skills/tuto-video/scripts/zoom.py tutos-video/<dossier_partie> --analyse   # cadrage retenu par plan, rien d'écrit
python3 .claude/skills/tuto-video/scripts/zoom.py tutos-video/<dossier_partie>             # clips_zoom/ + spec_zoom.json
python3 .claude/skills/tuto-video/scripts/monter.py tutos-video/<dossier_partie>/spec_zoom.json
```
(`monter.py` exige les `seg/*.wav` et les `cards/` : décoder les FLAC et relancer `cartes.js` s'ils manquent.)

Règles, toutes appliquées par `zoom.py` :
- **Zoom seulement quand l'action se concentre sur une partie de l'écran** (panneau, fenêtre, carte). Une action qui occupe
  plus de 66 % de la largeur, un défilement de page, un changement de page : pas de zoom.
- **Peu de changements** : un cadrage fixe par plan ; des plans consécutifs dont les zones tiennent dans un même cadrage
  (≤ ×1,43) **partagent** ce cadrage ; un plan quasi immobile (résultat qui reste affiché) garde le cadrage du précédent.
  Glissement doux de 1,2 s entre deux plans enchaînés de cadrage différent, jamais de saut. Jamais au-delà de ×1,6.
- **Durée des plans inchangée** (image seule recadrée) : la voix reste calée sur les gestes.
- Le script détecte la zone qui bouge (hors bandeau du site, rail de gauche, curseur) ; il **se trompe parfois** : regarder
  `planche.sh` de chaque partie zoomée (début, milieu, fin des plans zoomés) et corriger par `zoom.json` dans le dossier :
  `{ "ignorer": ["PB"], "zone": { "PC": [largeur, x, y] }, "tout_ignorer": false }` (largeur de la zone visible, coin haut-gauche).
- **Plans téléphone** (`mobile: true`, cadre 430 px) : non zoomés (`"tout_ignorer": true`) — la hauteur du téléphone remplit déjà l'écran.
- Nouvelle partie : prévoir dès le tournage que les gestes d'un même chapitre restent dans la même zone de la page
  (même défilement) ; c'est ce qui permet un cadrage commun.
- Livrer **les deux versions**, laisser l'utilisateur choisir ; le dire clairement (Claude ne peut pas visionner en continu).

## Étape 7 — Vérifier sans écouter

`scripts/planche.sh video.mp4 t1 t2 …` → `planche.png`. Prendre les instants où la voix décrit un geste (début de la phrase,
dans la phrase) et regarder que l'image montre ce geste : curseur sur le bon champ, valeur saisie, écran attendu.
Vérifier aussi : début de la voix propre (`silencedetect` sur 1,5 s), jingle audible (`volumedetect` sur les 5 dernières secondes).
**Claude n'écoute pas le son** : le dire à chaque livraison (prononciations, rythme, niveau du jingle).

## Étape 8 — Livrer

Envoyer la vidéo avec `SendUserFile` (`display: render`). Message : ce qui est dans la vidéo, ce qui a changé depuis la
version précédente, **ce qui reste à vérifier à l'écoute**, et l'**état du compte de démo à nettoyer** (copies, fournées).
Les fichiers de travail restent dans le dossier de travail de Claude (éphémère) : rappeler à l'utilisateur de récupérer les vidéos.
