#!/bin/bash
# Round 5: a REVIEWED draft -> checks (pre.sh) -> batches/ -> live-guard -> apply (1 write a second). DB slot must be held.
# Usage (repo root): bash audits/pitch-gap/go.sh b501 b502
cd "$(dirname "$0")/../.." || exit 1
D=audits/pitch-gap
for b in "$@"; do
  bash $D/pre.sh $b || { echo "$b NOT applied (checks)"; continue; }
  node $D/live-guard.mjs $D/batches/$b.json | tail -n +1 | cut -c1-200
  bash $D/apply-one.sh $b || exit $?
done
