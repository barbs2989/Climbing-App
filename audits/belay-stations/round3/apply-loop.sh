#!/bin/bash
# Apply every combined round-3 batch (apply/r3-*.json without a .done marker) under the DB gate
# (~/dev/db-throttle/README.md): acquire, check before each batch; when the check says slow,
# release, wait 10 min, acquire again. A write failure (the apply script already backs off once
# and stops on a second) stops the loop. Gives up after 12 slow cycles (~2 h+) -> exit 4 (waiting-db).
cd "$(dirname "$0")/../../.."
NAME=38f891e5c9; slow=0
node ~/dev/db-throttle/dbslot.mjs acquire $NAME >/dev/null || exit 2
for f in audits/belay-stations/round3/apply/r3-*.json audits/belay-stations/round3/apply/web-*.json; do
  b=$(basename "$f" .json); [ -f "audits/belay-stations/round3/apply/$b.done" ] && continue
  until node ~/dev/db-throttle/dbslot.mjs check >/dev/null; do
    slow=$((slow+1)); [ $slow -gt 12 ] && { node ~/dev/db-throttle/dbslot.mjs release $NAME; echo "GAVE UP before $b: DB slow"; exit 4; }
    echo "$(date +%T) slow before $b; release + 10 min"; node ~/dev/db-throttle/dbslot.mjs release $NAME >/dev/null; sleep 600
    node ~/dev/db-throttle/dbslot.mjs acquire $NAME >/dev/null || exit 2
  done
  node scripts/oneoff/apply-belay-stations.mjs "$f" --apply > "audits/belay-stations/round3/apply/$b.log" 2>&1 || { echo "FAILED $b"; tail -3 "audits/belay-stations/round3/apply/$b.log"; node ~/dev/db-throttle/dbslot.mjs release $NAME; exit 1; }
  touch "audits/belay-stations/round3/apply/$b.done"; echo "$(date +%T) $b: $(grep -m1 'to fill' audits/belay-stations/round3/apply/$b.log) | $(tail -1 audits/belay-stations/round3/apply/$b.log)"
done
node ~/dev/db-throttle/dbslot.mjs release $NAME >/dev/null; echo ALL-DONE
