#!/bin/bash
cd "$(dirname "$0")"
OLD=$(cat copie-id.txt)
node del.js 2>&1 | tail -2
NEW=$(node dup2.js 2>&1 | grep -oE 'id=[0-9a-f-]{36}' | head -1 | cut -d= -f2)
echo "NOUVELLE COPIE: $NEW"
[ -z "$NEW" ] && exit 1
sed -i "s/$OLD/$NEW/g" gA.js gB2.js gC.js gD1.js reset.js dbg6.js
echo "$NEW" > copie-id.txt
node gA.js 2>&1 | tail -2
node dbg6.js 2>&1 | sed -n 1,3p
node gB2.js 2>&1 | grep -E "^B[12] \{" 
node gC.js 2>&1 | tail -2
node gD1.js 2>&1 | tail -2
echo FIN
