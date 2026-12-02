#!/bin/bash
# check5.sh N: JSON parse + access/rock/catalog checks for tier-5 batch wN
T=/Users/nathanbarber/.claude/jobs/d56fff32/tmp
D=/Users/nathanbarber/dev/Climbing-App/.claude/worktrees/area-rock-fixes/audits/area-pages/tier5
i=$(printf %02d "$1")
for f in $D/batch-w$i-*.json; do python3 -c "import json,sys;json.load(open(sys.argv[1]))" "$f" && echo "json ok $f"; done
python3 $T/scan_access5.py $D "$1" "$1"; python3 $T/rock_clash5.py $D "$1" "$1"; python3 $T/fix_catalog5.py $D
