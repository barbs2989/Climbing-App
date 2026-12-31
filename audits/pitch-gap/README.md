# Pitch and rappel gap audit (owner note, 2026-11-26)

> "Some of our routes don't have the number of pitches. Once someone edits it or if I add it through our research,
> and the route gets 2 pitches or more, does route breakdown, and rappels sections get added automatically? Audit and
> review. Also many climbs don't have the details for every pitch. Audit where the route says x number of pitches,
> and the route breakdown doesn't show all the info for every pitch and fill in the gap. Same for rappels."

## 1. Do the sections appear by themselves? Yes, nothing is stored that could go stale

ROUTE BREAKDOWN and RAPPELS are not flags on the row. The route page decides on every render from the route as it
stands (`pitchCountOf`, `lib/fieldScope.js` `scopeCtx`, `gapPitches`, `rappelsAreNone`, `multiPitchByLength`). So the
moment a route carries 2+ pitches, both sections are drawn: full when there is data, otherwise a headed
"help fill this in" section with a pencil. Each path to a count was traced:

| How the count arrives | Where it lands | Sections appear |
|---|---|---|
| Research / pipeline write (`enrich:apply`, `fill-pitches-from-mp.mjs`) | `routes.pitches` / `pitch_detail` | on the next page open (the page fetches the full row) |
| A climber's edit, once approved (`approve_field_contribution`) | `contributions` row, status approved | yes: the route memo overlays approved `pitchCount` onto `pitches` (`routeForDetail`'s `M` map) and approved `pitchDetail` onto the table |
| A climber typing the count in the edit sheet | the sheet's own `scopeCtx(route, cat, pitchCount)` | the sheet offers the pitch table and rappel editors as soon as 2+ is typed |
| No count, but the climb is longer than a rope reaches (#3998) | nothing stored | both sections, with "about N pitches" |

Exempt by design: bouldering, scrambles and walk-ups (never roped), and RAPPELS on a route that states a walk-off.
`scripts/oneoff/audit-multipitch-sections.mjs` renders the real page server-side and includes a synthetic pass that
takes single-pitch trad/sport/aid rows, gives them 3 pitches (or a 2-entry pitch list with the count still 0, or a
600 ft length) and asserts both sections appear. No change was needed.

## 2. Census: where the stored count is more than the page describes (2026-11-26, `census.mjs`)

9,893 routes store 2+ pitches; 9,881 are roped.

| discipline | routes | fewer pitches described than stored | no breakdown at all | rappel descent, no station table |
|---|---|---|---|---|
| trad | 5,667 | 5,621 | 5,617 | 207 |
| sport | 1,577 | 1,562 | 1,560 | 70 |
| ice | 1,538 | 1,532 | 1,527 | 186 |
| alpine | 838 | 608 | 511 | 243 |
| mixed | 166 | 165 | 165 | 21 |
| aid | 93 | 93 | 92 | 1 |

Thin entries (notes under 40 characters with no length or anchor) are rare: 17 routes.
8,893 roped multi-pitch routes say nothing about how you get down, so no rappel claim can be checked there.

## 3. Filling the gap: from text we hold, in our own words

Sources: the Mountain Project route descriptions already saved on disk from the licensed crawl (owner holds a licence,
2026-10-29), 12,457 routes. A route is worked only when its saved description goes pitch by pitch (P1, P2... or
"pitch 1"): **977 gap routes** (`worklist.json`, `build-worklist.mjs`). Sonnet agents turn each into a pitch table
under `BRIEF.md`; a rappel table is written only where the text lists the stations in order.

Every batch passes, before it is applied:
- `npm run audit:copied-prose`: no 8-word run shared with the saved text (the first two batches failed on 94 strings
  and were rewritten; the check is now part of the brief);
- `validate.mjs`: area and source match the context file, no low-confidence route, no source named in the notes
  ("the text", a book, "the party"...), no route grade copied onto every pitch, no overwrite of a stored table without
  the replace flag;
- a reviewer pass that removed what the text does not state: inferred crux flags, a midpoint picked from a stated range,
  "estimated" lengths, a length whose unit was assumed, one lead split three ways to reach the stored count, and two
  routes that are unfinished projects.

Stored counts the text contradicts are reported in each route's `review.other_findings`, never changed in bulk (a
mechanical fingerprint does not authorise a bulk fix).

## 4. What is left

