#!/bin/bash
# Apply round-3 batches in order under the DB gate; stop on any failure or an unhealthy DB.
#   bash audits/belay-stations/round3/apply-range.sh r3-001 r3-002 ...
# Each batch's output goes to apply/<b>.log; a batch with a .done marker is skipped.
cd "$(dirname "$0")/../../.."
for b in "$@"; do
  [ -f "audits/belay-stations/round3/apply/$b.done" ] && continue
  node ~/dev/db-throttle/dbslot.mjs check || { echo "DB unhealthy before $b; stopping"; exit 3; }
  node scripts/oneoff/apply-belay-stations.mjs "audits/belay-stations/round3/apply/$b.json" --apply > "audits/belay-stations/round3/apply/$b.log" 2>&1 || { echo "FAILED $b"; tail -3 "audits/belay-stations/round3/apply/$b.log"; exit 1; }
  touch "audits/belay-stations/round3/apply/$b.done"; echo "$b: $(tail -1 audits/belay-stations/round3/apply/$b.log)"
done
