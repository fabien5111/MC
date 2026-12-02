#!/bin/bash
# Remet la fournée n° 232 (macarons) « en cours », toutes les étapes cochées, avec deux notes (étape 1, ingrédient) : point de départ de la partie 9.
V=/tmp/claude-0/-home-user-MC/95061908-8c52-55d0-a30f-9d1a5169d55a/scratchpad/v
cd $V && node login.js >/dev/null && A=$(node -e 'console.log(require("./tok.json").anon)') && T=$(node -e 'console.log(require("./tok.json").tok)')
H=(-H "apikey: $A" -H "Authorization: Bearer $T" -H "Content-Type: application/json")
R=https://auth.jepatisse.com/rest/v1
curl -s -o /dev/null -w "fournée %{http_code} " -X PATCH "$R/batches?id=eq.232" "${H[@]}" -d '{"status":"planifiee","date_fin":null,"refaisable":false,"commentaire_global":null}'
curl -s -o /dev/null -w "étapes %{http_code} " -X PATCH "$R/batch_steps?batch_id=eq.232" "${H[@]}" -d '{"done":true,"commentaire":null}'
curl -s -o /dev/null -w "note %{http_code} " -X PATCH "$R/batch_steps?id=eq.568" "${H[@]}" -d '{"commentaire":"Coques un peu craquelées : baisser le four."}'
curl -s -o /dev/null -w "ingrédients %{http_code} " -X PATCH "$R/batch_ingredients?batch_id=eq.232" "${H[@]}" -d '{"commentaire":null,"real_quantity":null}'
curl -s -o /dev/null -w "photos %{http_code}\n" -X DELETE "$R/batch_photos?batch_id=eq.232" "${H[@]}"
