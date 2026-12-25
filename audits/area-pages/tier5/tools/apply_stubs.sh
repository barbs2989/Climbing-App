#!/bin/bash
# apply_stubs.sh <batch file>...: replace placeholder blurbs, then fill other empty fields, under one database slot.
cd "$(dirname "$0")/../../../.." || exit 1
S=$HOME/dev/db-throttle/dbslot.mjs
tmp=$(mktemp -d) || exit 1
node $S acquire area-rock-apply || exit 1
for f in "$@"; do
  echo "== $f"
  node audits/area-pages/tier5/tools/stub_filter.mjs "$f" "$tmp/$(basename "$f")" || continue
  node scripts/enrich/area-page-apply.mjs --from "$tmp/$(basename "$f")" --overwrite
  grep -qE '"(approach|approach_min|parking_note|rock|aspect|season_months)"' "$f" && node scripts/enrich/area-page-apply.mjs --from "$f"
done
node $S release area-rock-apply
