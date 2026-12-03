#!/bin/bash
# Remet les fournées de tournage dans leur état d'origine : tarte (n° 234) jour, « déjà réalisée », sous-étapes, liste de courses ; macarons (n° 232) ordre du jour et date de début.
V=/tmp/claude-0/-home-user-MC/95061908-8c52-55d0-a30f-9d1a5169d55a/scratchpad/v
cd $V && node login.js >/dev/null && A=$(node -e 'console.log(require("./tok.json").anon)') && T=$(node -e 'console.log(require("./tok.json").tok)')
H=(-H "apikey: $A" -H "Authorization: Bearer $T" -H "Content-Type: application/json")
R=https://auth.jepatisse.com/rest/v1
curl -s -o /dev/null -w "étapes %{http_code} " -X PATCH "$R/batch_steps?batch_id=eq.234" "${H[@]}" -d '{"day_offset":0,"done":false,"fait_en_amont":false}'
curl -s -o /dev/null -w "sous-étapes %{http_code} " -X PATCH "$R/batch_substeps?batch_step_id=in.(572,573)" "${H[@]}" -d '{"excluded_when_done":true}'
curl -s -o /dev/null -w "ingrédients %{http_code} " -X PATCH "$R/batch_ingredients?batch_id=eq.234" "${H[@]}" -d '{"excluded_when_done":true}'
curl -s -o /dev/null -w "ordre %{http_code} " -X PATCH "$R/batch_steps?batch_id=eq.232&title=eq.Coques%20en%20meringue%20fran%C3%A7aise" "${H[@]}" -d '{"day_order_index":0}'
curl -s -o /dev/null -w "ordre2 %{http_code} " -X PATCH "$R/batch_steps?batch_id=eq.232&title=eq.Ganache%20%C3%A0%20la%20pistache" "${H[@]}" -d '{"day_order_index":1}'
curl -s -o /dev/null -w "début %{http_code} " -X PATCH "$R/batches?id=in.(232,234)" "${H[@]}" -d '{"date_debut":null}'
curl -s -o /dev/null -w "listes %{http_code}\n" -X DELETE "$R/shopping_lists?name=eq.Tarte%20au%20chocolat" "${H[@]}"
curl -s "$R/batch_steps?batch_id=eq.234&select=title,day_offset,base_day_offset,done,fait_en_amont" "${H[@]}"; echo
