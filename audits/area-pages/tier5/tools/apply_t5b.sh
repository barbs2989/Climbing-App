#!/bin/bash
# apply_t5b.sh wNNNN...: apply tier-5 batches under one database slot.
cd "$(dirname "$0")/../../../.." || exit 1
S=$HOME/dev/db-throttle/dbslot.mjs
node $S acquire area-rock-apply || exit 1
for g in "$@"; do for f in audits/area-pages/tier5/batch-$g-*.json; do echo "== $f"; node scripts/enrich/area-page-apply.mjs --from "$f"; done; done
node $S release area-rock-apply