`remainder.json`: 8,662 gap routes with no pitch-by-pitch text on disk. 8,048 of them have a Mountain Project page that
was never saved; 1,064 have a saved description that does not go pitch by pitch. Fetching those pages is the next step
(the existing licensed crawler); then run `build-worklist.mjs` again and continue the batches.

## Apply log

`apply-all.sh` (enrich:apply `--pace 1000`, one batch at a time, `dbslot check` before each): 2026-11-26 06:17-06:41
b001-b038, stopped once when the DB gate read 1.9 s, resumed after the back-off; 08:08-08:14 b039-b049. **All 893 routes
written and verified on re-read** (`applied.txt`, `logs/`, rollbacks in `audits/route-breakdown/rollback-17957*.json`).
Three notes were refused by the apply's own source rule (an organisation named, and "Beckey" inside a route name),
reworded and re-applied; `scan-sources.mjs` now runs that rule over a batch first.

Rappel tables: 43 written, then 2 not applied (40 m stations need two ropes; owner ruling 2026-11-26 that RAPPELS
describes one rope, carried by PR #4033's session, which is rewriting 17 already-applied tables for one rope).

Afterwards `scripts/oneoff/audit-multipitch-sections.mjs --ids=<the 893>`: every route renders, shows ROUTE BREAKDOWN
and RAPPELS as headed sections, and the synthetic "a route that gains pitches gains both sections" pass holds. Its
empty-section regex expected a pencil glyph the no-emoji rule removed, so it flagged every empty section on every
route; fixed to accept the icon.

## 4. Round 2 (2026-12-17): the crawled pages

The 6,984 Mountain Project pages the first session left crawling finished (6,869 saved, 107 skipped, 8 failed).
`mptext.py` was rebuilt, `census.mjs` rerun (22,105 routes, 21,002 with a gap; the catalog has grown since round 1) and
`build-worklist.mjs` found **8,098** routes whose saved text goes pitch by pitch: `lists/b050.txt` .. `b454.txt`, 20 per
batch, ranked classic > guide stars > MP stars. Same brief, same checks, same apply path (`apply.sh` order:
`scan-sources.mjs`, `validate.mjs`, `enrich-approach-rappel-bivy.mjs --pace 1000`, re-read). Applied batches are in
`applied.txt`; the yield is about 90% of routes per batch.

Rules added in round 2, after reading the first batches: an agent may not renumber or shift pitches so the count
matches the stored count (2 routes whose numbering had been shifted were dropped before applying); a terse
grade-and-bolts listing is a skip, never a "medium"-confidence write (2 such routes dropped from b078). Stored-count
disagreements stay in `review.other_findings`.

To resume: rerun `node audits/pitch-gap/census.mjs` and `build-worklist.mjs` (already-filled routes drop out), write new
lists from the first batch number not in `applied.txt`'s successor, and continue as in section 3.

### Round 2 end state (2026-12-17, paused by the owner)

Batches b050-b448 are applied and re-read live (about 6,700 routes got a pitch table; rappel tables only where the text
listed every station in order, about 60). Batches b449-b454 are drafted, validated and sit in `batches/` but are NOT
applied (b449 may have been cut off mid-write when the run was paused; re-applying it is safe: `apply.sh` sets
`replace_pitch_detail` and checks `stored-diff.mjs` first). Unapplied first drafts that failed the quality rules are in
`rejected/` (b230, b231, b241, b285; b285 was redone and applied). The database gate (`dbslot.mjs check`) tripped about
a dozen times under other sessions' load; each time the run released the slot, waited 10 minutes and re-acquired.

To finish: acquire the slot, then `apply.sh b449 b450 b451 b452 b453 b454` (the helper scripts live in the job's tmp dir;
the steps are in section 3: scan-sources, validate, `enrich-approach-rappel-bivy.mjs --from batches/bNNN.json --pace 1000`).

### Round 2 finished, round 3 lined up (2026-12-25)

**b449-b454 are applied**: 90 routes (Wyoming and Yukon), each re-read after its write. Round 2 is complete. Before
applying, every line was read and every stated grade, length and bolt count was checked against the saved text. Changed:
two rappel tables removed (West Face, Lewis/Direen Variation: 38, 38 and 44 m drops, more than one rope reaches; South
Gully: the two rappels belong to an optional continuation, the descent itself is a downclimb), South Buttress's rappel
notes kept to one 70 m rope, one inferred crux flag removed, four notes reworded.
`audit-multipitch-sections.mjs` still looked for a crag route's sections on Overview; crags have a Plan tab since #4238,
so it now reads Plan for every route. All 90 show ROUTE BREAKDOWN and RAPPELS.

**Round 3 is NOT started: 632 routes, `lists/b455.txt` .. `b486.txt`.** The trad crawl saved 5,656 more Mountain Project
pages after round 2's worklist was built. 765 of them mention a second pitch; 632 of those are roped routes with two or
more pitches, a table shorter than the count (all 632 have none), and text that names both pitch 1 and pitch 2. Mostly
trad: UT 135, CA 98, NV 97, CO 73, AZ 35. Their context files are already in `~/dev/mp-data/_mp/_pitchtext/ctx/`, so
there is no crawl, census or `build-worklist.mjs` to run. For each list: draft `batches/bNNN.json` with `BRIEF.md` (use
the current checkout's path for the copy check), run `scan-sources.mjs`, `validate.mjs` and `stored-diff.mjs`, read the
drafts, then `apply-all.sh` with the DB slot held (it applies every batch not in `applied.txt`).
Rappel tables: one rope only, nothing over 37 m (`npm run audit:rappel-one-rope`).

A drop of 31 or 32 m needs a 70 m rope, but `SINGLE_60_REACH` in `lib/rappels.js` is 32, so a table with every length
stored prints "one 60 m rope" for it. South Buttress therefore keeps its 32 m in the notes and not in `lengthM`.

The other gap routes have no pitch-by-pitch text on disk; each would need its own web research.

### Round 3, lists b455-b470 (2026-12-26)

Round 3 was split between two sessions working at once: this one took `b455`..`b470`, the session for the note item
"fill trip profile, rappels and climbing route sections" took `b471`..`b486` (its own PR).

**b455-b470 are applied and re-read live: 303 routes, 1,834 pitch entries, 14 rappel tables, 17 routes skipped**
(unfinished projects, grade-only listings, text written by someone who had not climbed the pitches, numbering that
restarts part-way). Every batch was read line by line before it was applied; changed in review:

- crux flags removed wherever the text never says "crux" or a draft flagged more than one pitch (about 30 routes);
- several pitches the text describes together are one entry ("4-6"), never split into invented per-pitch notes;
- rappel tables removed where the rappel is only an optional alternative to a walk-off, or where a second rope or
  tag line may be needed; a table with a 31-35 m drop says in its notes that a 70 m rope is needed;
- joke grades, a person's name, an invented un-numbered "pitch 5" and a pitch summarised second-hand were taken out.

`validate.mjs` flags "every pitch carries the route grade" as a copied grade; ca_velveeta's text really does grade all
three pitches 5.10a, so that one was applied with the check read by hand.

**What went wrong once, and the fix.** `apply-all.sh` applies every file in `batches/` not in `applied.txt`. A drafting
agent's file landed in `batches/` while b455 was being applied, so 14 routes of b456 were written before they had been
reviewed. They had passed the validator and the copy check; the batch was then reviewed in full, one optional-rappel
table was removed from the live row, and the rest applied. Since then agents write to `drafts/` (git-ignored) and
`apply-one.sh bNNN` applies only the batches it is given. Use that, not `apply-all.sh`, while anything is drafting.

### Round 4, lists b487-b500 (2026-12-26)

After round 3 the census (`census.mjs`, rerun) shows 22,127 roped multi-pitch routes, 14,173 of them with fewer
pitches described than stored. Of the 12,190 not yet in any list, 5,328 have saved text and 6,862 have none. The saved
text was searched again with a wider test than `build-worklist.mjs` uses: 68 routes match the standard test (pages
saved since the last worklist) and 193 more describe their pitches as "pitch one / pitch two" or in running prose
("the first pitch ... the next pitch ... the last pitch", at least two such markers, 400+ characters, no table yet).
Those 261 are `lists/b487.txt` .. `b500.txt`, with context files beside the others. The brief for them adds: write a
route only when it is clear which pitch each passage describes.

The other ~5,000 routes with saved text do not describe their pitches one by one, and ~6,900 have no saved text at
all: for those the on-disk sources are dry, and each would need its own web research.
### Round 3, second half: lists b471-b486, with the descent lines filled in the same pass (2026-12-26)

Owner note: "Fill out the missing trip profile section on routes, rappels, and climbing route sections at once ... add
all at once per route." Two sessions split round 3: the route-breakdown session took b455-b470 (pitch and rappel tables),
this one b471-b486 and, for every round 3 route, the two descent fields the same saved text answers.

- `BRIEF-all-sections.md` is `BRIEF.md` plus an addendum: besides the pitch table and (rarely) a rappel table, a batch
  entry may carry `"set": { "rappels", "descent_text" }`, written only where the row's own value is blank. One rope only:
  a descent the text says needs two ropes (or that has a stated drop over 35 m) gets the fixed sentence from
  `audits/rappel-section-gap/`; a walk-off gets a line starting "None."; anything the text leaves unsure gets nothing.
- Agents draft into `drafts/`; a file is moved into `batches/` only after review (`apply-all.sh` applies everything there).
- `check-facts.mjs` (new): every pitch or rappel length, bolt count and grade must be findable in the saved text; no
  station over 35 m, a 31-35 m one names a 70 m rope; no two-rope wording; the `set` lines only on blank fields, their
  numbers in the text, a "None" line reading as no-rappel to `rappelsAreNone`.
- `live-guard.mjs` (new): the context files are a snapshot, so before each apply the live rows are re-read (service key)
  and anything the row has gained since is taken out of the batch. It held back one pitch table and one descent note.
- `validate.mjs` accepts a route whose text grades every pitch at the route grade when the batch says so
  (`review.every_pitch_graded_in_text`).

**b471-b486: 296 of 312 routes written and re-read** (NM, NV, NY, UT, NH, WY and a few others): 291 pitch tables, 7 rappel
tables, 139 `rappels` lines (42 "None", 54 the fixed two-rope sentence, 43 a one-rope descent) and 97 descent notes.
Taken out in review: tables an agent renumbered because the text's labels repeat, pitches the writer did not climb,
grade-only listings, a 23-climb crag link-up, a rappel table with an unstated length, descent notes that only point at
another route, and rappel lines where the text is unsure one rope reaches. The reasons are in each batch's
`skip_reasons` and `review.changed`.

**Descent lines for b455-b470 (`descent/`): 145 of 320 routes written and re-read**: 137 `rappels` lines (61 "None", 25 the
fixed sentence, 51 a one-rope descent) and 111 descent notes; `descent/BRIEF.md`, batches `descent/batches/d455.json` ..
`d469.json` (two lists each), `descent/apply.sh`. The other 175 texts say nothing usable about getting down. One stored
line was corrected, not just filled: Thin Ice (`d463x.json`) said a single rope does not reach, while its text gives
35 m rappels on one 70 m rope.

`npm run audit:rappel-one-rope` afterwards: none of the 441 routes written here is among its findings (it lists 214
older rows, which are not from this job).

Trip profile: only 12 of the 312 routes are alpine, and their texts give an approach time at most (no distance or
height for a named point), so nothing could be written to a trip profile from this source.

### Round 4 results: lists b487-b500 applied (2026-12-26)

All 14 lists were drafted (one agent per list, two at a time), reviewed line by line and applied with `apply-one.sh`
at one write a second. Re-read afterwards against the batch files: **193 routes, 745 pitch entries, 5 rappel tables,
0 mismatches.** 68 of the 261 listed routes were skipped or dropped, each with its reason in the batch's
`skip_reasons` (or, for the ones dropped at review, in the list below).

The review was stricter than in round 3, because these texts are prose and not numbered lists. A route was dropped
when:

- the table would not be a continuous run from pitch 1, or its numbering rested on an assumption or an offset;
- fewer than half of the stored pitches could be written;
- the writer had not climbed the pitches, or the upper pitches no longer exist (`nh_achille_s_heel`, rockfall);
- the first pitches only point at another route (`co_sheryl_s_peryl`, `wa_e_the_velvet_pumpkin_toadlet`).

Kept on purpose: variations whose own pitches are all described (for example `nv_bourbon_hangover`, labelled 3-6).
`ca_mean_streak` was applied and then set back to no table (2 of 5 pitches was not enough to show). A crux flag
stayed only where the text uses the word for one pitch; three were removed at review. An optional scramble written as
a third pitch was removed from `md_sign_wall_hawk_s_aerie_d_route`.

Rappel tables (one rope only, stations as the text lists them): `tn_5_the_wasteland_circus_circus` (70 m rope noted),
`me_story_of_o`, `ak_right_side_walls_catch_of_fire`, `on_bancroft_eagle_s_nest_migizi_wazoson`,
`az_south_end_area_summer_adventure`. No table where the text hints at a second rope, gives no stations, or offers
the rappel only as an alternative to walking off.

Where a text disagrees with what is stored (a grade, a pitch count, a descent line) nothing stored was changed; the
disagreement is in that route's `review.other_findings` in the batch file. Worth a look: `ut_promised_land_cold_hard_cache`
(pitch 2 is given 5.13b, the route is stored 5.12a), and `ab_golf_course_wall_house_mountain_lower`, which may be the
same climb as `ab_northwest_low_wall_house_mountain` under a different grade (not written, not merged).

**What is left.** (WRONG, corrected in round 6 below: 618 routes with usable text had never been listed.) The saved text is now used up: every route whose saved page describes its pitches one by one has
been through a list. About 5,000 gap routes have saved text that never divides the climb into pitches, and about
6,900 have no saved text. Each of those needs its own research (a guidebook or a published page per route), which is
the `route-research` job and not this pipeline.
### Descent lines for round 4 (2026-12-26)

**Lists b487-b500: 96 of 261 routes written and re-read** (`descent/batches/d487.json` ..
`d499.json`): 86 `rappels` lines and 69 descent notes, same brief, same checks; none is among `audit:rappel-one-rope`'s
findings. With that, every route in rounds 3 and 4 has had its saved text read for all three sections.

Stored values the texts contradict were reported, never changed (apart from Thin Ice): they are in each batch's
`review.other_findings`. Two worth a reader's look: Poon Limp or Eat Crust (`ut_devil_s_castle_poon_limp_or_eat_crust`)
stores a walk-off while its text gives three rappels on one 60 m rope, and The Seventh Rifle
(`bc_north_howser_tower_the_seventh_rifle`) stores rappel lines that leave out the text's four 60 m rappels.

What is left for these sections is what section "Round 4" says: the remaining gap routes either have saved text that
does not go pitch by pitch, or no saved text at all, so each would need its own web research.


### Round 5: every saved text read, not keyword-matched (2026-12-26)

Rounds 1-4 picked their routes with keyword tests ("P2", "pitch 2", "second pitch", "first pitch ... next pitch").
The census after round 4 (`census.mjs`): 22,133 routes with 2+ pitches, 13,897 roped ones with fewer pitches described
than stored, 11,929 of them in no list yet. Two things were tried for those.

**Web research, route by route: tried, 1 route in 16, stopped.** Lists `w001`/`w002` (the 16 top-ranked classics;
`BRIEF-web.md`, `build-web-worklist.mjs`, `web-ctx.mjs`): one agent per 8 routes searched for a page that describes the
pitches. 1 table came of it (`ca_sons_of_yesterday`; plus descent lines for `co_childhood_s_end`). The pages that hold
pitch-by-pitch text for the rest either refuse a scripted read (SummitPost, theCrag, the Red River guide: HTTP 403) or
do not exist. What the same agents reported instead: several of those classics DO describe their pitches in the saved
text, in ways the keyword tests missed ("Pitch #1:", "P-1", "1)", "climb to the tree and belay, then ...").

**So every saved text that mentions a pitch, belay or anchor is read by an agent** (`BRIEF-r5.md`). Of the 11,929:
4,670 have saved text; 3,274 of those mention a pitch, belay or anchor (the other 1,396 cannot divide a climb and are
left out); they are `lists/b501.txt` .. `b627.txt`, 25 per list (`build-list-ctx.mjs`, ranked: wider keyword hit, then
classic, guide stars, stars, most pitches). 6,177 more have a Mountain Project page that was never saved: the licensed
paced crawl (`~/dev/pitchgap-crawl/crawl-r5.mjs`, 5 s a page) is saving them, and they follow as later lists.

Each list goes: a drafting agent (`BRIEF.md` + the all-sections addendum + `BRIEF-r5.md`, so the pitch table, the
`rappels` line and the descent note are filled in one pass) -> an independent reviewing agent that checks every line
against the text and edits the draft (`REVIEW.md`) -> `go.sh`: `pre.sh` (source scan, `validate.mjs`, the copy check,
`check-facts.mjs`; an all-caps word or a "None" line that mentions a rappel stops the batch), `live-guard.mjs`,
`apply-one.sh` at one write a second, re-read. `show.mjs` prints a draft for reading; `tally.mjs` totals a range.

What the reviewers take out, list after list: a table whose belays are the drafter's reading of prose, a pitch the
writer did not climb, leads that are an optional approach or another route's start, a route numbered from part-way up
a wall, link-ups, crux flags the text does not give to one pitch (the most common edit), a single-rope descent line
where the text does not show one rope reaches, a "None" walk-off line beside a normal rappel, a two-rope sentence
resting on a retreat option. A stated 31-35 m drop names the 70 m rope it takes. Stored grades, lengths and pitch
counts the texts contradict are in each entry's `review.other_findings`; nothing stored was changed for them.

**Second part (same day): b537-b576, then the crawled pages, b628-b684.** 97 more lists applied (`node
audits/pitch-gap/tally.mjs b537 b689`): 1,534 pitch tables (5,337 pitch entries), 25 rappel tables, 644 `rappels`
lines and 611 descent notes, over 1,736 routes; 688 routes read and skipped. The saved-text lists thin out fast after
b576 (tier 3: a pitch word, no numbering), so `b577`..`b627` are left for last. The crawled pages are far richer:
about 21 tables per 25 routes. As the crawl saves pages, `mptext.py` re-extracts the text, the new routes are ranked
(tiers 1-2 only: numbered pitches, or belays named in order) and `build-list-ctx.mjs` makes the next lists
(`b628`..`b689` from the first 1,500 pages, `b690`..`b729` from the next 1,200).

The agents' standing task is now two files, `AGENT-draft.md` and `AGENT-review.md`, so each one gets the whole rule
set. What this part added to it, each from a line a reviewer or the last read before `go.sh` took out:

- A `rappels` line or rappel table needs the rope reach FROM THE TEXT: a rope length ("one 60 m rope", "a single
  rope") or a stated drop of 30 m / 100 ft or less. "Rappel the route" with neither gets nothing.
- No line or table for a rappel that reaches only with rope stretch or "only barely" (on a 60 m or a 70 m rope), one
  off an anchor the text calls doubtful, a descent where a second rope is advised, or one described only part-way down.
- The fixed two-rope sentence only where the text says outright the descent needs two ropes: double ropes offered as a
  way to climb it, or listed in the gear, do not count.
- A descent note only where the text clearly gives it as this route's way down, first-hand: never a bare pointer to
  another route, and never from a writer who did not top out.
- A "None." line only where the text offers no rappel at all, even a short optional one, and says you walk or climb down.
- No table for a text with a "pitch 0", two numberings ("pitch 2 or 3"), little beyond bolt counts, or a writer who
  did not climb all of it. A route whose text says the feature is closed is skipped.
- When every pitch would carry the route's own grade, the per-pitch grades are left out.

`fix-b684.mjs` is a one-off: b684 was reviewed twice by mistake (a restart left two copies of the job running for a
few minutes), and the stricter read took out five descent lines the first had kept and corrected one table's notes.
The script cleared each line only where the row still held exactly what b684 wrote (`records-fix-b684-undo.json`);
`b684-second-review.json` is the stricter file, and the totals above are net of it.

**Third part (same day): b685, b690-b729.** 41 more lists applied (`node audits/pitch-gap/tally.mjs b685 b729`): 848 routes written, 816 pitch tables (2,325 pitch entries), 15 rappel tables, 259 rappels lines, 229 descent notes, 165 routes skipped. Lists b690-b729 came from crawl pages 1,500-2,700. The task files `AGENT-draft.md` and `AGENT-review.md` now hold the whole rule set, so an agent prompt is one line. Rules added on the way, all applied before writing: no rappels line where a longer rope is only recommended or preferred, where the rappel is only an alternative to walking off, where an anchor is reported removed, doubtful or is a shrub, where any drop has no stated length and no rope length is given, or where the text disagrees with itself about the number of rappels; a pitch the writer may have been off route on, or relays from someone else, comes out, and the table with it if what is left no longer starts at pitch 1. Not drafted: b577-b627 (thin saved texts) and b686-b689.

**Fourth part (same day): b730-b769.** 40 more lists applied (`node audits/pitch-gap/tally.mjs b730 b769`): 779 routes written, 759 pitch tables (1,507 pitch entries), 2 rappel tables, 148 rappels lines, 170 descent notes, 197 routes skipped. The lists came from crawl pages 2,700-3,900. `node audits/pitch-gap/sets.mjs bNNN` prints every rappels line, descent note, rappel table and doubt in a draft, and is read before each apply. Rules added on the way: no rappels line where the text does not say which anchor a rappel starts from, where "one rope" or "a single rope" comes with no length, where a pitch length stands in for a rope length, where a drop of 95 ft or more has no rope named or a pitch over 100 ft is rappelled on a 60 m rope, or where the stated drops fall more than about 5 m short of the stated pitch lengths; a rappel table whose stations are inferred comes out. b754 was held for ten minutes by a slow health check (1.8 s) and written after the database recovered. Lists b770-b799 (738 routes, crawl pages 3,900-4,900) were built then and are applied in the fifth part.

**Fifth part (same day): b770-b799.** 30 more lists applied (`node audits/pitch-gap/tally.mjs b770 b799`): 591 routes written, 580 pitch tables (1,138 pitch entries), 1 rappel table, 81 rappels lines, 88 descent notes, 145 routes skipped. The extra review rules now live in `AGENT-review-extra.md`, which each reviewer reads after `AGENT-review.md`. Rules added on the way: a rope length that sits only in a gear list does not support a rappels line; "should reach" is a hedge; an anchor is named in a line only if the text names it; one 60 m rope down a route of 29 m or more needs the number of rappels and their stations in the text; a rappel that covers only part of the way down is left out; a table with more pitches in the text than the stored count is skipped and reported, never written.

**Sixth part (same day): b800-b836.** The last 37 lists of the newly saved pages (`node audits/pitch-gap/tally.mjs b800 b836`): 731 routes written, 723 pitch tables (1,442 pitch entries), 4 rappel tables, 103 rappels lines, 114 descent notes, 166 routes skipped. The page fetch finished during this part (3,151 pages saved, 3,024 already on disk, 2 failed), so b836 is the end of the lists ranked as clear pitch-by-pitch text. Reviewers were also told: a rappel line comes out when its starting anchor or its stations are only implied or sit only in a gear list, and when a drop of 29 m or more is given with no rope length named. One line was written and cleared again the same hour (`vt_lost_in_the_forest`, two 30 m drops with no rope named); its batch file records it under `review.withdrawn`.

After b836 the leftover lists were tried. The four thin lists b686-b689 (`node audits/pitch-gap/tally.mjs b686 b689`) were worked the same way, with one more rule: a table whose pitch count differs from the stored count is left out together with that route's rappels and descent lines, since the page may describe a different climb. b577, the top-ranked list of the older single-keyword texts, gave no table that survived review (5 descent lines only), so b578-b627 are not worked: for pitch tables that text is dry. A sample spread across the single-keyword tier of the newly saved pages (b837) drafted 10 tables from 24 routes, so that tier is listed as b838-b863 and worked next.

**Seventh part (same day): b837-b863.** The single-keyword tier of the newly saved pages, 27 lists (`node audits/pitch-gap/tally.mjs b837 b863`): 226 routes written, 181 pitch tables (383 pitch entries), 2 rappel tables, 57 rappels lines, 65 descent notes, 429 routes skipped. Yield is about 7 tables a list and uneven (b841, b842 and b844 gave none; b856 gave 13), so a low list is not a reason to stop a tier. Database writes paused once for ten minutes at b857 when the gate reported slow reads, then resumed. The rules this tier added are at the end of `AGENT-review-extra.md`.

**Correction to the note above about b578-b627.** That note called the older single-keyword lists dry after one sample (b577). Two more samples say otherwise: b600 drafted 3 tables and b620 drafted 9. b577 is a list of long alpine classics whose pages summarise; it does not stand for the rest. b578-b627 are worked next as an eighth part.

**Eighth part (same day): b578-b627.** The older single-keyword lists, 50 lists, all applied (`node audits/pitch-gap/tally.mjs b578 b627`): 331 routes written, 232 pitch tables (511 pitch entries), 1 rappel table, 75 rappels lines, 106 descent notes, 882 routes skipped, 0 refused. b579 held nothing to write. Yield is about 5 tables a list, higher on the crag lists and near zero on the long alpine lists, which give only descent notes.

The database gate reported slow reads (1.5 to 2.3 s) several times through the afternoon. Each time writing stopped, the slot was released, and the next attempt waited ten to thirty minutes; reviewed drafts were kept in a tracked `ready/` folder meanwhile (now empty and removed). Everything was written in two clean runs once the gate read 350 to 470 ms.

Rules this part added, applied by hand after review: the fixed two-rope sentence also goes on a route whose text gives one rappel of 150 ft with no rope named; a pitch note never recommends soloing; a descent that opens with an ungraded downclimb keeps only its walking option; a table whose text calls its own line approximate comes out.

**Round 5 is finished.** Every list in `lists/` (b501-b863) is applied. What is left is what section "Round 4" says: gap routes whose saved text does not go pitch by pitch, or that have no saved text at all, each needing its own research.

### Round 6: the routes no list had ever held (2026-12-26)

Rounds 4 and 5 both said the saved text was used up. It was not. A fresh census found 2,958 gap routes that no list had
ever held, 2,242 of them with saved text. Of those, 618 say something about pitches or belays; they are lists b864-b888,
ranked so the texts with numbered pitches come first.

**Why part of them was missed.** About 466 Washington multi-pitch rows hold an OBJECT in `pitch_detail`, not a list: a
placeholder such as `{ note: "...not recorded", pitches, grade }`. The app reads it as no pitch list. `build-list-ctx.mjs`
compared the stored count with the object's `.length`, which is undefined, so the test was false and the row was dropped
without a word. It now counts anything that is not an array as 0. A draft for such a row carries
`"replace_pitch_detail": true`, and the rollback file keeps the old object.

**Before saying the text is used up again,** run `census.mjs` and subtract every id in `lists/`. Do not infer it from
the lists being finished.

`linecheck.mjs bNNN` prints each rappels and descent line beside the source sentences about the way down. `cut.mjs`
takes a field out of a draft. A list that is reviewed but not yet written waits in `ready/`.

**Web research, tried again and dry.** Lists `w003`-`w005`: 24 more classics from three parts of the ranking (short
classics, big walls, 4-5 pitch routes), one agent per 8. No table could be used, and one route gained its descent lines
(`ut_triple_overhangs`). With `w001`/`w002` that is 40 routes for 1 table and 2 descents. Two big walls did have a page
that numbers every pitch, but not to our stored count (Lost Arrow Spire Direct 13 of 16, North America Wall 27 of 28);
they are left out by the count rule, and their corrected tables are in `_pitchweb/w004.held-tables.json`. The pages
that hold the rest refuse scripted reads. What would change this is a readable guidebook, not more searching.

**The way down in lists b001-b454.** Rounds 1 and 2 read their texts for pitches only; the descent pass started at b455.
`descent/census.mjs` finds every multi-pitch route with a blank `rappels` or `descent_text`, a saved text that speaks of
the way down, and no earlier reading for it, and writes `descent/lists/d600.txt` on. Drafter: `descent/AGENT-draft.md`;
reviewer: `descent/AGENT-review.md`; then `linecheck.mjs` and the apply.

**Round 6 pitch lists: applied and re-read (b864-b887, `w003`).** 250 routes, 215 pitch tables (547 pitch entries), 1
rappel table, 44 `rappels` lines, 30 descent notes; 345 skips; 0 refused. b888 had nothing worth writing.

**Feet stored as metres, 11 routes (corrected 2026-12-26).** Lists b178-b181 (Red Rocks) copied the text's feet into
`lengthM` on 37 pitches, so a 100 ft pitch showed as 100 m. `feet-as-metres.mjs` checks all 14,055 tables this job has
written against their texts; 13 were suspect, two of those right. `fix-feet-as-metres.mjs` corrected the 11
(undo in `records/undo/`). Run the scan after any new pitch lists.

**The descent pass is finished (2026-12-30).** All 153 lists, d600-d752 (`node audits/pitch-gap/tally.mjs d600 d752`): 2,033 routes,
1,241 `rappels` lines, 1,415 descent notes, 3,954 skips, 0 refused. Nothing with a saved text is left unread for the way down.

**44 stored lines corrected (`fix-rappel-safety-lines.mjs`, undo in `records/undo/`).** 21 rappel or descent lines, most from
`audits/rappel-section-gap`, were wrong or left out what keeps the climber safe (a two-rope rappel, a 70 m rope, webbing to bring).
Each was re-read against the whole text. 23 more were the placeholder "Plan a route-specific multi-pitch descent...", replaced
by the route's own reviewed walk-off. The saved copies show that placeholder on 392 routes in all; the
rest had no reviewed walk-off to put there and still carry it.

**51 more stored lines corrected on 49 routes (`fix-descent-conflicts.mjs`, two lists, undo in `records/undo/`).** The first list is the
leftovers above whose stored way down disagreed with the route's own text. It showed that the stock line "A single rope does not reach
the stations..." is often wrong, so the 224 saved copies holding it were scanned for a one-rope rappel or a walk-off: 33 to read, 12
corrected, the rest right, unsettled or already fixed. The scan is by wording, on saved copies only.
The placeholder "Plan a route-specific multi-pitch descent..." needs no clean-up: `lib/fillerText.js` reads it as blank, so the page asks for the fact.
