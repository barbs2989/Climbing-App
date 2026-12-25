# Region area pages — About text (started 2026-11-26)

## Why
Census of the nightly static snapshot (`<pages>/states/index.json` + parts; `tools/census.js`), 2026-11-26:
67,528 areas. Every crag/peak tier from 20+ climbs is nearly described (tiers 10/20/30 passes), but **all
11,282 `area_type='region'` rows had no `blurb`** — Joshua Tree, Red River Gorge, Yosemite, Squamish… — because
`area-page-inputs.mjs` / `area-page-next-batch.mjs` read only `area_type in (crag,peak,wall)`.
A region page renders `blurb` (`showAbout`, src/components/AreaPage.tsx); its facts / Getting there / season
strip are formation-only, so a region needs only `blurb`.

## How
- Inputs: `node tools/build-regions.js MIN MAX out.json` over a downloaded snapshot (no DB). Stats are the
  subtree's own climbs by discipline and whole-grade bucket; `biggest_sub_areas` are its children.
- Brief: `tools/region-brief.md`. Batches of 6, busiest first: `batch-rNNN.json` (r001 = the 6 busiest).
- Apply: `scripts/enrich/area-page-apply.mjs --from <batch> --dry`, then for real, inside a dbslot.
- Verify: re-read `blurb` for every written id.

## Tier 50-99 climbs (started 2026-12-09)
- Census of the 2026-12-09 snapshot: 9,887 regions still without a blurb (104 of them >=100 = the 102 skips + 2 held, both WRITTEN 2026-12-25 from re-sourced pages: `batch-r1544-held-two.json`);
  50-99: 1,251 · 20-49: 2,573 · 10-19: 2,084 · 5-9: 1,681 · 1-4: 1,978 · 0: 216.
- Snapshot: download `<pages>/states/index.json` + its parts into `tools/snap/` (git-ignored, 43 MB).
- Inputs: `node tools/build-regions.cjs 50 99 t50.json`, split 6 per batch busiest first = r250-r458 (job tmp `inr/`).
- Research: Sonnet agents, 3 batches each, 8 at a time, same prompt as r129-r249 plus the initialism rule; brief
  gained "Lessons from the write runs".
- Then per batch: `INR=<inr> node tools/lint-batches.cjs`, read self-flagged sentences, `tools/precheck-regions.mjs`
  BEFORE any write run, apply with tools/apply-regions.sh, verify.
- RESEARCH COMPLETE 2026-12-10 00:40: all 209 batches reviewed, 905 written, 346 skipped (= all 1,251). Fix scripts
  `tools/fix-tier50-w*.cjs` record each cut. Extra skip types this tier: travel/visitor blogs and guides, magazine hiking
  articles, news stories about new routes, gym/guide-business pages, classics lists, both pages about the parent.
- Apply: r250-r405 ALL DONE 2026-12-10 00:35 (156 batches, 0 refused; log job-tmp t50-apply1.log). r406-r458 ALL DONE
  2026-12-10 00:45 (t50-apply2.log). Totals 905 written, 0 refused. Then `node tools/verify-regions.mjs 250 458` through dbslot.
- VERIFIED 2026-12-16: 904 of 905 live. nc_stone_mountain differs only because another session (2026-12-15, not on this machine)
  appended an "Online access check ... Source: <url>" paragraph to 13 big-name region blurbs; left in place, flagged to the owner.
  PR #4429 MERGED 2026-12-16 (c99a14f19).

## Tier 20-49 climbs (started 2026-12-16, branch `area-pages-regions-tier20`)
- Inputs: `node tools/build-regions.cjs 20 49 t20.json` (same 2026-12-09 snapshot) = 2,573 regions, split 6 per batch = r459-r887
  (job tmp `inr/`). Prompts per triple: job tmp `prompts/pNNN.txt` (prompt-v3 with the numbers swapped).
- Research: Sonnet agents, 3 batches each, 8 at a time. Same review, lint, precheck, apply, verify steps as tier 50-99.
- RESEARCH COMPLETE 2026-12-16: all 429 batches r459-r887 reviewed, 1031 written, 1542 skipped (= 2573). Fix scripts
  `tools/fix-tier20-w*.cjs` record each cut. Lower tiers skip far more: most of these regions are small boulder or crag
  sub-areas with only their own Mountain Project page. co_grenadiers_the (r868) skipped because SummitPost would not load
  for the copy check.
