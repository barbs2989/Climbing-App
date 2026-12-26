#!/bin/bash
# Apply every descent-line batch (descent/batches/d*.json) not yet in descent/applied.txt: dbslot check first,
# 1000 ms between writes, stop on the first failure. Usage (repo root, DB slot held): bash audits/pitch-gap/descent/apply.sh
cd "$(dirname "$0")/../../.." || exit 1
D=audits/pitch-gap/descent
touch $D/applied.txt; mkdir -p audits/pitch-gap/logs
for f in $D/batches/d*.json; do
  b=$(basename "$f" .json)
  grep -qx "$b" $D/applied.txt && continue
  if ! node ~/dev/db-throttle/dbslot.mjs check; then echo "STOP before $b: DB gate says slow"; exit 2; fi
  echo "=== $b $(date +%H:%M:%S)"
  if node scripts/enrich-approach-rappel-bivy.mjs --from "$f" --pace 1000 > audits/pitch-gap/logs/$b.log 2>&1; then
    echo "$b" >> $D/applied.txt
    grep -c "verified" audits/pitch-gap/logs/$b.log | sed "s/^/  verified lines: /"
  else
    echo "STOP: $b exited non-zero; see audits/pitch-gap/logs/$b.log"; tail -5 audits/pitch-gap/logs/$b.log; exit 1
  fi
done
echo "ALL APPLIED"
