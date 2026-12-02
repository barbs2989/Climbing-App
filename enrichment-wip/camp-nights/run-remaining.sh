#!/bin/bash
# Applies the camp-nights batches not yet written, paced, with the DB-slot health check between files.
# Run from the repo root AFTER `node ~/dev/db-throttle/dbslot.mjs acquire <id>` prints GRANTED:
#   bash enrichment-wip/camp-nights/run-remaining.sh <slot-id>
# A batch is skipped when its rollback file exists (it was written). On a slow check it releases,
# waits 10 min, re-acquires; after 12 slow checks in a row it stops (exit 4).
ID=${1:?slot id}
D=enrichment-wip/camp-nights
SLOT="node $HOME/dev/db-throttle/dbslot.mjs"
FILES="$(for i in $(seq -w 1 30); do echo $D/output/b$i.json; done) $(for i in 1 2 3 4 5 6; do echo $D/fix-output/f$i.json; done)"
for f in $FILES; do
  ls "${f%.json}".rollback-*.json >/dev/null 2>&1 && continue
  fails=0
  until $SLOT check; do
    fails=$((fails+1)); echo "BACKOFF $fails before $f $(date +%H:%M)"
    [ $fails -ge 12 ] && { echo "GIVING UP: db slow for 2h"; $SLOT release "$ID"; exit 4; }
    $SLOT release "$ID" >/dev/null; sleep 600; $SLOT acquire "$ID" | tail -1
  done
  echo "=== $f"
  node scripts/oneoff/apply-camp-nights.mjs "$f" --write || { echo "WRITE FAILED $f"; $SLOT release "$ID"; exit 2; }
  sleep 5
  node scripts/oneoff/apply-camp-nights.mjs "$f" --verify; echo "verify exit $?"
done
$SLOT release "$ID"
echo ALL DONE
