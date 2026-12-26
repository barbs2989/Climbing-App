#!/bin/bash
# Round 5: the mechanical checks on reviewed drafts, then move each into batches/. Prints only problems and totals.
# Usage (repo root): bash audits/pitch-gap/pre.sh b501 b502      (exit 1 and nothing moved for a batch that fails)
cd "$(dirname "$0")/../.." || exit 1
D=audits/pitch-gap; rc=0
for b in "$@"; do
  f=$D/drafts/$b.json
  [ -f "$f" ] || { echo "$b: no draft"; rc=1; continue; }
  node $D/scan-sources.mjs $f > /tmp/pre.$$ 2>&1 || { echo "$b scan-sources:"; tail -8 /tmp/pre.$$; rc=1; continue; }
  node $D/validate.mjs $f > /tmp/pre.$$ 2>&1 || { echo "$b validate:"; tail -8 /tmp/pre.$$; rc=1; continue; }
  npm run -s audit:copied-prose -- $f > /tmp/pre.$$ 2>&1 || { echo "$b copied-prose:"; tail -8 /tmp/pre.$$; rc=1; continue; }
  node $D/check-facts.mjs $f | grep -q "starts None but" && { echo "$b: a None line that mentions a rappel"; rc=1; continue; }
  node $D/check-facts.mjs $f | grep -q "all-caps" && { echo "$b: all-caps word (the apply refuses it)"; node $D/check-facts.mjs $f | grep all-caps; rc=1; continue; }
  echo "$b check-facts: $(node $D/check-facts.mjs $f | tail -n +2 | tr '\n' ';' | cut -c1-900)"
  echo "$b stored-diff: $(node $D/stored-diff.mjs $f 2>&1 | tail -n +2 | tr '\n' ';' | cut -c1-400)"
  node -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1]));const e=Object.entries(d).filter(([k])=>k!=="skip_reasons").map(x=>x[1]);console.log(process.argv[2]+": entries",e.length,"tables",e.filter(x=>x.pitch_detail).length,"pitches",e.reduce((a,x)=>a+(x.pitch_detail||[]).length,0),"rap tables",e.filter(x=>x.rappel_detail).length,"set.rappels",e.filter(x=>x.set&&x.set.rappels).length,"set.descent",e.filter(x=>x.set&&x.set.descent_text).length,"skips",Object.keys(d.skip_reasons||{}).length)' $f $b
  mv $f $D/batches/$b.json
done
rm -f /tmp/pre.$$; exit $rc
