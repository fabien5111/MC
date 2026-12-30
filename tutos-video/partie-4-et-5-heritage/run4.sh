#!/bin/bash
cd "$(dirname "$0")"
node chap3.js C4a 2>&1 | tail -6
node chap3.js C4b 2>&1 | tail -6
echo FIN4
