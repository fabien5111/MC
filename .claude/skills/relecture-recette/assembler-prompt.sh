#!/usr/bin/env bash
# Assemble le prompt de la revue MOF (compétence relecture-recette, étape 5).
# Usage : assembler-prompt.sh <CLÉ> <transcription.json> [précisions] > prompt.txt
# Tout vient des sections de SKILL.md, du ticket et du JSON : rien n'est
# recopié à la main (un espace réservé oublié a privé une revue de sa recette).
set -euo pipefail
CLE="$1"; JSON="$2"; PRECISIONS="${3:-}"
ICI="$(cd "$(dirname "$0")" && pwd)"
RACINE="$(cd "$ICI/../../.." && pwd)"
S="$ICI/SKILL.md"
python3 -c 'import json,sys; json.load(open(sys.argv[1]))' "$JSON"
awk '/^## REVUE MOF/{f=1;next} f' "$S"
echo
echo "Règles du format de l'application, que la recette doit respecter :"
awk '/^## RÈGLES DU FORMAT/{f=1;next} /^## REVUE MOF/{f=0} f' "$S"
if [ -n "$PRECISIONS" ]; then echo "Consigne de l'utilisateur : $PRECISIONS"; echo; fi
echo "Texte d'origine du ticket :"
(cd "$RACINE" && node scripts/jira.mjs lire "$CLE" --commentaires 0) | awk '/── Description ──/{f=1;next} f'
echo
echo "Voici la recette transcrite à relire :"
cat "$JSON"
echo
echo "Réponds uniquement par la revue puis le bloc json, sans utiliser d'outil."
