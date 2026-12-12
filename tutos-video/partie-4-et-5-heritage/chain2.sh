#!/bin/bash
cd "$(dirname "$0")"
node del.js 2>&1 | tail -2
NEW=$(node dup2.js 2>&1 | grep -oE 'id=[0-9a-f-]{36}' | head -1 | cut -d= -f2)
echo "NOUVELLE COPIE: $NEW"; [ -z "$NEW" ] && exit 1
echo "$NEW" > copie-id.txt
node chap.js all 2>&1 | tail -20
sed -i "s/[0-9a-f]\{8\}-[0-9a-f]\{4\}-[0-9a-f]\{4\}-[0-9a-f]\{4\}-[0-9a-f]\{12\}/$NEW/" dbg6.js
node dbg6.js 2>&1 | sed -n 1,3p
echo FIN
