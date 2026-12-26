#!/bin/bash
# Apply the NAMED reviewed batches only (apply-all.sh applies every file in batches/, drafted or not: an unreviewed
# draft was partly applied that way on 2026-12-26). Agents draft into drafts/; move a file to batches/ once reviewed.
# Usage (repo root, DB slot held): bash audits/pitch-gap/apply-one.sh b457 b458
cd "$(dirname "$0")/../.." || exit 1
D=audits/pitch-gap
for b in "$@"; do
  grep -qx "$b" $D/applied.txt && { echo "$b already applied"; continue; }
  if ! node ~/dev/db-throttle/dbslot.mjs check; then echo "STOP before $b: DB gate says slow"; exit 2; fi
  echo "=== $b $(date +%H:%M:%S)"
  if node scripts/enrich-approach-rappel-bivy.mjs --from "$D/batches/$b.json" --pace 1000 > $D/logs/$b.log 2>&1; then
    echo "$b" >> $D/applied.txt
    grep -c "verified" $D/logs/$b.log | sed "s/^/  verified lines: /"; grep -ci "refus" $D/logs/$b.log | sed "s/^/  refused: /"
  else
    echo "STOP: $b exited non-zero; see $D/logs/$b.log"; tail -5 $D/logs/$b.log; exit 1
  fi
done
