# Tutoriels vidéo — « Création / modification d'une recette »

Série de 8 vidéos d'aide pour le site **Je pâtisse !**, produites en novembre 2026 : voix off ElevenLabs
(Victoria, vitesse 1,15) fournie par l'utilisateur, gestes filmés sur `dev.jepatisse.com` avec Playwright
(compte de démonstration « Julie pâtisse »), montage ffmpeg, jingle de fin.

- **Textes de voix et plans** : `docs/tutos/partie-0N-*.md` (parties 1 à 3, 6 à 8) et anciens scripts `docs/tutos/0N-*.md`.
- **Méthode, règles éditoriales et pièges** : compétence `.claude/skills/tuto-video/` (`SKILL.md`, `references/pieges.md`).
- **Ce dossier** : tout ce qui permet de remonter les vidéos, et les vidéos finales.

## Contenu

| Dossier | Rôle |
|---|---|
| `videos/` | Les 8 vidéos finales (jingle compris, ≈ 47 Mo) — **non versionnées** depuis le 01/12/2026 (dossier ignoré par git), à régénérer avec `produire.sh` |
| `assets/` | Visuel de la page de garde (`fond-garde.webp`, fourni par l'utilisateur) et jingle (`jingle.mp4`) |
| `partie-N/` (N = 1, 2, 3, 6, 7, 8) | `chap.js` (tournage), `spec.json` (montage), `cartes.json` (garde et chapitres), `plan.json` (longueurs et décalages calculés), `seg/` (la voix, une phrase par fichier, en FLAC), `clips/` (plans filmés), photos de démonstration |
| `partie-4-et-5-heritage/` | Parties 4 et 5 : produites avec l'ancienne chaîne (avant la compétence), scripts tels quels |
| `produire.sh` | Remonte une partie à partir de ces sources |

## Remonter une vidéo (sans recompte de démonstration)

```bash
tutos-video/produire.sh 8      # écrit tutos-video/videos/partie8-ia.mp4
```

Il décode la voix (FLAC → WAV), régénère les cartes (`cartes.js`, polices du site dans `app/fonts`), puis
monte (`monter.py`). Les plans filmés (`clips/`) sont archivés : on peut changer la voix, un texte de carte ou le
jingle sans refilmer.

## Refilmer un plan

Il faut `DEMO_EMAIL` et `DEMO_PASSWORD` (compte de démonstration, jamais écrits dans le dépôt) :

```bash
cd tutos-video/partie-3
node ../../.claude/skills/tuto-video/scripts/connexion.js          # écrit state.json (ne pas versionner)
node chap.js CF                                                     # refile un seul plan, ex. « CF »
```

- Les durées de chaque plan viennent de `plan.json` (calculé par `monter.py spec.json --plan` à partir de la voix) :
  si la voix change, relancer `--plan`, puis refilmer les plans dont la longueur a changé (ou prolonger la dernière image avec `ffmpeg -vf tpad`).
- **Les données de démonstration ont été supprimées** (copie de la « Tarte au citron meringuée », fournées de test,
  brouillons). `chap.js` s'attend à `copie-id.txt` (identifiant d'une copie de la tarte de Julie, `8c2a2041…`, obtenue par
  « Dupliquer la recette ») : la recréer avant de refilmer. Les parties 1, 2 et 3 ne créent rien d'enregistré, sauf la
  partie 1 (brouillon « Le Saint-Honoré Traditionnel ») et la partie 3 (une fournée de test) — à supprimer ensuite.
- Avant tout nouveau tournage : **relire `references/pieges.md`** (attente de 12 s après un enregistrement, liste déroulante
  native non captée par la vidéo, boutons à icône, etc.).

## État des parties

