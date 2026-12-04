#!/bin/bash
# Remet la fournée n° 232 (macarons) sans case cochée : étapes, ingrédients, sous-étapes.
V=/tmp/claude-0/-home-user-MC/95061908-8c52-55d0-a30f-9d1a5169d55a/scratchpad/v
cd $V && node login.js >/dev/null && A=$(node -e 'console.log(require("./tok.json").anon)') && T=$(node -e 'console.log(require("./tok.json").tok)')
H=(-H "apikey: $A" -H "Authorization: Bearer $T" -H "Content-Type: application/json")
R=https://auth.jepatisse.com/rest/v1

curl -s -o /dev/null -w "étapes %{http_code} " -X PATCH "$R/batch_steps?batch_id=eq.232" "${H[@]}" -d '{"done":false,"done_at":null,"commentaire":null,"ecart_produit_g":null}'
curl -s -o /dev/null -w "ingrédients %{http_code} " -X PATCH "$R/batch_ingredients?batch_id=eq.232" "${H[@]}" -d '{"done":false,"commentaire":null,"real_quantity":null}'
curl -s -o /dev/null -w "photos %{http_code}\n" -X DELETE "$R/batch_photos?batch_id=eq.232" "${H[@]}"
curl -s -o /dev/null -w "sous-étapes %{http_code}\n" -X PATCH "$R/batch_substeps?batch_step_id=in.(568,569)" "${H[@]}" -d '{"done":false,"commentaire":null}'