- Apply: ALL DONE 2026-12-16 21:47 (429 batches; logs job tmp t20-apply1.log, t20-apply2.log after a low-memory kill at r482):
  983 written, 48 unchanged, 0 refused. VERIFIED: 983 of 1,031 match live. The 48 that differ are all az_ ids whose blurb another
  session had already filled after the 12-09 snapshot with one-line stat summaries ("An Arizona area with 35 listed sport
  routes ..."); apply never overwrites, so ours were kept out. Re-apply those batches with --overwrite only if the owner wants
  the researched text instead (ids: job tmp verify-t20.txt).

## Tier 10-19 climbs (started 2026-12-23, branch `area-pages-regions-tier10`)
- Snapshot REFRESHED 2026-12-23 (tools/snap, generatedAt 1797522547110) so regions other sessions filled since 12-09 drop out.
- Inputs: `node tools/build-regions.cjs 10 19 t10.json` = 1,986 regions, split 6 per batch = r888-r1218 (job 5a7dd218 tmp `inr/`,
  split + prompts by job tmp `split.cjs`; prompts `prompts/pNNN.txt` = the p885 prompt with paths swapped; agents are told to read them).
- Research: Sonnet agents, 3 batches each, 8 at a time. Same review, lint, precheck, apply, verify steps as tier 20-49.
- Research + review COMPLETE 2026-12-23: all 331 batches r888-r1218 = 711 written, 1,275 skipped (yield ~36%). Full lint clean,
  every batch prechecked to 0 hits. Reviewer cuts are recorded in `tools/fix-tier10-w*.cjs` (w1-w67; never re-run one).
  Extra skip rules used this tier: a seasonal closure covering half the year or more; private land "tolerated"/permission/waiver;
  a source whose coordinates disagree with ours; a name that is an initialism (TMI, TWA, OSHA: the SHOUTS check refuses it);
  blurbs that fall under 60 words once approach/gear advice is cut.
- DB write ALL DONE 2026-12-24 13:44 (331 batches; the 12-23 run died almost at once, and the 12-24 one was killed for low memory
  while queued at r1179, then resumed from its done file). VERIFIED: 711 of 711 match live, 0 differ.
  Two refusals (ca_d_half_dome, wa_monte_cristo_group) were a temporary Wikipedia fetch failure and went in on a retry. SummitPost
  answers this machine 403, so those two were copy-checked against their Wikipedia pages only.
- Tier 5-9 climbs (r1219-r1487): see its own section below.
- Owner decisions (both DONE by the peer session, commit 75f4143fd, which reports the owner's yes came to it directly):
  48 AZ stat blurbs overwritten, 13 "Online access check" paragraphs removed.

## Tier 5-9 climbs (2026-12-23..24, branch `area-pages-regions-tier5`)
- Inputs: `node tools/build-regions.cjs 5 9` = 1,609 regions, 6 per batch = r1219-r1487 (job 701ea9cb tmp `inr/`, prompts `prompts/`).
- Research + review COMPLETE 2026-12-24: all 269 batches = 360 written, 1,249 skipped (yield ~22%). Full lint clean, every batch
  prechecked to 0 hits. Reviewer cuts are in `tools/fix-tier5-w*.cjs` (w1-w38; never re-run one). Same skip rules as tier 10-19,
  plus: climbing banned or permission revoked (or_crater_lake_bouldering, wi_gibraltar_rock, tx_fortress_cliff_area, Wilkeson);
  a KAYA-only source (wa_lower_gold_bar_boulders).
- DB write ALL DONE 2026-12-24 14:10 (one run, slot area-pages-regions-t5, started after tier 10-19 logged ALL DONE): 360 written,
  0 refused. VERIFIED: 360 of 360 match live, 0 differ.
- Flags for the owner (not acted on): ut_red_butte_canyon may be a closed research area; coordinates look wrong for
  va_jaybird_spur, co_watson_park_creek, ca_old_county, tn_trash_garden_area; ca_lonely_stones may merge two clusters;
  wy_loop_road_granite and wy_louis_lake_loop_granite look like duplicates; nc_hanging_rock_state_park's blurb is short.
- Flag follow-up 2026-12-24 (branch `area-pages-flag-fixes`, SQL + before-values in `flag-fixes/`), all applied live:
  Lander WY: `Louis Lake Loop Granite` was a copy of `Loop Road Granite` (its page lists all 4 crags, 12 climbs); South
  Source + Tombstone moved back, Loop Road Granite given its page coordinate, the emptied copy deleted (guarded).
  Old County CA: region held its parent West Shore's coordinate; set to its boulders' (North Shore).
  Blue Hole Falls TN: 17 rows held "best guess" coordinates 70-90 km west of the falls; set to the falls (36.43362,-82.07639).
  No change needed: Jaybird Spur and Watson Park Creek (ours were right; the agents matched other places), Red Butte
  Canyon (crags are at the canyon mouth; no access text allowed anyway). Both CA/TN regions could now get a blurb.
- Regions with 1-4 climbs: see below.

## Tier 1-4 climbs (started 2026-12-24, branch `area-pages-regions-tier1`)
- Census (12-23 snapshot): 1,978 regions without a blurb. SHORTLIST of 778 = real places (parks, canyons, peaks, broad regions);
  the other 1,200 (single boulders, walls, corners of one crag, deep sub-areas, buildering) were NOT researched.
- Batches r1488-r1523 = the first 216 of the shortlist, shallowest breadcrumb first: 41 written. Yield fell from 25% to 6%, so the
  other 562 were cut to 115 hand-picked named ranges, parks, peaks and crags = r1524-r1543: 45 written (39%). The remaining 447 were
  NOT researched. Totals: 331 researched, 86 written, 245 skipped. Sonnet agents, 3 batches each.
- Reviewer cuts: `tools/fix-tier1-w*.cjs` (never re-run one). Same skip rules as 5-9, plus mostly-private land.
- PINS FIXED live 2026-12-24 (owner's go; script + before-values in `flag-fixes/`): Tam O'Shanter AZ (+ Burn Zone, Red Wall),
  Thompson Creek Trail AL (+ Journey, Will Robinson), Granite Creek Towers WY (+ Snafflehound, Whistlepig). Cause: Mountain Project gives a
  page without coordinates a per-state placeholder point, and the import kept it. A child with only a placeholder took its parent's pin.
- The 12-23 census (all read since, next bullet): exact points shared by areas in 4+ different parts of a state = 74 points, 535 areas in the 12-23 snapshot (candidates to
  read, not proof). On the three points above alone: Eagletail Mountains ×2, Fool's Gold Wall, Hinterland, Top of the World, Waugh Wall (AZ);
  Ship Rock, Sipsey Picnic Area, Home Crag Boulders (AL); Beef Trail Towers, Brindle Falls, T-Rex Boulders (WY).
- ALL 535 CANDIDATES READ 2026-12-24 (owner said yes): 326 changed, 200 already right, 9 fixed earlier. Plan with a reason per area:
  flag-fixes/plan-2026-12-24-placeholder-pins-all.json, run by flag-fixes/apply-placeholder-pins-all.mjs, undo in records/undo/placeholder-pins-all-*.
  The cause: a page with no pin shows its nearest PARENT that has one, up to the whole state; parents were later re-pinned and our copy kept the old
  point. The whole page tree with coordinates is local (~/dev/mp-data/_mp/_tree), so compare against that, not the web.
  `coords_approx` = true marks every pin that is a landmark, a road distance or a wide parent's pin (the area page then says so).
  Cleared, cannot be placed: wi_bank_buildering, al_home_crag_boulders_a_k_a_sherriff_boulders, ct_lemon_boulder.
  Coyote Rocks (Vedauwoo): two published pins 9.6 km apart, nothing independent settles it; left in place, marked approximate.
- PARENT PINS 2026-12-24 (owner said yes): 37 parents pinned at an average that fell outside their own contents moved to the page's pin or the
  federal name (flag-fixes/plan-2026-12-24-parent-pins.json; undo records/undo/parent-pins-*). Every averaged parent (2,950) was tested with
  tools/census-averaged-parents.cjs. The rest are genuinely wide regions, or their page and contents disagree: left alone.
- FAR PINS 2026-12-24 (owner said yes): the 47 inner areas pinned >50 km from tightly grouped siblings (tools/census-far-children.cjs) all read.
  34 moved, 1 cleared (ky_parking_lot), 12 were right. Where the NEIGHBOURS were wrong instead they were fixed too (19 areas, plus vt_red_light_district):
  flag-fixes/plan-2026-12-24-far-pins.json. Then 16 group pins those had dragged off: plan-2026-12-24-far-pins-parents.json. Undo: records/undo/far-pins-*.
  Right as they are, do not "fix": the 4 Mooner's Hollow boulders (St. Francois State Park) in mo_em_closed; their siblings are at Lost Hill Lake.
- REGION PINS 2026-12-25 (owner said ok): the 204 inner areas on a wide region's or state's pin all read (9 were already fixed by FAR PINS, 195 left):
  176 moved, 3 cleared (ct_beach_rock, nm_leopold_s_needle, ok_quarry_the), 3 kept but marked approximate (co_shambala, tn_southern_weight_loss_center,
  tx_back_country_boulders), 13 already right. 4 wrong neighbours fixed as well (al_winter_wall, nb_second_tier, ok_little_wedge,
  nt_mt_sir_james_macbrien_peak), and 24 group pins. Plans: flag-fixes/plan-2026-12-25-region-pins.json and -parents.json; undo records/undo/region-pins-*;
  tools/evidence-region-pins.cjs gathers the evidence. Bluefield Boulders (62 areas) is at the East River Mountain overlook on the WV line, ~74 km from
  the Southwest Virginia pin it held.
- SETTLED 2026-12-25: ky_the_oasis and its 7 pinned areas now sit on the west edge of Mammoth Cave NP (37.243,-86.28), marked approximate. It is private land whose exact spot is shared only with coalition members: do not try to pin it closer. Parking Lot: pinned the same way later that day. (`flag-fixes/apply-oasis-pin.mjs`)
- FIXED 2026-12-25: ky_pilot_rock was pinned about 39 km off; now on its summit (36.92101,-87.28636), with its four faces. (`flag-fixes/apply-pilot-rock-pin.mjs`)
- REGION PINS were written in two runs (the database slowed after 50 rows), so there are two area undo files: the 08-02 one lists all 186 rows and undoes
  everything by itself; the 08-28 one repeats the last 136. All 186 were read back against the plan afterwards.
- 2026-12-24: co_eldorado_canyon_state_park and co_beige_tube_area_the_narrows put back to our text (someone had added access text /
  a named source; no ledger row says who). Undo file: rollbacks/rollback-two-restore-2026-12-24.json.
- DB write DONE 2026-12-24: 86 written, VERIFIED 86 of 86 live. Three SummitPost-sourced entries were first refused as unread: SummitPost
  refuses the checker's browser user agent but serves plain curl, so save the page (htmlToText) and pass `review.source_texts`.
- apply-regions.sh now REQUIRES `SLOT=<own name>`: a hard-coded name made two sessions share, and release, one slot.
- NEXT: nothing queued. Only the 447 + ~1,200 minor places are left, expected yield well under 10%.

## Second look at the 102 skipped regions of 100+ climbs (2026-12-25, branch `area-pages-last-gaps`)
- 44 written = r1545-r1548, applied and VERIFIED 44 of 44 live. They had failed on fetching or on the two-page rule; the page itself plus its biggest sub-areas' pages load
  with plain curl. Three (az_main_boulders, az_icecapades, az_upper_sullivan_s) hold a one-line automatic count, not researched text. The other 55 stay blank ON PURPOSE:
  closed or permission-only climbing, wrappers round another region, or a page that says nothing about the place. Do not retry them.
- These rest on one site plus our own counts, so the 8-word check was not enough: each sentence was also compared with the pages by shared
  content words, and about 30 that tracked a page's sentence were rewritten. Do the same for any batch with a single source site.
- ky_parking_lot now has the same approximate point as The Oasis (`flag-fixes/apply-oasis-parking-lot-pin.mjs`).

## Status
- **FINISHED 2026-12-02 23:00.** All 178 batches of the combined run applied (third run r184–r249 logged ALL DONE 22:33, 0 refused). Verify 1 249: 1,390 of 1,392 live; the 2 that differ are the HELD ids (ma_western_ma, or_central_oregon_bouldering). nh_wm_franconia_notch (r097) still repeated a source clause after the first reword; reworded again, prechecked clean, applied and verified. Next tier: regions under 100 climbs (~9,800), untouched.
- Tier >=100 climbs: 1,494 regions = r001–r249 (inputs rebuilt by `tools/build-regions.cjs 100 1000000000`,
  split 6 per batch in route_count order; the job tmp copy is gone with the job).
- Research: COMPLETE 2026-11-26 16:45 — all 249 batches reviewed: 1,392 written, 102 skipped (= all 1,494 regions; full lint clean except the known false positive "Raptor Ridge" in r205). Skips are: no page of the region's own, only the parent's page, closed to climbing (access), wrapper holding one other input region, buildering. The 17 fetch-outage skips were redone (redo/) and merged back. Review rules that grew in waves r129+ are in the agent prompts: scope parent/sub-area/article facts to their place; drop a claim when a page and our stats disagree (style mix, grade concentration, boulder vs crag); no land status ("on national parkland"); no "biggest/busiest/major/quiet" from our counts; sub-area names in natural order ("The Wash", never "Wash, The"); no agent framing or advice. r001–r006 applied 2026-11-26 13:19 (36/36 written, 0 refused) and verified live (`tools/verify-regions.mjs 1 6`).
- REDO DONE: the 17 r123–r126 skips caused by a WebFetch outage (~13:40 2026-11-26) were redone and merged. Old note: every `_skipped`
  entry in r123–r126 whose reason says "fetch tool refused", "only search snippets" or "only one page could be
  fetched" is a tool failure, not a judgement — re-research those once fetching works (list them with
  `grep -h -A20 _skipped batch-r12[3-6].json`).
- Skip rule settled: a region whose only pages are about ONE minority sub-area is skipped (Southern WV); one whose
  pages cover several sub-areas, or a sub-area holding most of its climbs, is kept (Highway 38, SD Desert/Culp).
- Review step per batch: `node tools/lint-batches.cjs batch-rNNN.json`, then read every sentence the agent says
  it is unsure of and cut it (fix scripts `tools/fix-wave1.cjs`, `tools/fix-wave2.cjs` record each cut).
- STOPPED AGAIN 2026-12-02 ~18:30 (low memory, while QUEUED, no slot held): restart run reached r183; 112 of 178 done, 0 refusals. RESTART: `DONE=audits/area-pages/regions/reapply.done LOG=<log> bash audits/area-pages/regions/tools/apply-regions.sh $(seq -f "%03g" 184 249)`, then verify 1 249.
- (older) STOPPED 2026-12-02 ~13:20 (Claude Code killed the driver for low system memory while it sat QUEUED, holding no slot): 71 of 178 batches done = all 57 re-apply batches + r129–r142 (list: `audits/area-pages/regions/reapply.done`). Refusals: only co_flatirons (already live) + the 2 HELD ids. RESTART from the worktree root: `DONE=audits/area-pages/regions/reapply.done LOG=<log> bash audits/area-pages/regions/tools/apply-regions.sh $(seq -f "%03g" 143 249)`, then verify 1 249.
- DB writes NEXT (started 2026-12-02 08:55): ONE combined run = the 57 re-apply batches (reapply-list) + r129–r249 (all 640 prechecked clean): `DONE=$CLAUDE_JOB_DIR/tmp/reapply.done LOG=$CLAUDE_JOB_DIR/tmp/apply2.log bash audits/area-pages/regions/tools/apply-regions.sh <reapply batches> $(seq -f "%03g" 129 249)`. When it logs ALL DONE: grep ✗ (expect only the 2 HELD ids), then `node audits/area-pages/regions/tools/verify-regions.mjs 1 249` — expected differ = the 2 held ids + any new refusal.
- REAPPLY LIST: the r001–r128 run refused 80 entries (ids in $CLAUDE_JOB_DIR/tmp/refused-ids.txt; 72 copy-check runs, 5 SHOUTS = initialisms like SEKI/PSOM, 2 unreadable sources, rest since clean). Reworded 2026-12-02 (agents + hand): precheck now clean for 78 of 80. HELD then, WRITTEN 2026-12-25 (r1544): ma_western_ma (r045) and or_central_oregon_bouldering (r067) — their source sites (climbgneiss.org, bendmagazine.com) refuse this machine, so the copy check cannot run; re-try or re-source, never --unchecked-ok blind. Two initialisms (PSOM, AFPA) were dropped from sub-area lists rather than guessed; re-check with `node audits/area-pages/regions/tools/precheck-regions.mjs --ids <file> --out hits.json <batches>` (same checks as apply, no DB), then re-run apply on their batches (apply writes only empty columns).
- DB writes: r001–r007 APPLIED + verified live 2026-11-26 16:19 (41/41, 0 refused). r008–r011 applied 18:34 (22 written, 2 refused → REAPPLY LIST). r008–r128 run FINISHED 2026-11-27 02:04; verified 2026-12-02: 672 of 752 match live, the 80 that differ are exactly the refusals. (apply-regions.sh restarted 15:3x, DONE=$CLAUDE_JOB_DIR/tmp/regions.done; it backs off 10 min when the DB is slow). Earlier note: the chained driver was killed by Claude Code for low system memory (2026-11-26 ~14:20) while still queued, before any write. Restart from the worktree root: `DONE=<file listing 001..006> LOG=<log> bash audits/area-pages/regions/tools/apply-regions.sh $(seq -f "%03g" 7 128)`, then grep the log for ✗, reword, re-apply, and `node audits/area-pages/regions/tools/verify-regions.mjs 7 128`. Lint with INR=<input dir> also checks coverage.