| Partie | Vidéo | Durée | Remarques |
|---|---|---|---|
| 1 | `partie1-essentiel.mp4` | 2 min 17 | Phrase ajoutée par l'utilisateur (question « photo retravaillée avec l'IA ») : placement déduit de la durée, non transcrit |
| 2 | `partie2-taille.mp4` | 2 min 20 | Fin de l'audio remplacée (niveau sonore) ; dernière image du plan CH prolongée de 0,4 s |
| 3 | `partie3-etape.mp4` | 2 min 04 | Voix en 3 fichiers (phrases 1–11, 12–15 d'origine, 15–19 refaites) ; niveau des phrases 12+ baissé de 2 dB |
| 4 | `partie4-calendrier.mp4` | — | Ancienne chaîne (`partie-4-et-5-heritage/assemble4.py`) |
| 5 | `partie5-ajustement.mp4` | — | Idem ; voix patchée par `seg2/` |
| 6 | `partie6-verifier.mp4` | 1 min 49 | 2 phrases corrigées par DTW (`outil-recalage-phrases.py`) |
| 7 | `partie7-quantites.mp4` | 1 min 59 | Une phrase corrigée par DTW ; tournage sur l'étape « Pâte sucrée » |
| 8 | `partie8-ia.mp4` | 1 min 37 | Attente de l'IA coupée au montage (`P4.cut.json` régénéré à chaque tournage) |

## Décisions de l'utilisateur (1er décembre 2026)

- **Écrans de chapitre** : on garde ceux produits avec les vidéos (titre du chapitre sur le visuel de garde). L'utilisateur ne fournit pas de visuels dédiés ; s'il le fait plus tard, ils remplaceront `cards/chapN.png` (via `cartes.json`) puis on remonte avec `produire.sh`.
- **Pages de garde des parties 1 et 2** : on garde les 4 points ; le dernier frôle le logo, c'est accepté.
- **Validation** : les 8 parties sont validées ; le compte de démonstration a été nettoyé.

## Limites connues

- **Les sons n'ont pas été écoutés** par l'outil de production (aucun moyen de transcrire l'audio) : seuls les niveaux et le calage image/voix ont été contrôlés.
- Les fichiers mp3 bruts d'ElevenLabs ne sont pas archivés : `seg/` contient la voix finale, phrase par phrase.
- Parties 4 et 5 : la chaîne d'origine n'a pas été migrée vers la compétence ; `partie-4-et-5-heritage/` est un instantané de travail, non nettoyé.

---

# Série « Import d'une recette » (7 parties, 1er décembre 2026)

Même chaîne que la série « Création / modification d'une recette » (voix Victoria / ElevenLabs, tournage Playwright sur `dev.jepatisse.com`, montage ffmpeg, jingle).
Une partie 8 (« Rédiger avec l'IA ») était prévue puis **supprimée** : les boutons d'IA sont déjà montrés dans chaque partie.

- **Scripts de voix et plans** : `docs/tutos/import/partie-0N-*.md`.
- **Sources** : `tutos-video/import-N/` (`cartes.json`, `spec.json`, `plan.json`, `chap.js`, `seg-flac/` voix, `clips/` plans filmés) ; `import-commun/` (sources de démonstration).
- **Vidéos** : `tutos-video/videos/import{1..7}-*.mp4` — **non versionnées** (dossier ignoré par git) ; régénérables sans refilmer, voir « Remonter une partie » ci-dessous.

| Partie | Vidéo | Durée |
|---|---|---|
| 1 | `import1-texte-et-pdf.mp4` | 2 min 11 |
| 2 | `import2-photos.mp4` | 1 min 54 |
| 3 | `import3-relecture-essentiel.mp4` | 2 min 04 |
| 4 | `import4-taille-et-ustensiles.mp4` | 2 min 01 |
| 5 | `import5-etapes.mp4` | 1 min 50 |
| 6 | `import6-calendrier-et-ajustement.mp4` | 1 min 49 |
| 7 | `import7-verifier-et-creer.mp4` | 1 min 58 |

## Sources de démonstration (`import-commun/`)

Recette de référence : « Tarte au citron meringuée » de Julie. `sources/` : double page de livre (HTML), PDF (texte seul, puis PDF illustré à 3 pages),
`tarte-texte.txt` (texte à coller). `photos/` : `cahier-page-1.jpg` / `cahier-page-2.jpg` (cahier manuscrit photographié, version retenue) et les autres versions (livre, manuscrit régulier).
Scripts : `photographier.py` / `photographier_sale.py` (effet « photo de téléphone »), `manuscrit.py` / `manuscrit_v2.py` (pages manuscrites, police Caveat OFL), `pdf*.js`, `rendre*.js`.

## Remonter une partie sans refilmer

```bash
cd tutos-video/import-3
for f in seg-flac/*.flac; do ffmpeg -v error -y -i "$f" "seg/$(basename "${f%.flac}").wav"; done   # la voix est archivée en FLAC
node ../../.claude/skills/tuto-video/scripts/cartes.js cartes.json cards
python3 ../../.claude/skills/tuto-video/scripts/monter.py spec.json
```

Les parties 1 et 3 à 7 enchaînent des plans filmés ; l'attente de l'IA est coupée au montage (`couper_attente.py`, fichiers `*.cut.json`).

## Points d'attention de la production

- **Imports de démonstration** : le tournage utilise des imports déjà créés sur le compte de Julie (n° 238, 239, 244, 245, 246). Les plans des parties 3 à 6 reposent sur l'import n° 244 : ne pas le convertir en recette.
- **Recette réelle créée** (partie 7) : « Tarte au citron meringuée », brouillon privé, `10fd160a-f011-4cbf-9451-6350dabbc52d` (issue de l'import n° 238). La scène de création a été filmée sur l'import n° 239, jusqu'au survol de « Confirmer » (sans cliquer) ; la coupe vers l'éditeur est un montage.
- **À nettoyer sur le compte de Julie** : la recette ci-dessus et les imports de test et de tournage « Tarte au citron meringuée » (n° 234 à 246 et ceux des tournages, environ 16).
- **Sons non écoutés** par l'outil de production : prononciations, rythme et niveau du jingle (plus faible que la voix) restent à vérifier à l'écoute.

## Vidéos finales hors de git (01/12/2026)

Les vidéos finales (`videos/`, 15 fichiers, ≈ 87 Mo) ne sont plus suivies par git : elles alourdissaient la PR. Elles se régénèrent à partir des sources
versionnées (voix en FLAC, plans filmés dans `clips/`, cartes) — `produire.sh N` pour la série « Création », la procédure « Remonter une partie sans refilmer » ci-dessus
pour la série « Import ». Les plans filmés (`clips/*.mp4`, ≈ 100 Mo) restent versionnés : ce sont les sources qui évitent de refilmer.
**L'historique de la branche contient encore les anciennes versions** des vidéos ; seule une réécriture d'historique les en retirerait.

## Versions avec zooms (03/12/2026)

Chaque tutoriel monté (séries « Création » : parties 1, 2, 3, 6, 7, 8 ; « Import » : parties 1 à 7) a une version `<nom>-zoom.mp4` à côté de l'original
(`videos/`, non versionné), qui **n'est jamais modifié**. Même voix, mêmes plans, mêmes durées : seule l'image est recadrée quand l'action se concentre sur
une partie de l'écran (jamais au-delà de ×1,6, un cadrage fixe par plan, glissement doux de 1,2 s entre deux cadrages).
Méthode et règles : `.claude/skills/tuto-video/SKILL.md`, « Étape 6 bis ». Par dossier : `zoom.json` (corrections de cadrage), `spec_zoom.json` (montage) ;
`clips_zoom/` et les `.wav` sont régénérables et ignorés.

```bash
python3 .claude/skills/tuto-video/scripts/zoom.py tutos-video/import-3          # écrit clips_zoom/ et spec_zoom.json
cd tutos-video/import-3 && python3 ../../.claude/skills/tuto-video/scripts/monter.py spec_zoom.json   # → ../videos/<nom>-zoom.mp4
```

Corrigés à la main (`zoom.json`) : la détection centre le cadre sur la zone qui bouge et coupait le bord droit des éditeurs (colonne recentrée, x = 389) ;
les plans qui changent de page (carnet, fiche, fournée) repassent plein écran au lieu d'hériter du cadrage précédent ; `import-2` n'a aucun zoom
(plans sur toute la largeur) : sa version zoom est visuellement identique à l'original. Partie « 4 et 5 » héritée : non traitée (pas de `spec.json`).
