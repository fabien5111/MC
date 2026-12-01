#!/bin/bash
cd "$(dirname "$0")"
node chap3.js all 2>&1 | tail -30
echo FIN3
