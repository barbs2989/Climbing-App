# Alpine vs trad: the area-by-area audit (2026-12-17)

Owner note: "They're still confusion about the difference between Alpine and TRAD routes, do a full audit and research again of both to get the right discipline."

**Rule applied** (unchanged, from `research-data/trad-alpine-2026-11-11/RULE.md`): trad is a crag day (about an hour or less on foot, back at the base); alpine is a mountain day (summit or ridge finish, glacier/snow/bivy or a long backcountry approach). A commitment grade, length or elevation alone does not make a route alpine. Sport or top rope only when a page states it.

**Census (read-only, 2026-12-17):** 4,325 alpine and 80,508 trad primaries. 3,318 alpine routes sit on areas typed crag (e.g. all of Valdez's roadside crags, Worthington Glacier walls), and 1,323 trad rows list alpine. 0413/0418 had only looked at trad rows with a signal; nobody had judged the alpine side, and only ~1% of trad rows carry approach text.

**Method:** 1,269 areas (4,164 routes) chosen by the five signals in `packets.mjs` (alpine with no mountain signal; alpine beside trad; trad beside alpine; trad listing alpine; trad of 6+ pitches in a mountain-named area), researched in 106 batches of 12 areas by Sonnet agents against `research-data/alpine-vs-trad-2026-12-17/BRIEF.md`. Verdicts are in `out/NNN.json`; inputs in `in/`.

**Write gate (`apply.mjs`):** verdict differs from the label, area confidence high or medium, at least two opened pages listed, and sport/top-rope only at high confidence. Everything else is held, not guessed: 389 unsure, 705 low-confidence, 415 with fewer than two sources. Held rows keep their label.

**Result:** 703 routes re-filed (rollback JSON beside the batches): 379 alpine to trad, 286 trad to alpine, 23 alpine to sport, 14 alpine to top rope, 1 trad to sport. The `disciplines` list was rewritten with the primary first. `audit:mountaineering-rule` still passes.

**Re-running:** `node audits/alpine-vs-trad/census.mjs census.json`, `node audits/alpine-vs-trad/packets.mjs census.json outdir`, then `node audits/alpine-vs-trad/apply.mjs <out dir> [--write]` (already-applied ids are skipped via the rollback files).
