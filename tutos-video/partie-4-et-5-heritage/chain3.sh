#!/bin/bash
cd "$(dirname "$0")"
node del.js 2>&1 | tail -2
NEW=$(node dup2.js 2>&1 | grep -oE 'id=[0-9a-f-]{36}' | head -1 | cut -d= -f2)
echo "NOUVELLE COPIE: $NEW"; [ -z "$NEW" ] && exit 1
echo "$NEW" > copie-id.txt
sleep 8
node addstep.js 2>&1 | grep -v "^\s*at " | head -8
echo FIN
