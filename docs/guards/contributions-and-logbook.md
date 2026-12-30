# Contributions and the logbook

The contribute form and the climb log: fields that apply, consensus clustering, corrections out-voting enrichment, climb_logs hydration, tick lists and suggestions.

Part of the guard notes — see [README.md](README.md) for the full index.

- **`check:contrib-fields`** asserts that every field a climber can submit is a field the
  merge will actually apply. `MERGED_FIELDS` in `lib/routeEditFields.js` (it was `var SS={…}` in
  `ClimbMatch.jsx` until 2026-12-26, and these notes still say `SS`) is an **allow-list**, consulted
  by both merge paths (the local `routeEdits` one and the DB one that counts distinct
  contributors). A key offered by `SuggestFix` and absent from `SS` is accepted, toasted as
  recorded, written to the `contributions` table, and then read by nothing — the climber gets
  a success message and the route never changes. Static, so it sits in `npm run build`.
  - **Two submission paths, and checking only one was this guard's own first-draft bug.**
    Besides the `FIELDS` list, `RouteDetail` calls `onSubmit` with a literal field name; that
    is how `startLocation` is filed (and `bailout` was, until bail points were removed 2026-10-07), and it is in `FIELDS`, so a
    FIELDS-only scan cannot see that path at all. Those two are the only `EXEMPT` names,
    because `onContribute` returns before the field-edit path for them (they are additive,
    geo-clustered lists read back through `bailoutEdits`/`startLocationConsensus`). An
    exemption that stops being submitted anywhere **fails**, so the list cannot rot.
  - **EIGHT keyed objects now, not two, and widening the form exposed TWO holes in this guard.**
    `crowds`, `partnerRequirements`, `seasonalGuidance`, `emergency` and `approachLogistics` all
    rendered on the route page and could be corrected by nobody — the **`bivy` shape**, which had
    already shipped once. They reuse the generic `OBJ_KEYS` editor, so they needed key specs and
    no new component: `renderInput` keys off `f.type` and reads `route[f.type]`, which is why the
    field key and the type are deliberately the same string.
    - **The sub-key test scanned `RouteDetail.jsx` ALONE, and three of the five panels live in
      `EnrichmentPanels.jsx`** — so their readers were in a file the guard never opened. Same
      shape as [[grep-the-app-not-just-the-db-layer]].
    - **And it tested for `.key`, which a DESTRUCTURING reader does not contain.**
      `const {estimatePerSeason, peakTraffic, solitudeRating} = route.crowds` reads all three and
      writes none of them with a dot. Together these two reported **five correct panels as dead**
      — the direction that tells an author to delete working wiring. The destructure test is
      scoped to `= <x>.<field>`, never to every `{a,b}` in 1.5 MB of JSX, which would make it
      vacuous. Proven still sharp by misspelling a key and watching it fail by name.
  - **It also asserts OBJ_KEYS / OBJ_STATE / FIELDS agree, because a mismatch is a BLANK SHEET.**
    `renderInput` does `OBJ_STATE[f.type][0]`, so a type registered in `OBJ_KEYS` with no state
    entry **throws on the first render of the contribute sheet** — the climber taps a pencil and
    gets nothing. A type with no `FIELDS` entry is the milder half: a section id that scrolls
    nowhere. Injection-tested by removing one state entry, which fails naming the type.
  - **`sling_rack` is NOT the cheap text field it looks like**, and this is why the sweep stopped
    where it did: `fmtSlingRack` returns `null` for a plain string, so a text box there would be
    contributable and render **nothing** — the very defect the sweep exists to remove. Five columns
    still need editors that do not exist (`approach_variants`, `climbing_route`, `climate`,
    `seasonal_hazards`, `sling_rack`). `difficulty` is NOT one of them any more: its editor was
    REMOVED on 2026-09-30 with its reader, when DIFFICULTY BREAKDOWN became climbers' own 1–5
    reads — do not add one back. Four must **never** be writable (`verif`,
    `corrections`, `data_quality`, `gear_confidence` are trust and provenance records, and a write
    path lets a climber forge their own verification). See
    [[climbing-route-edit-pencil-writes-elsewhere]].
  - **It asks the same question one level down for the two jsonb fields.** `road` and `access`
    are objects, so passing the column check proves nothing about the individual sub-keys the
    form offers. `ROAD_KEYS` / `ACCESS_KEYS` are checked against the file for a reader, because
    the readers and the key lists sit ~400 lines apart and nothing else ties them together —
    and `access` carries **two spellings of the same fact** (`land_manager` on 399 of 400
    sampled rows, `landManager` on 8, display reading `ac.land_manager||ac.landManager`), so
    "which spelling does the form write?" has a right answer and a silently-wrong one.
    Deliberately a substring test: a sub-key is legitimately read as `ac.foo`, `road.foo` or
    destructured, and demanding one shape would fail on correct code. Writing the *legacy*
    spelling **passes** on purpose — it is read, so it is worse rather than broken, and the
    editorial preference lives in the comment beside `ACCESS_KEYS` where it will be read.
  - Reports the reverse direction as information, not failure: 4 keys are in `SS` without
    being in the form (`gpxPts`, `discipline`, `rockStyle`, `topo`), each set by another flow.
  - **IT PROVES THE KEY IS READ, WHICH IS WEAKER THAN IT SOUNDS: the form showed
    `Weather: [object Object]` AS THE CURRENT VALUE ON EVERY ROUTE.** `objStr` builds the line the
    keyed editor opens with and did a raw `String(v)`; `weather` is an OBJECT on 498 of the 504
    routes carrying `seasonal_hazards`, so 100% of them rendered that. This guard passed
    throughout — `weather` *was* read — because reaching a screen and being **legible** on it are
    different questions, the same split `check:token-boxes` draws against `check:field-renders`.
    - **Not cosmetic.** That line also feeds `wasEmpty`, which decides whether one climber can
      fill a blank or three must agree, and a form opening on `[object Object]` invites a climber
      to replace a real value with whatever they can actually see.
    - **Two fixes, each proven independently necessary by reverting them one at a time.** The
      form already supports DOTTED keys, so `weather` became `weather.typical` (string on 498) and
      `weather.probability` (471) — one field per fact. And `objStr` now flattens a nested value
      through the app's own `fmtSlingVal` rather than `String(v)`, because `crevasses` is a string
      on 453 rows and an OBJECT on 34, so **no single key spec is right for it** and the next
      column to drift shape would reintroduce the defect.
    - **Reverting the dotted keys alone leaves the row count at ZERO**, because the flattener
      catches it — which is why the regression check asserts the key SPECS as well as the count.
      A count-only check would have missed that revert entirely. Reverting the flattener alone
      puts 34 rows back.
    - **The 30 fields that show `route.<prop>` RAW are CLEAN, measured rather than assumed**
      (`scripts/oneoff/measure-raw-cur-stringification.mjs`): 28 columns read, 0 stringify badly,
      and the 2 with no column at all (`permitUrl`, `style`) are declared with reasons and fail as
      **stale** if they stop being raw-cur fields. So this class is the keyed fields only — *a
      detector for a class of zero is the thing this repo keeps refusing to build.*
    - **Test the rendered STRING, never the type.** `String(["a","b"])` is `"a,b"` — readable —
      so a `typeof v === "object"` scan counts arrays and over-reported by a factor of two, 1,008
      rows against a true 504. `requiredSkills` is an array of strings and renders fine.
    - This guard's `ANCHOR LOST` branch earned itself during the fix: a comment landed between
      `export const` and `SEASHAZ_KEYS`, and it refused the run — *"the sub-keys went unchecked,
      so this run proved less than it claims"* — rather than skipping the field.
  - Fails closed on an empty parse of either side, and `ANCHOR LOST` if `const FIELDS=[{k:`
    or `var SS={` is renamed — an empty set on either side would make every comparison pass
    vacuously, which is the failure mode `guard-sources.mjs` exists to stop.
  - Injection-tested; the 4 cases are named at the bottom of the script.
- **`check:contrib-fields` reads pencils as `openFix("key")` since the confidence lock (0307–0309).**
  Every pencil on the route page goes through `openFix`, which opens the flag sheet for a field at
  HIGH confidence instead of the editor; the guard counts both spellings as pencils and FAILS on a
  bare `setFixOpenSection("key")`, because that is a pencil that skips the lock. The first run after
  the rewrite reported "found only 0 edit pencil(s) — the scan broke", which is the fail-closed
  shape working as intended.
- **`check:facts-pencil-open`** (2026-11-11) holds that a pencil covering SEVERAL fields is not one
  field's pencil. The ROUTE FACTS card pencil was `openFix("grade")`, a crag route's grade is always
  HIGH (0406), so the card opened the Flag sheet on every crag route while its Location and Pitches
  were empty, and `HEAD_KEYS` put the grade's *High · locked* on the card heading. It checks
  `lib/firstEditable.js` with 8 behaviour cases (empty before medium, never a locked or unknown key
  while an open one exists, all-locked returns the first key). It also checks the source: the card
  pencil goes through `factsPencilKey`, `CragFactSection` through `firstEditable`, `HEAD_KEYS` has no
  ROUTE FACTS / TECHNICAL STATS, and TechStats draws the grade's own `ConfChip`. 4 injections put each
  pre-fix shape back and must be caught. **Cannot see:** whether the editor actually scrolls to the
  chosen field (verified by hand on a sport route, Coexistence 5.12b). Also out of reach: a pencil
  added elsewhere that covers several fields but passes one key; route it through `firstEditable` too.
  **Non-finding, measured 2026-11-11:** `route_field_confidence` had no rows, so no manual "high"
  override locks an empty field, even though `_route_field_level_for` reads the override before the
  empty test.
  Since 2026-12-30 it also holds that each facts card and crag facts section has ONE flag, on its heading, for
  everything it prints (owner: the flag in TECHNICAL STATS filed *Flag Grade*), and that every fact label pushed in
  `TechStats.tsx` maps through `factFields()` to a real `contribution_fields` key (read from the migrations; derived
  tiles are listed as exempt). It cannot see a label built at run time, such as `climbLabel`.
  Since 2026-12-30 it also holds the flag in one place: last on the heading's row, after Edit, in `SL`, `CardHead` and
  every `SectionFlag`, and no Edit button beside a flagged `CardHead` (it goes in `action`). It reads source, so it
  cannot see pixels, and a heading whose text is an expression (CragRack's RACK / PADS) is not matched.
- **`check:editable-coverage`** asserts that every `routes` column in the schema snapshot either has
  an editor (a `contribution_fields` row names it as a `column_name`) or is declared in the script's
  `NEVER` map with a reason a reviewer can check (identity, derived numbers, owner-curated lists,
  never-writable bookkeeping, enrichment stubs whose editable twin is another column). A new column
  with neither FAILS; a NEVER entry for a column that gained an editor or left the schema FAILS as
  stale. It is the owner's 2026-10-15 rule — everything a climber can see, a climber can correct —
  made checkable. Measured when written: 113 columns, 70 editable, 36 declared; the seven that
  rendered with no editor (alt_names, variations, ffa, fwa, high_point_ft, sun, pro_tips) got a
  FIELDS entry, an `SS` key and a `contribution_fields` row (0317) in the same PR. What it cannot
  see: whether the editor's VALUE SHAPE matches the reader — that is `check:contrib-shapes`.
- **`check:contrib-field-columns`** asserts that the database's list of editable route fields
  (`contribution_fields`, migration 0307) is the FORM's list: every `FIELDS` key in
  `RouteDetail.jsx` and every `MERGED_FIELDS` key has a row, every row names a `routes`
  column the schema snapshot has (or is declared in `NO_COLUMN` with a reason), and every row is
  a key some form offers (or is declared in `EXTRA`). The confidence rule (`route_field_level`,
  0308) reads the row to test whether a field is EMPTY on a route, and the insert guard refuses an
  edit to a field at 'high' — so a key with no row reads as 'medium' forever, and a row naming a
  column that does not exist reads every route as empty, i.e. 'low', i.e. always editable. Both
  are silent. Static; reads every migration's `insert into contribution_fields` block in file
  order, latest value per key wins. Found `ascender` (in `SS`, not in the form) missing from the
  first draft of 0307. Fails closed on fewer than 40 keys, no rows, or no snapshot.
  - **Why the form key, not the column.** The unit a climber edits is the form key (`rap`,
    `gain`, `pitchCount`); the app's `M` renames it to the camelCase route PROPERTY and
    `dbRouteToCamel` renames the column to that property, so neither map gives the column. This
    table is the one place the column is stated, which is why a guard has to hold it to the form.
- **`check:contrib-shapes`**, on AddRoute's LOCAL path (`_nr`, the seed-shaped row handed to
  `onAddRoute` with no CONV and no `dbRouteToCamel` between it and the readers), accepts a field as
  array-shaped only when the expression holds an array literal or calls a helper named in its
  `ARRAY_HELPERS`, each of which it re-checks is defined with a `.split`/`.map`/`.filter`. **The
  allowance is a named list on purpose**, so it cannot rot into "anything with parentheses".
  2026-10-16: `commaOf` joined `linesOf` there — the comma split `altNames`/`variations` use on
  both paths (0327). The trap: the guard passed locally in a batch whose exit code was `tail`'s,
  and only CI's build job surfaced the FAIL. A guard piped to `tail -1` reports nothing.
  2026-11-26 (Find tab audit): a second section anchors OBJECT sub-keys that are lists. The edit
  sheet's `*_KEYS` rows are text boxes, and `partner_requirements.requiredSkills` (an array on all 469
  rows) came back from a Skills edit as one STRING; `PartnerRequirementsPanel` mapped over it and the
  Find tab fell to its error boundary. It checks `PARTNER_KEYS` marks the key `"list"`, SuggestFix
  splits a `"list"` row with `splitSkillList`, and the panel reads the key through that function.
  Three injections (drop each) all FAIL. **What it cannot see:** a NEW object sub-key whose reader
  wants an array — only `requiredSkills` is anchored.
- **`check:edit-scope` (2026-11-18): the edit sheet offers, per discipline, only what that
  discipline's PAGE draws.** The owner opened a section pencil on a trad route and got Trip shape,
  Published times, Camping & bivy and a full waypoint editor. Measured that day (every chip × all 76
  fields, readers traced): the sheet's inline `DROP` map and the page's section gates had been written
  apart, and a single-pitch sport/trad route was offered ~15 fields its page never shows, while ~20
  rendered values were not editable on their own discipline. The rule now lives in ONE module,
  `lib/fieldScope.js` (`FIELD_SCOPE`, `fieldScope(k, ctx)`, `scopeCtx(route, cat, pitchCount)`), read by
  the sheet's `okField`, the DESCENT gate (RoutePlanTab), the crag "Not on file yet" list and Descent fact
  (TechStats) and the facts-card pencil (RouteDetail). The guard checks (1) every FIELDS key has exactly
  one rule and no rule is stale — `fieldScope()` answers **false** for an unknown key, so a field added to
  FIELDS without a rule silently vanishes everywhere until this fails; (2) fieldScope's CRAG list is
  CRAG_CATS; (3) those readers still call it (regex anchors); (4) page facts that are gates in the page's
  own code — no Plan-tab-only field on a crag, crag fact rows only on crags, boulder rows only on
  boulders, DESCENT on multi-pitch sport/trad and a crag line that stores a descent, but not single-pitch
  ones; the sections every page draws offered everywhere; (5) 7 injection cases. Section 3b (third PR)
  anchors the page side: the TRIP SHAPE row gated on the same rule, the PUBLISHED TIMES / SEASON-section climate /
  PARTNER REQUIREMENTS pencils (the last is App's, so it reads ClimbMatch.jsx too), and the header cells drawn
  only with a value where dist/gain are not editable. Fourth PR: add-a-climb's `sf()` must gate on fieldScope per
  climb TYPE (anchor), and the merged fields (proTips→beta, bestSeason/condWindow→seasonalGuidance,
  rappelCountNote→rappelDetail) are offered only where stored — page facts plus 2 injection cases. **What it cannot see:**
  section 4 is a hand-written list of page facts, not derived from the JSX, so a NEW section gate (or a
  section moved onto a crag page) is invisible to it until a fact is added here; and it reads gates by
  category, not the rendered page — the browser check is to open each discipline's sheet and compare.
  Single-pitch crag lines that already STORE a descent/rappel/pitch value keep those fields
  (`scopeCtx().has`): the page still shows the value, so dropping its editor would make it uncorrectable.
  Crag parking (2026-11-18, second PR): the crag parking card's *Add* buttons open the CRAG's area editor at
  `parking_pin`, so a crag route is offered no route `waypoints` / `approachLogistics` — except where its
  crag cannot be edited (`cragAreaEditable`, the same test RouteDetail's `areaFactEdit` uses) or the route
  stores its own pin / directions (the card shows a route pin ahead of the crag's, and its pencil opens
  that one). Measured: ~99% of WA crag-discipline routes sit on an area of type `crag`; the rest
  (area_type null) keep the route editor. The anchors in section 3 hold the card, the pencil and the
  prop threading through RouteDetail → RouteOverviewTab → RoutePlanTab.
  **Ice and mixed are two pages now (2026-12-02).** Waterfall ice and crag mixed take the crag page
  (`lib/iceKind.js`, `cragShaped()`), so `scopeCtx` carries `iceCrag` and the planner fields
  (`outingShape`, `timing`, `itinerary`, `whatToBring`, `gain`, `loss`, `angle`) are `mountainPlan`, not
  `mountain`. The trap: a bare `{pitches: 3}` ice row has no grade and no area, so it IS a waterfall —
  the MOUNTAIN trip-shape assertion now asks ice and mixed ON A PEAK. A dedicated block holds both
  directions on named rows (WI4 / M6 off a peak vs AI3 / M5 on one): the crag-shaped pair must drop the
  planner set and keep what its page still draws (approach, ways in, CLIMBING ROUTE, DESCENT, CAMPING,
  distance, base, screws). Proven 2026-12-02: reverting `mountainPlan` to `mountain` fails it 14 times.
- **`check:add-route-fields` §3b (2026-10-22): the add form is held LEVEL with the edit sheet, per
  discipline.** Since 2026-11-18 it imports `lib/fieldScope.js` (it used to evaluate SuggestFix's inline
  `DROP` literal via `Function`) and holds each of the ten types the add form offers to the sheet's
  MULTI-pitch offer, and requires each kept key to be in `FIELDS[disc] ∪ FIELDS[sub]` (renamed through `AS`:
  pitchCount→pitches, length→height, descentText→descent), or be a gear STEPPER in `GSEC`, or be named
  in `NOT_AT_CREATION` / `NOT_FOR` with a reason. Stale exemptions fail. **What it cannot see:** that a
  form key REACHES its column — rule 4 of `check:approve-route-columns` holds that — nor whether the
  edit sheet's own DROP is right; it copies the edit sheet's judgment, by design (the owner's
  rationale in 0327: one who proposes is not asked less than one who corrects). `singlePitch` is fed
  `boulder` only, so `crux` is demanded of every non-boulder type. Measured when written: every one
  of the ten types had gaps, 3–17 keys each; also found the gear steppers wrote only `routes.gear`,
  an object `gearArr()` reads as empty — no guard asked whether that column reaches a screen.
- **`check:edit-rows`** (static, no DB; in build) runs `lib/editRows.js` on the row shapes the catalog stores and
  asserts all five row editors of the edit sheet (waypoints, pitches, rappels, camps, ways in) read what they have no
  box for (`_x: carriedKeys(row, field)`) and send it back. Written 2026-12-25: an approved list replaces the column,
  and the waypoint editor never read `directions`, so any waypoint edit wiped the way to every pin (3,376 rows in WA,
  CO and WY); chips replaced the hazard list; a pin sent with `lat:null` was refused by `_field_value_problem` and took
  the whole list with it. A NEW stored key is carried by itself; a key given its own box must join `ROW_KEYS`, with
  every older spelling its reader accepts, or a cleared value comes back. It cannot see what the page does with a row.
  `scripts/oneoff/probe-edit-sheet.mjs` drives the real sheet in a browser with no database (36 checks); rerun it after
  a change to `SuggestFix.tsx`.
- **`check:edit-removes`** (static, no DB; in build) runs `lib/editRemoves.js` — the JS copy of the
  database's `_edit_removes` (0351) — over ten cases, including the STALE one (a 3-waypoint edit sent onto a
  page of 2, judged after the page grew to 4: a removal), and asserts the wiring: the Review desk's
  `removes:` and the autopilot export's `removes_something:` both re-ask it against the page NOW, `decide()`
  hands every removal to the owner, and the latest migration defining `guard_contribution_status` still
  calls `_edit_removes` (0553's refusal of a removal approved by a reviewer or the review bot). It cannot
  see whether the JS and SQL copies drift apart beyond those cases, nor whether the live function matches
  the migration (`check:function-drift` asks that).
- **`check:consensus-clustering`** asserts that three climbers who agree can actually be **counted**
  as agreeing. **Since 2026-10-15 (0307–0309, the owner's route quality control) the merge no
  longer applies a value on agreement**: every field edit is held `pending` until the owner
  approves it, the merge applies `status='approved'` rows only (value = `applied_value` else
  `value`), and clustering serves the owner's queue ("3 climbers suggested X") rather than a
  threshold. The guard still matters for exactly that reason — a cluster that cannot form is three
  agreeing climbers the owner never sees as agreeing. The paragraph below describes the gate as it
  was. The merge gate was `win.n>=3||wasEmpty`, so for a field that already holds a value
  three contributors must land in the same cluster or the correction sits pending **forever** —
  which makes `sameEditValue`, not the form or `SS`, the thing that decides whether a correction can
  ever go live. It was **exact for everything except numbers**. Static (bundles core and executes the
  real comparison), so it sits in `npm run build`.
  - **TWO WAYS IT COULD NOT BE REACHED, and the first is a defect this repo had already fixed one
    layer up.** `togMulti` appends chips in **click order** (`arr.concat([o])`) and the comparison
    preserved array order, so two climbers picking the same hazards in a different order produced
    different JSON and **never clustered**. `_stableJson`'s own comment describes exactly this for
    object KEY order — *"the 3-agree gate can never be reached and both suggestions sit pending
    forever"* — and it was fixed for keys and left for arrays. Worst on `haz`/`objHaz`, the fields
    most likely to actually be corrected.
  - The second is wording: *"Northwest Forest Pass"* / *"northwest forest pass"* / *"Northwest Forest
    Pass."* are one fact and were three clusters. This app writes **curly** apostrophes, so text
    typed in the form and text pasted from elsewhere never matched either — the same
    straight-vs-curly trap `check:outage`'s `says-broken` pattern already records.
  - **NORMALISATION IS FOR GROUPING ONLY, which is what makes it safe.** The merge stores
    `win.value` — one contributor's verbatim text — so nothing here changes what a climber reads. It
    only decides who counts as agreeing with whom.
  - **DELIBERATELY NOT FUZZY, and the negative assertions are the point.** No edit distance, no
    stemming, no synonyms: a loose rule does not under-report, because a cluster of three **WINS**,
    so it would publish a value nobody agreed on. Case, whitespace, quote style and a trailing full
    stop are differences in *typing*; anything past that is a difference in *claim*. Six "must NOT
    cluster" cases pin it, including *"a 5.8 slab"* vs *"a 5.10 slab"*.
  - **`SET_FIELDS` is declared, never global, because order is a FACT elsewhere** — waypoints are a
    sequence along the route, `pitchDetail` is pitch order, `itinerary` is days. The guard asserts it
    covers every `type:"multi"` field in the form, and fails on a **stale** entry, so a new chip field
    cannot quietly go back to being order-sensitive.
  - **An injection MISSED and found a hole in the guard rather than a false alarm.** Sorting every
    array inside `_agreeJson` changed nothing the waypoint and pitch cases assert, because those two
    have their **own branches above it** — so the only ordered field that actually flows through
    `_agreeJson` is `itinerary`. That case was added and the injection then fired. *A case that
    passes may be testing a path the defect cannot reach.*
  - Fails **closed**: a missing export, fewer than three chip fields parsed, or fewer than 16 cases
    are each a broken guard — every "must not cluster" assertion passes against a comparison that
    returns false for everything. Injection-tested **6/6**, each proving its edit landed by checksum
    and restoring the file byte-identically. Case 1 is the real historical rule; cases 4 and 5 make
    it **looser** and must both fail.
- **A CARD MUST NOT ADVERTISE A TOTAL IT CANNOT REACH.** Colorado 14ers rendered `0 / 53` while
  only **52** are tickable, and the gap printed *"+ 1 more on the full list — fills in as the
  catalog grows."* That 1 is **Mount Bross**, whose summit is privately owned and closed to the
  public and which `0146` excluded **on purpose** — so the app promised a summit nobody may stand
  on was on its way. Proven on screen rather than inferred: chip `Colorado 14ers 0/53`, card
  expanded 1032 → 2550 chars, the sentence read back verbatim.
  - **The second defect is worse than the copy.** `cpl = d >= t`, so at `t = 53` the card could
    **never** read Complete: a climber who ticks every achievable Colorado 14er sits at 52/53
    forever.
  - **Fixed by this file's own precedent, not a new rule.** Desert Towers hit exactly this and the
    TOTAL was corrected **30 → 27**, on the reasoning that the advertised number is what you can
    tick *here*; Colorado had been left at 53. `total: 52` deletes the false sentence outright
    (`extra` becomes 0) instead of rewording it, and makes Complete reachable.
  - **52 is only honest because the card says why.** `LDESC.co14` now states that the standard list
    counts 53 and that Mount Bross is not among these 52 because its summit is closed to the
    public. Without that, 52 is a number that disagrees with every guidebook — **do not "correct"
    it back**, and never "finish" the list by adding Bross: a tick list is an invitation to go
    climb something.
  - The generic sentence carries a comment saying what it is FOR — a gap the catalog really can
    close — so nobody points it at a permanent ceiling again. `audit:list-coverage` now reports all
    six rosters complete and advertised-not-in-catalog **1 → 0**.
  - Guarded in **`check:challenge-rows`** (CI, not the build). It expands the Colorado card
    **separately**, because that guard's existing expansion takes whichever roster card sorts
    shortest and was never guaranteed to be this one — *a guard that might look at the right card
    is not a guard.* `scripts/oneoff/probe-colorado-14ers-ceiling-copy.mjs` is the before/after
    measurement, and it fails closed on a card that never expanded.
  - **2026-12-25: the closed peak is SHOWN, and the card prints the list's whole length** (owner: "50 classic
    climbs only has 49"). Mount Bross is drawn as number 22, marked *Summit closed to the public · not counted*, and
    the row opens the peak's page, which says the summit is closed; the card reads `d / 53`; `total` is still 52, so *Complete* is reachable and no route was added. The guard now
    fails when Bross is missing, when its row is not marked *not counted*, or when the page does not say
    *complete at 52*; it no longer refuses `/ 53`. The same day it stopped opening the panel through a list chip:
    a chip is drawn only for a STARTED list and opens that list directly, so it taps *Browse all N curated lists*
    and fails if a list with nothing ticked has a chip. Shiprock on the Fifty Classics follows the same rule.
- **A tap on a list row must arrive (`check:challenge-rows`, 2026-12-25).** Owner note: "I'm not able to click on the
  peaks for lists of cascade volcanoes ... make sure they can click the route to go to its page". Until then the guard
  only READ rows, so #4761's dead peak rows on the two profile screens were found by the owner, not by a check. It now
  (1) fails on any row in any list that is not a button, unless the row says why (*Loading…*, *Couldn't load*, *Not in
  the catalog yet*: a Fifty Classics climb not read yet); (2) taps **Mount Hood** on Cascade Volcanoes with a real
  pointer click, waits for the list to leave and the page to land, requires *Climbs to the summit* on it and taps the
  first climb through to a route page (`[data-cm-route-tabs]`); (3) reopens the panel and taps the first Fifty Classics
  row through to its route page. Mount Hood on purpose: all its climbs are filed on its four sides, the hard case.
  Cannot see: the other 700 rows' destinations. Those are data, measured by `audit:list-coverage` (an area and a
  route exist for every entry). Trap met: the classics card further down the page draws `[data-route-id]` rows before
  the summit list's own read returns, so wait for the heading, not for the first climb row.
- **No list row's text may run into another's, on a phone (`check:challenge-rows`, 2026-10-22).**
  The owner saw Liberty Crack and Liberty Ridge print over their own facts in the Fifty Classics
  list. #2575 had already let the name and the facts column both wrap (facts capped at 45%); this
  section measures that it holds. It expands **every** list card in turn (Discipline Quiver
  excepted: it draws discipline chips, not rows) at **390 and 320px**, and compares the box of
  every text run in a row with every other run in that row and with the row's right edge.
  - **It WAITS for the Challenges sub-tab (2026-12-09).** It used to load the Logbook, wait a fixed
    2.5s and tap. The Logbook is a lazy screen the dev server compiles on first request; on a slow
    runner it had not drawn, the tap found nothing and all eight checks failed at once (run
    48441409415, the same commit green an hour before). It now polls for up to 60s. Eight failures
    that all say "nothing rendered" are this, not eight findings.
  - **Blind from about 2026-11-26 to 2026-12-02, and how it went blind.** The chip it clicks to open the
    panel was found with `find()` over every span/div whose text starts "The Bulgers": the first hit was the
    STRIP wrapping every chip, whose click opens nothing, so every later step measured nothing (0 cards, "added
    no text"). It now takes the smallest `role="button"` match. Rows are found by `data-list-row`, not by their
    inline style: the old `padding: 8px 6px` selector would have matched nothing once rows became bordered
    boxes (2026-12-02), and would have counted every row as a CARD in the card list.
  - **It reads boxes, not text.** Overlapping text is still all there in `innerText`, so a text
    assertion cannot see this class at all.
  - **Fails closed:** a card that expands to no new rows, fewer than 5 cards, or a Fifty Classics
    list without both Liberty rows means nothing was measured.
  - **A list is a PAGE, and it closes with Back (2026-11-23).** #3662 ("Lists open as pages") moved
    each list out of the panel into `ListPage`, a dialog portalled beside it, and tapping the card's
    header a second time stopped folding anything. This section read rows inside the panel and
    "closed" a list by tapping its header again, so from that merge it failed 28 times on main with
    nothing wrong on screen: half because the rows were in a dialog it did not read, half because
    the previous list was still open. It now reads rows from every open dialog, closes a list with
    its page's Back, and fails if a list is still open before the next one is measured. It runs in
    `render-guards.yml` only (no PR trigger), which is why the PR that changed the layout never saw
    it. Proven again: with the row selector made unmatchable it fails 26 times (13 lists × 2 widths).
  - **Proven:** with the row put back to one-line no-wrap columns, it failed with 42 findings,
    among them `"Liberty Bell Mountain · Washington" overlaps "Alpine · 5.11a C2"`; on main it
    passes on 13 lists at both widths.
  - **Traps met building it.** List rows are `role="button"` like the card headers, so cards are
    read with every list closed and rows (`padding: 8px 6px`) filtered out; tapping a row leaves
    the panel. The *All* filter re-renders, so cards are read in a separate step after the click.
    The panel opens on whichever filter the chip implies, which hid the Fifty Classics card.
- **`audit:list-coverage` counted roster LENGTH, not tickable peaks (fixed 2026-10-22).** It read
  "complete" for the 14ers, Bulgers and Cascade cards while four roster ids named rows a cleanup had
  folded away (`co_la_plata_peak`, `co_torreys_peak`, `co_pikes_peak`, `or_mt_hood`) and six peaks
  held no route on themselves — their climbs sit on FACE sub-areas, and `peakClimbed` matched the
  peak's own id only. A roster entry now counts only if its area exists and a route sits on it or on
  one of its `also` sub-areas; the failures are named ("cannot be ticked: X (no such area)").
  Proved by re-pointing one id at a dead row: co14 and co_cent each dropped to "1 missing" naming it.
  `also` is the fix for containers: list ONLY the peak's own faces, never a neighbouring formation
  filed under it (Eldorado's Dorado Needle, McClellan's Nightmare Needles must not tick the peak).
- **`audit:list-coverage` counted the Fifty Classics by TAG, capped at 1,000 rows (fixed 2026-11-26).**
  It read "33 of 49" while the card showed 49: the card draws its rows from `FIFTY_CLASSICS` by route
  id, and the tag read stops at PostgREST's 1,000-row cap. It now counts the roster ids that exist.
- **`audit:list-pages`** (2026-11-26, owner note "do an audit on all lists to see if we have full pages
  for all of them"): read-only. For each list peak it takes the peak's FULLEST route among those that reach
  the summit (`reachesSummit` in `lib/listSummit.js`, since 2026-12-25; every route when none does) (a peak with one
  full standard route and thin variations is not a gap), for the Fifty Classics each route, and
  checks seven sections a party plans from: description (`overview`/`description` ≥ 200 chars),
  approach (≥ 150 or `approach_variants`), descent (≥ 100), season, hazards, gain, and distance. It
  also reports three it does not fill: gear, a trailhead pin, a summit pin. Gain and distance count as
  present when a recorded track (`elev_pts`/`gpx`) or the pins' `distMi` supply them, as TRIP PROFILE
  does. First run: 538 of 650 list pages thin, 1 with no route (Liberty Cap, then a Bulger). Measured
  by the seven fillable sections: 3,171 of 4,550 missing before the 2026-11-26 research pass, 2,386
  after its first 192 routes, 1,887 after round 2 (88 more). Filled share by list: Bulgers 100%,
  Cascade volcanoes 95%, Colorado 14ers 84%, ADK 46 74%, Centennials 69%, Fifty Classics 59%,
  California 14ers 57%, Desert Towers 51%, Sierra Peaks Section 27%. The SPS remainder (worklists
  `ctx2/ctx-12..20`, ~100 remote peaks) is SOURCE-BLOCKED, not undone: the last three SPS batches
  yielded 1-3 usable routes in 12, because their only full descriptions are on SummitPost, which
  refuses scripted reads. A page rarely reads "full" because gear and the two pins are not filled
  by that pass (pins need the ground checks in the waypoint skills).
  `--json out.json` feeds `scripts/oneoff/list-pages-context.mjs`, which writes the research worklists in
  `research-data/list-pages-2026-11-26/`.
- **`check:list-summit-audit`** (2026-11-14): a peak list ticks only from a route that REACHES THE
  SUMMIT. The 2026-11-14 census found 1,496 routes able to tick a list peak, including a V1 boulder
  filed under Castleton Tower, crags on Pikes Peak and Mt Evans attached through `also`, and gulch ice
  on Quandary and Lindsey. Every one got a reviewed verdict with a reason
  (`research-data/list-summit-audit/audit.json`); `lib/listSummit.js` is GENERATED from it.
  The guard fails when a roster peak or `also` area was never audited (so **a new list or peak cannot
  ship unreviewed**), when an area the audit detached is attached again, when the generated deny map
  drifts from the audit, and when the rule stops working on the Castleton boulder.
  **Adding a list or peaks:** add the roster to `lib/lists.js`, run `npm run audit:list-summit-routes`
  (needs a DB slot), write a `verdicts-<name>.json` for the new routes beside the others (a later
  file wins per id), then `node scripts/build-list-summit-audit.mjs`. **New routes** on an audited
  peak are invisible to a static guard: `npm run audit:list-summit-routes -- --check` lists them.
  Until reviewed they count, except bouldering/top-rope, which `reachesSummit` refuses by discipline.
  An `also` area is detached only when the reviewer said so AND none of its routes summit.
- **`check:correction-readers`** (was `check:rappel-readers`) enforces one sentence, now for
  **every** contributable column rather than rappels alone: **where a contribute-form field
  competes with an enrichment column, the reader must prefer the CLIMBERS' value once
  `_contribFields` records that they agreed it.** The rule has broken twice, in shapes sharing
  no code and no symptom — `rappelDetail` (#787/#791, readers preferred the station list so a
  correction displayed **nothing**) and `rack` (#907, the RACK box read `gearTiers.required`
  while the form writes `rack`, so the box the climber edited kept the value they had
  replaced). Fixing one never found the next; **do not assume a third looks like either.**
  - **`_contribFields` used to hold only THIS SESSION's local edits** (`routeEdits`), never what
    the DB merge accepted. So on the signed-in path a rack/rope/descent correction three OTHER
    climbers had agreed was written to the route and then out-voted by the enrichment for every
    reader but its author — the same rivalry, reached through the second merge path. Fixed
    2026-10-15 (PR #2403): the DB merge records what it accepted (`_dbAcc`) and unions it in, and
    also feeds `_pendingEdits` (other climbers' 1–2-of-3 suggestions were invisible) and
    `_contribAgreed` (distinct-contributor count, rendered as "✓ N climbers agreed" in the form).
    This guard checks the READERS; it cannot see which keys the writer puts in the list.
  - **It was widened because `rack` was guarded only by a `scripts/oneoff/` probe, and nothing
    runs those.** The general rule was enforced nowhere, so a third instance would have shipped
    in silence. That is the gap it closes, and it is why this is a build gate rather than a
    probe.
  - **Three rules.** (1) Every reader of `rappelDetail` must carry `_rapEdited`. (2) The named
    **precedence** function — the one that chooses between the climbers' column and the
    enrichment — must consult the guard, and where a rename is **live** must return the
    **M destination**. (3) Fail closed on an **unregistered** `_<x>Edited` helper, since that
    helper is the fingerprint of a third rivalry; a registered guard or precedence function
    that no longer exists fails as stale.
  - **The rename map is READ FROM THE APP, never restated**, and so is whether the rename still
    matters. Both merge paths file a contribution through `var M` (`o[M[k]||k]` and `M[f]||f`),
    and `M` carries `{descentText:"descent"}`. But **a rename only creates a rivalry if the two
    spellings can disagree**, and after both merges the writer runs
    `if(o.descent!=null)o.descentText=o.descent;` — so they cannot. The guard **detects mirrors
    rather than declaring them**: while one stands, that rename is reported moot and skipped;
    delete it and the rename rule switches back on by itself. Position is checked as well as
    presence, since a mirror upstream of a merge would simply be overwritten by it.
    - **This is the correction to three earlier readings of the same code**, including this
      guard's own first version, which asserted #915's direction as a rule and would therefore
      have failed a correct refactor. #897, #915 and that first draft each derived a rule from
      the `var M` line and stopped there. It fails `ANCHOR LOST` if `var M` moves, and fails if
      either merge path stops routing through it.
  - **`everyReaderGates` is true for exactly one column, deliberately.** Asserting it for the
    other two was this guard's own first-draft mistake: it flagged `hasPlanContent` (an
    existence OR), `routeHasGlacierTravel` and `simulMentioned` (keyword blobs) and
    `proseSources` — four functions that read `.descentText` correctly and make no precedence
    decision. #915 had already swept the other 15 renames and said so. **A guard that flags
    correct work teaches people to ignore it**, which is worse than the hole it closes.
  - **`rack` is deliberately NOT rename-checked**, and that is measured: a rack contribution
    is written to **both** `o.rack` and `o.gearTiers.required`, so returning
    `gearTiers.required` under the guard really does hand back the climbers' value. It is the
    same mirroring the descent fix-up performs, just done by the writer rather than by a
    trailing assignment — **neither column can be got the wrong way round.**
  - **No rename in the app currently needs policing**, which is a finding rather than a gap:
    the sweep of all 15 `M` renames found no other reader making a display-precedence decision
    across one. Rule 2 is armed and idle, and the mirror detection is what keeps it honest —
    it will arm itself the moment a mirror is deleted.
  - **Nothing caught the two real ones and nothing could**, which is the entire argument for a
    script over a better comment: the merges were **clean** (the PRs touch different lines),
    every gate stayed **green** (the invariant is semantic — an unguarded reader is valid JS
    that renders a plausible value), and the new functions read as **correct in isolation**.
    Only a comment three functions above them said otherwise, and nobody adding a sixth reader
    has to scroll there.
  - **What it does NOT settle, and could not:** whether the value reaches *the screen the
    correction was made on*. `rack` rendered on the right tab and in the wrong box. Only
    rendering answers that, which is what the `scripts/oneoff/` probe is for; this guard proves
    the precedence decision, not the destination.
  - Scans **per function**, not per file, and that scoping is what keeps it honest: the long
    explanatory comment about this very rule sits at top level between functions, so a
    whole-file grep would report a phantom sixth reader. Function bodies come from balancing
    braces over **raw** source — the blanker used elsewhere desynchronises on JSX apostrophes.
  - **Comments are stripped before either test, and that is load-bearing.** Two of the five
    readers explain the rule in a comment that *names* `_rapEdited`, so deleting their real
    guard still left the token in the body. Injection case 2 unguarded all five and the first
    draft reported **four** — the two best-documented readers were the two that would have
    slipped. Presence is not use, the same false pass `check:fire` records for `zoneInEffect`.
  - Fails **closed**: zero readers means the column was renamed or the walk broke, never that
    the app is clean. A plain `includes(".rappelDetail")` also matches `.rappelDetailX`, so
    that branch could never fire until the match was word-bounded (injection case 3, the
    second first-draft false pass).
  - Injection-tested, 9 cases plus 4 that pin the **mirror behaving as a switch** (mirror on +
    reader flipped must PASS; mirror deleted + reader flipped must FAIL). **Two of the original
    seven failed on the first draft and both were false passes**, neither visible by reading
    it. Each case proves the edit **landed by checksum** before judging the guard — which
    earned itself twice: case 1's pattern did not match at first and the harness reported
    *"edit never landed"* rather than *"guard missed"*, and later the whole baseline went stale
    the moment #915 merged (it was pinned to that branch, so two cases silently ran against a
    file predating the rack work). **A harness baseline pinned to a branch rots when the branch
    merges** — pin it to main. The widening added its own first-draft failure in the other
    direction: `[^)]*` in the guarded-return pattern **cannot cross the `)` inside
    `_descEdited(r)`**, so every reader reported as an unrecognised shape — noisy rather than
    silent, and caught at once.
- **`check:log`** guards the climb-log read path against silently dropping fields, and since
  #861 it guards **both** of them. `climb_logs` is hydrated **twice** — `ClimbMatch.jsx` builds
  `logs` (your own logbook), `RouteDetail.jsx` builds `dbReports` (the same rows as a route's
  `activity`) — and a route's `activity` dedupes `route.activity → myReports → dbReports` by
  `_dbId`, so **your** row arrives via `myReports` carrying the full ClimbMatch shape while
  every **other** climber's row exists only as `dbReports`. Both are opened into the same
  components (`ReportStats`, `TripReport`). So a column one hydration drops is a fact on
  screen for its author and for nobody else. Gated by `npm run build`.
  **It assumed the rows arrive whole, and on 2026-11-23 they did not.** 0501 (#3736) narrowed
  `useUserLogs` to five columns for the résumé; App hydrated your OWN logs from the same hook
  (`myLogsQ`), so every column this guard proved "mapped back" arrived `undefined`, and it stayed
  green. Found by a log-form audit that logged real climbs and read them back as the author: the
  friend saw the conditions, the author did not. The guard now finds the hook `myLogsQ=use…(uid)`
  calls, reads its `.select("…")` in `lib/db.js` and fails unless it is `*` or names every column
  the hydration reads (own logs: `useMyLogs`); and `profLogsQ` (another climber's Activity) must
  select `TRIP_REPORT_COLS` (`useClimberReports`). Injection-tested: pointing `myLogsQ` back at
  `useUserLogs` fails naming 41 columns; pointing `profLogsQ` at it fails. Trap met: the first draft
  ended a hook's body at the next `export`, ran on into the un-exported `fetchRouteTripReports`, found
  `TRIP_REPORT_COLS` there and passed the broken case; the body now ends at any top-level declaration.
  - It has now caught that in **both directions**. #843: `car_to_car_minutes` was read by
    RouteDetail and not by ClimbMatch, so your car-to-car time showed while you typed (the
    form computes it), vanished on reload, and stayed visible to everyone else. #861: the
    reverse — `fa_ascent` and `developed` were read by ClimbMatch and not by RouteDetail, so
    `buildConsensus`' `faCredits`/`isDeveloped` could only ever credit a First Ascent to
    **yourself**, on a panel whose entire purpose is public attribution. The same hydration
    was also starving `TripReport` of `itinerary`, `sun_vote` and `sun_note`.
  - **`DERIVED` is the dangerous list, and #843 is why.** `car_to_car_minutes` sat there as
    "derived on both sides rather than round-tripped" — a claim requiring something to
    re-derive it on read, and nothing did (the only place `carToCar` is computed from the
    three legs is the LogAscent form, while typing). Proved by injection: restore that
    exemption *and* delete the read, and the script prints `ok`. **An exemption is a claim
    about the code**; if you cannot point at the deriving expression, it is not derived, it
    is dropped. Same standard as `check:field-renders`' `KNOWN` map.
  - `ROUTE_THIN` is the second hydration's exemption list and a **stale entry fails** — a
    column that starts being read there, or stops being written, is reported rather than
    tolerated. Only two entries are live; each names the reader it was checked for.
  - **`partners` is deliberately not hydrated onto the route page**, and this is measured
    rather than a taste call: `matchClimber` does
    `CLIMBERS.find(c=>c.name===nm&&ascent.partnerIds.includes(c.id))` against seed **integer**
    ids, so feeding it uuids takes that branch and returns `null` for **every** partner —
    strictly worse than the name fallback it uses today. The class
    the retired `check:crew-member-readers` exists for.
  - Scope trap worth knowing: `written` comes from the depth-1 keys of the payload **literal**,
    so the three columns `syncLogToDb` appends conditionally afterwards (`partners`,
    `belayed_by`, `gpx_track`) are not in it. They are tracked by `UNWRITTEN_OK` instead.
    Exempting them in `ROUTE_THIN` fails as stale — which is how that was discovered.
  - Fails closed twice over: `ANCHOR LOST` if RouteDetail's `return _tripRows.map(function(r){`
    is renamed, and a parse yielding fewer than 10 column reads is reported as a broken scan
    rather than a clean app.
  - Injection-tested, 4 cases for the second-hydration section, listed at the bottom of the
    script. Case 2 (drop a single column) took two attempts: `stars:r.stars,` occurs **twice**
    in `RouteDetail.jsx` and the first hit is unrelated, so a bare `.replace()` edited the
    wrong line and the run passed. It reported *"edit landed: false"* rather than *"guard
    missed"* — **prove the injection landed before believing what the guard says about it.**
  **A starless climb is still a climb (2026-11-18).** The hydration split your logs into `logs` and
  `condReports` on `stars == null`, but the rating is optional, so a starless Summit (1 of 14 live rows)
  became a conditions report. `check:log` now runs `isScoutRow` (`lib/tripReportRow.js`: tick
  `Conditions`, or no tick and no stars) over 5 rows, and fails if `scoutOnly:row.stars==null` or
  `if(row.stars==null)dbConds.push` comes back, or if fewer than 3 places call `isScoutRow(row)`.
  Injected both reverts: each fails naming itself.
- **`check:grade-votes`** (2026-12-09, theCrag audit item 2, migration 0661) guards CLIMBERS' GRADE:
  a log can name the grade the climber thinks the climb is (`climb_logs.grade_vote`), `route_stats`
  counts one vote a climber as `grade_votes`, and Overview › Route stats draws the spread with
  "Climbers say X" from 5 votes (`lib/gradeVotes.js`). It replays the summary on sample counts
  (ladder order, the LOWER middle vote at an even count, nothing under `GRADE_VOTE_MIN`, a grade off
  the ladder left out of the count), reads the ladders from `ClimbMatchCore.jsx`'s `ADDR_GRADES`
  (every voting discipline has one, every rung fits the 16-character CHECK), and holds the round trip
  by text: the log form saves `gradeVote`, App writes and hydrates `grade_vote`, `useMyLogs` selects
  it, `LOG_COLS_0121` knows it, and the NEWEST migration defining `route_stats` still returns
  `grade_votes` with `distinct on (user_id)`.
  **Why no number column:** `gradeNumFor` is too coarse to rank votes (V3-, V3 and V3+ all score 3;
  "Class 4" scores above "5.0"); the ladder's index is the order, so votes are counted per grade
  string and ordered in the app.
  **Cannot see:** whether the live database has 0661 applied (`check:schema` / `check:column-drift`
  do), or what a climber picks on screen.
  **Injection:** make the middle vote the UPPER one (`Math.floor(n / 2) + 1`) and the even-count case
  fails ("got 5.10c, want 5.10a").

- **`check:log-import`** replays IMPORT CLIMBS' rules (`lib/logImport.js`, theCrag audit
  2026-12-02) on sample files, with no browser and no database. It checks: quoted CSV cells
  (Mountain Project writes locations like "Central-East Cascades, Wenatchee, & Leavenworth"; a
  naive split moves every later column one to the right); MP's real header mapped to the exact
  columns; dates (ISO as it stands, a slashed column read day- or month-first by the WHOLE column,
  31 February refused); every tick word the importer writes being in the route's own
  `tickTypesFor` list, with the vocabulary READ from `ClimbMatchCore.jsx` rather than copied; and
  `judge()` treating two climbs of one name as a choice, never a guess. In build.
  - **Review of #4154 (2026-12-09), each held by a case:** a blank stars cell is no rating
    (`Number("")` is 0, which read as one star); `14-Jul-2025`, a date with a time and year-first
    slashes are read; `tickOrDefault` never writes a blank tick, over every list and word (a log
    with no tick and no stars is a conditions report, and section 5b fails if `isScoutRow` changes);
    an all-ISO column says `none`. Section 8 is WIRING, by regex over the sheet, `importClimbLogs`
    and App: the date order is derived from the chosen column, a new file clears the old, Find
    waits on `logsReady`, a hand-picked clash stays in the chooser, the insert does not throw, short
    returns count as failed, and a failed chunk is checked for what landed before any re-send.
  - **Injection case** (2026-12-02): renaming the importer's "Top-rope" to "Toprope" fails
    "MP TR is Top-rope" (got null). The reverse drift, `TICKTYPES` renaming the word, fails the
    same line, because the list is read from source.
  - **Cannot see:** the catalog lookup and the write (`findImportCandidates` / `importClimbLogs` in
    `lib/db-logs.js`), and whether a real site's export still uses the headers guessed here. Only
    MP's header is known exactly; theCrag and 8a are guessed from their usual names, and the sheet
    lets the climber correct any column. Routes store no MP id, so matching is by name + place.
- **`check:suggestion-discs`** asserts that Suggested climbs covers **every** discipline a
  climber logs, and that a climb they merely **looked at** is never described as one they have
  climbed. `suggestionProfile` used to end `Object.keys(byDisc).sort(by count)[0]` — it kept the
  single most-logged discipline and discarded the rest, so a climber logging 6 sport and 5 alpine
  got sport-only suggestions and a couple of new logs could flip the whole feed. Static (the pure
  functions are lifted from the real source and run with stubbed deps), so it sits in `npm run build`.
  - **Nothing caught it and nothing could.** Every identifier was bound, the section rendered, and
    the rows it showed were *correct for the one discipline it had picked*. A feed that is right
    about a third of your climbing looks exactly like a feed that is right — the same shape as
    `descent_text` being populated on 1,021 routes and rendered on none.
  - **The structural half is the important half, and no unit test can reach it.** The DB reader
    filtered at the **query** — `useSubtreeRoutes(area.id,{disc:profile.disc})` — so other
    disciplines were never fetched and no client-side ranking could have recovered them. A
    perfectly correct `suggestDiscSlots` returning three slots is worth nothing if the pool it
    ranks only ever holds one discipline. Section 2 pins the pool query as discipline-**blind**;
    the fix costs no extra round trip, because one mixed pool replaced one filtered pool.
  - **Comments are stripped before that scan**, and it is load-bearing: `DbSuggestedClimbs` now
    *explains* the rule in prose naming `{disc: profile.disc}`, so a scan that read comments
    would pass on the strength of the explanation. The trap `check:ci-cancel` and
    `check:correction-readers` both record. The slice is bounded at the next top-level
    `function ` so a `disc:` belonging to another component cannot be read as this one's.
  - **The honesty rule is separate from the coverage rule.** A discipline that is both logged and
    browsed must appear **once**, labelled logged — "you've been climbing X" and "you've been
    looking at X" are different claims and only one is true of a climb you have done. Browsing
    alone still earns a row, which is what lets the feed react to research before anything is
    logged; that is deliberate, not a leak.
  - Fails **closed**: a truncated source, a renamed function (`ANCHOR LOST`), or a missing
    `SUGGEST_DISC_MAX` are reported as a broken scan, never as a clean app.
  - What it does **not** prove: that the section is reachable on screen, or that an area has
    anything good to rank. Section 1 still stubs the grade scale.
  - **Section 1b runs the REAL ranking (2026-11-19)**, the whole block from `function gradeLabel(` to
    `const TRIP={` with `lib/grade.js`, because the stub hid three faults an audit on live rows
    found: the pool every slot shared was the area's first 120 climbs BY NAME (on Joshua Tree's
    8,238, names before "Ai"); `rankSimilarRoutes` took the five nearest grades WHATEVER the
    distance (a 5.7 sport climber at Index got 5.10a and 5.10c, a 5.6 alpine climber on Mount
    Stuart 5.10d and 5.11-); and `routeGradeVal` was an exact `indexOf`, so "5.10b/c" (about 1
    climb in 12 of a pool) scored as unknown. It pins the window (`suggestWindow`), the classic
    tie-break, the nearest-listed-grade lookup, the stated-grade slots, and that
    `suggestSlotQuery`'s range COVERS every grade the ranking keeps.
  - **That last check failed on its first run, on real code**: the range was read off the window's
    two end grades, and the YDS list is not in number order (5.10d is 10.9, the 5.10+ after it
    10.75), so a 5.10a climber's pool never fetched a 5.10d. The range is now the min and max over
    every grade in the window. Do not simplify it back to the ends.
  - **Section 2 was inverted, deliberately.** It pinned the pool as discipline-BLIND (the 2026-09
    fix for a pool filtered to the one busiest discipline). The rule both bugs break is *every slot
    is fetched for*, so it now counts one `useSubtreeRoutes(… slotOpts(i))` per slot up to
    `SUGGEST_DISC_MAX`, forbids `profile.disc`, and keeps only the FALLBACK pool discipline-blind.
    Raising the cap without adding a hook fails here, which is the point: hooks cannot loop.
  - **Protection and recency (2026-11-23).** Section 1b also pins that an X or R/X climb is never
    ranked (and section 2 that `fresh` keeps it out of the fallback list), that an R sits behind an
    unrated climb at the same grade, and that `suggestLogWeight` halves every two years so the centre
    leans to recent climbs. Four injections, each caught by name: drop the X filter, drop the R
    penalty, return a constant weight, and let X back into the fallback.
  - **Alpine, ice and mixed profile grades (2026-11-23).** The profile already stored an ice and a mixed
    grade (`climb_grades`, with aid); an earlier report in this work said it did not, from a grep for
    grade COLUMNS only. They now feed slots, and `PROFILE_GRADES` gained an Alpine entry stored the same
    way (no column, no migration). Section 2a pins the App memo, the Alpine entry and onboarding's
    `GRADED_DISC`. Six stated grades against a cap of three is why `suggestDiscSlots` takes `here`: a
    slot for a discipline the area lacks is dropped before the cap. Aid is deliberately not a slot: its
    scale mixes A and C grades, which a single window cannot range over.
  - **A logged slot with no centre borrows the profile's grade (2026-11-23).** Found by driving a real
    signed-in fixture account on the LIVE site, which no guest walk or stubbed test could: its one log
    is Mount Baker's North Ridge, alpine but graded on the ice scale, so the alpine slot's `gradeVal`
    was null and the ranking, with no centre, kept every alpine climb (5.10d and 5.11- for a profile
    saying Alpine 5.6). The guest walk had passed because the seed climber's logs all carry rock grades.
  - Measured non-finding, do not re-derive: `catOf` files a trad climb on a peak as alpine, so the
    alpine pool could miss a peak's trad lines. It is 4 routes of the 1,110 filed on the 535 busiest
    peaks of six states; the catalog already stores peak climbs as alpine. A fix was built and removed.
    A first count over fewer peaks read 0; it was not believed until a control with no discipline
    filter returned rows from the same query.
  - Measured non-finding: where an area has classics (Smith Rock, Red River Gorge, Joshua Tree,
    Hyalite) the rows were already right, because classics lead every pool. The faults showed where
    there are none (all of Washington) or the climber's grade is far from the area's.

- **`check:route-tags`** pins the route page's chip row (`RouteTagRow`, the one consumer of
  `lib/routeTags.js`): every real `routes.lists` string reaches its list chip, every chip agrees
  with `routeInList`, and — since 2026-11-05 — **only lists are drawn**. Static, in `npm run build`.
  - **Lists only (owner, 2026-11-05: "keep list membership tag and remove all the rest").** The
    character chips from `routes.features` (Exposed, Sustained, Slab… and any unknown value such
    as "Talus", which the fallback drew grey) and the two derived warnings (Glacier travel, Raptor
    closure) are gone from `routeTags()`; `FEATURE_TAGS`, `crossesGlacier`, `raptorClosure` and
    `derivedTags` were deleted with their guard cases. The guard's composition case now carries
    all three kinds of input and asserts the two list chips come back and nothing else. The
    `features` column stays (data intact, reversible); the *Style / character* editor in SuggestFix and the Add-route picker went with the chips the same day, since they wrote a field nobody could see.
    The paragraphs below record the derived chips' audit as it stood when they were drawn.
  - **Both derived chips fired on a bare word, and both were mostly wrong.** Measured over all
    211,716 routes: *Glaciated* sat on 659 and **328 crossed no glacier** — 170 on a place name
    alone (Glacier Peak Wilderness, the town of Glacier on SR 542, Glacier Basin), 109 on one
    access-rules line ("no burial or glacier deposition") copied onto sport crags and boulders.
    *Raptor closure* sat on 1,189 and **1,127 are closed by nothing**: a hedge on 568 Frenchman
    Coulee routes ("closures are sometimes posted"), "affects parts of this area" on 480 Exit 38
    routes, Beacon Rock's *South Face* closure on its West and Northwest faces, and Eagle Lakes /
    Bald Eagle Peak / "the Falcon Route". The user's report was Vesper Peak's North Face.
  - **Glaciated now needs evidence of TRAVEL**, read only from approach/overview/hazards (never
    access rules, permits or season, which regulate a whole area): crevasses, "glacier
    travel/approach/crossing", a travel verb landing on a glacier, a route NAMED for one, or a
    bergschrund on a mountaineering route. Names, views, negations, "instead of … Glacier" and
    falls "onto the X Glacier" are stripped first; the route's own "no glacier travel" wins; sport,
    top-rope and boulder routes never get it. Result: 360 routes — 333 of the 659 kept, and 27
    that never had it: 5 whose prose states crevasses, and 22 NAMED for their glacier that carry
    no prose at all (Eliot Glacier Headwall, Hotlum Glacier Route, Stuart's Ice Cliff Glacier).
  - **Raptor closure is judged clause by clause**: bird AND closure in one clause, not hedged or
    scoped elsewhere; a named wall ("Bridge Creek Wall") or face ("the South Face") applies only
    to routes filed there. Result: 62 routes, all Beacon Rock South Face.
  - **The regex is a heuristic, and the review was by hand.** Every drop and every keep outside
    mountaineering was read; the cases in the guard are the shapes that decided it. A new prose
    phrasing can still fool it — when a chip looks wrong, add the real string as a case first.
  - **Data defects it surfaced, since repaired:** the Bridge Creek Wall sentence rode inside a
    whole foreign `watch_out` on three out-of-state rock routes (a Leavenworth mixed-ice list on
    `co_highrise_buttress_left` and `ca_weasel_buttress_left`, an ice/avalanche list on
    `il_hubba_hubba`) — nulled by `scripts/oneoff/fix-foreign-watch-out.mjs`, backup beside it.
    Top Gun's alpine boilerplate had already been replaced by #1909.
  - **The chip row was removed by #1940 and restored the same day** at the user's request; that
    removal is what turned `check:field-renders` red (`lists` reached no screen).
  - **Stored `features`** (410 routes) were read against their own text by hand in 8 batches:
    13 chips were contradicted and removed (`scripts/oneoff/fix-contradicted-feature-chips.mjs`,
    backup beside it) — a chip taken from the NAME ("Notta Slab" is vertical), from a
    NEIGHBOURING line on the same peak, or a rock-feature chip on a Class 2-4 scramble. Six
    more, where the text disagrees with itself, were left alone. No guard can see this class.

- `check:area-edit-fields` also holds the area page's *Awaiting review* banner (`PendingAreaEdits`) to `areaValueLabel()` since 2026-12-25: it was the one
  reader of a held value the guard did not look at, and it printed a parking pin as "[object Object]" and an elevation with no unit.
- **`check:area-edit-fields`** asserts that the eight AREA fields a climber may suggest an edit to
  are **one list, read five ways**. **Since 0378** (the crag's parking pin, `parking_pin`) each SQL
  anchor is read from the NEWEST migration that defines it, not pinned to 0304/0319: a later
  `create or replace` is what a replay leaves standing, so a pinned read would keep passing on a
  list production no longer runs. One field may write several columns (`MULTI`: `parking_pin` →
  `parking_lat` + `parking_lng` + `parking_name` in one UPDATE, each checked), and a `pin` field
  must carry `fmt()` so its held value never prints `[object Object]`. Before 0378 (since 0319: the constraint in 0304; `apply_approved_area_field`'s
  allow-list and `update areas set` targets and `approve_field_contribution`'s area branch in 0319;
  the editor; the page; the owner's queue labels). It also refuses an `after insert` applier trigger
  coming back and requires the `after update of status … when approved` shape. The threshold rule
  ("N of 3") is gone with the rule it tested: area edits are held for the owner. Original wording: `AREA_EDIT_FIELDS` in `lib/areaFields.js`, the check
  constraint `contributions_area_field_ck` and the applier `apply_agreed_area_field()` in the
  `0304` migration (both its allow-list and the columns its `update areas set` statements write),
  the rows `lib/AreaSuggestFix.jsx` offers, and the values the area page renders
  (`lib/DbAreaBrowser.jsx`, `lib/AreaPageSections.jsx`). Static, in the build. Injection suite:
  `scripts/oneoff/inject-area-edit-fields-cases.mjs` (a field dropped from the SQL, a field added
  to the JS alone, a summary printing an object).
  - **Why it exists.** Area edits are `contributions` rows with `area_id` and no `route_id`
    (the column dates from 0002; Ranks and Top Contributors already counted such rows), applied
    by a trigger as 0210 applies grades. `areas` has no client write path, so the four readers of
    the field list can only agree by discipline — and the route page's four contribute guards are
    anchored on RouteDetail's `const FIELDS=[{k:` and ClimbMatch's `SS`, so they **cannot see this
    table at all**. This guard carries their three rules for it: shape (a months set clusters
    order-free, as SQL `area_field_norm()` does), summary (every `cur(area)` is a string — its
    first run caught the `text()` helper printing `[object Object]` for an object value), and
    threshold (the banner's "N of 3" is the applier's `win.n >= 3`).
  - **What it cannot see.** Whether the LIVE function matches the file (`check:function-drift`),
    whether the trigger actually fires (hand-run: suggest `aspect` on a crag with none and watch
    the row), and whether a renderer reads a field only to print nothing.
  Since 2026-12-16 it also holds the Review desk's printing of a held area value: `areaValueLabel("season_months", [4, 5])`
  must read month names with no digit (the desk showed *4, 5*, found in a live test), must return `""` for a field with no
  `fmt` so the desk falls back to its own printer, and both `review/ReviewDesk.jsx` and `review/DeskSections.jsx` must call it.
  It cannot see whether every display site in those files goes through it, only that each file uses it.
- **`check:area-page-honest`** asserts three things about the area page's new sections
  (2026-10-15): every `facts.push` in `AreaFactsCard` sits on a line gated `if (area.<col>` (a
  fact nobody stored is not printed — `check:untracked-factors`' rule) and, since 2026-11-25 (owner:
  every area fact shows even when empty, so a climber can add it), carries `else missing.push([label,
  field])`, with Season's own `if (!season) missing.push(`, and every missing field a key of
  `AREA_EDIT_FIELDS` (an Add that opened the sheet at nothing would fail); the old "has an empty
  state" rule was retired with the empty state; the CLIMBS HERE chart's
  headline is the sum of the bars it draws, and a remainder is said in words (`total > sum`) —
  `check:count-matches-its-list`' rule, on one card; and `lib/DbAreaBrowser.jsx` offers
  `maps/dir` exactly once (the GETTING THERE card replaced the bare `Directions` button, and two
  drive controls means one of them is the un-captioned one). Static, in the build; same injection
  suite. Its first run caught a code COMMENT containing the `maps/dir` literal — the rule is on
  the file, not the markup, and a comment counts; the comment was reworded rather than the rule.
  **Grade spread (2026-11-18).** The guard used to require the chart's "N of M list a 5.x grade ·
  K on other scales" line (`total > shown`). The owner removed that line and asked for a
  discipline picker, so the rule became: every scale the area has is a chip (`const scales`,
  including a scale missing from `SYS_ORDER`), the picked chip says `aria-pressed`, and the
  removed line may not come back. What it cannot see: climbs with NO parseable grade are on no
  scale and no chip; the CLIMBS HERE headline is still where the whole count is read.
  **One aligned line of grades (2026-12-25).** The owner disliked the 2026-12-23 answer to a crowded phone
  axis (every second label dropped to a second line). With more than nine columns on a phone the scale's
  prefix ("5.", "V", "M") is now printed once at the left and each column carries its number; the label row
  uses the bars' own `gap + "%"`, so label i is centred on bar i. The guard fails on a stagger (`twoLines`,
  a `paddingTop` keyed on `i % 2`) and on a label row with another gap. It reads source only: measured in
  Chrome at 320, 390 and 1280px over 16 rock, 19 V, 13 M, 7 WI and 5 Class columns, every label was within
  0.04px of its bar's centre, on one line, at least 2.7px from its neighbour.
  **Dropdowns on the website, and every grade named (2026-12-23).** The website draws the two
  pickers as `<select>`s, so the guard requires them to list `discs` and `scales` whole, as the
  phone's chips do, and requires a label under every column (every other one used to be blank).
  It reads source only: whether the labels FIT was measured in Chrome at 320, 390, 1023, 1024 and
  1280px (16 rock grades, 19 V grades, no overlap), not here.
  **One chip per discipline (2026-11-18, later the same day).** The owner asked for trad, sport
  and top rope as their own chips, and every discipline the area has. The guard now also requires
  `const discs` to keep a discipline missing from `DISC_ORDER` and the climbs filed with no type,
  the picked discipline chip to say `aria-pressed`, the columns to be the picked discipline's rows
  (`const mine`), the file to read `by_grade_disc` (0476), and no chip labelled "Rock". The scale
  anchors above still hold: they now guard the picked discipline's second chip row. What it cannot
  see: whether the database's answer carries `by_grade_disc` (a response without it falls back to
  scale chips only), and a route's SECOND discipline, which the rollup does not count.
  **A sliver is not a scale (2026-11-18).** A scale under `SCALE_MIN_SHARE` (5%) of the picked
  discipline's graded climbs gets no chip, so those few climbs are on NO chart: a deliberate
  exception to "no climb on a chart nobody can open", taken because the stray rows put a second
  chip row on nearly every discipline. The guard holds the bar at 5% or lower and requires the share
  to be measured against the picked discipline's own total.

  **Section 4 (2026-12-02): Latest from this area is on a PLACE.** Owner: not on the state page, more
  focused, and North Cascades is a good place for it. The guard requires ONE `<AreaLatestReports` mount, written
  `{showsLatestReports(area) ? <AreaLatestReports …`, and runs `showsLatestReports` (`lib/areaScope.js`) on eight
  rows: false for the world, a country, a state and an `is_grouping` row; true for a region that is a place, a
  region whose row predates 0569 (no column), a crag and a peak. Injection: replacing the gate with `true` fails
  it (checked by hand when it was built). **What it cannot see:** whether `is_grouping` is set on the RIGHT rows.
  That is a reviewed list (`audits/area-groupings/2026-12-02.md`, 134 areas), not a rule. A new catalog import can
  add a grouping nobody has flagged; re-run `scripts/oneoff/area-groupings-census.mjs --snap DIR --fetch` and read
  any name it proposes. **Measured non-finding, do not re-derive:** no size cut separates groupings from places.
  North Cascades spans 118 km, as does Washington's *Central-East Cascades, Wenatchee & Leavenworth* grouping;
  Connecticut's *Western Coastal Slope* grouping is 79 km, and one stray coordinate makes *Northeast Ohio*
  9,352 km.

- **`check:route-prose-format` (2026-11-25): a route field the edit sheet FORMATS is READ as
  formatting.** Owner note: "When edited climb, especially for sections that can be long paragraphs
  we should allow formatting options ... descriptions, approaches, descents". The audit of the sheet's
  eleven `long` fields sorted them by how their page section READS them. Formatted (RichEditor, no
  link button, read by `renderProse` in core): the description (`overview`), `approach`,
  `descentText`, `location`, plus a way in's notes and a climbing section's notes; Add a climb's
  description, approach, descent and location boxes too. Left plain on purpose: pro tips and beta
  (one item per line, drawn as tips), gear & essentials (parsed into a packing list), watch out for
  (merged into hazard lines by `knownHazards`), and the legacy short notes (when to go, rappel count
  note); a bullet or a bold marker there would be split apart or printed. Pitch notes stay one line of
  data. The guard checks the list, the editors (every one `noLink`, since 0530 refuses links in route
  text), Add a climb, each reader calling `renderProse` and none still running `splitParagraphs`,
  and `proseHasMarkup` against seven sentences; 7 injection cases. **What it cannot see:** a NEW
  reader of these columns elsewhere (the printed route sheet, `lib/routeSheet.js`, reads them through
  its own escaped `para`); grep `route.overview`, `route.approach`, `descentBeta(` when adding one.


**The lookup select (added 2026-12-02, audit).** Section 7 counts the parentheses of `IMPORT_CAND_SEL`. The first build shipped 7 opening and 6 closing: PostgREST answered every lookup with 400 PGRST100, so every row of every import would have read "Couldn't be checked". Type-check, lint and all of CI passed it; only a live read found it. Injection: drop the last `)` of the string and the check fails at depth 1.
- **`check:area-warnings`** holds the promises of a climber's AREA WARNING (0662, owner-approved 2026-12-09, theCrag
  audit item 4): a time-limited access or hazard warning on an area, live at once, marked "Reported by a climber",
  also waiting on the Review desk (Area warnings section, Keep / Take down). Static text reads of the newest migration
  defining each object plus `lib/areaWarnings.js`, `lib/db-contributions.js`, `lib/AreaWarningSheet.jsx`,
  `src/components/AreaWarningsBanner.tsx`, `AreaPage.tsx` and `RouteOverviewTab.tsx`; in `npm run build`.
  - **Rules (13):** `area_warnings_at` returns no contributor column, is definer + `pg_temp`, granted to anon and
    authenticated, drops rejected and expired rows, walks ancestors by `areas.path @>`, newest first; the RESTRICTIVE
    read policy keeps the rows from everyone but the raiser and a reviewer (a KEPT row would otherwise be public,
    contributor uid included, under 0530's "approved" branch); the shape CHECK caps `ends` at `starts + 180`, needs
    `ends >= starts`, an area and no route, 10-400 characters on one line, and is coalesced to false; the kinds in
    `AREA_WARNING_KINDS` are the kinds the CHECK accepts; `guard_area_warning` caps 5 per rolling 24 hours, BEFORE
    INSERT; `resolve_area_warning` is admin-only, pending-only, revoked from anon, and tells the raiser on a take-down;
    `useAreaWarnings` throws its error and `contributionsReaders` names `["area-warnings"]`; the banner prints
    "Couldn't check for access warnings" on a failed read, "Reported by a climber", no name-shaped field, and its
    dates through `shortDate`; the sheet sends `starts: localYmd()` and claims sent only after the write; both pages
    draw the banner (the area page under `</ScreenHero>`).
  - **Its injection cases run on EVERY invocation, in memory** (20 cases, no file is edited, so it cannot collide with
    `check:injection-anchors` or a parallel build). A case that does not change its text fails as "never landed", and a
    rule with no case fails. Two cases first read clean because `String.replace` hit the phrase in the banner's header
    COMMENT, not the JSX: a phrase that also appears in a comment needs `replaceAll`.
  - **What it cannot see:** it reads text, not behaviour. That the rate limit or the CHECK actually refuse a row is the
    database's to prove (`check:migration-replay` only proves the migration applies); the banner rendering is the
    browser walks'. The Review desk queue is not covered here.


**List pages round 5 (2026-12-25).** The Sierra Peaks Section was worked for the first time, with SummitPost still unread (an automated check refuses it, and one research agent fetched it twice against the rule and used nothing from it): Sierra Club section write-ups, trip reports, land-manager and trail pages instead. 24 Sierra worklists (`ctx-sps/`), two for peaks whose page route changed (`ctx-summit/`) and seven retries of routes that came back empty before (`ctx-retry/`); 35 agent runs, two at a time. `scripts/oneoff/list-pages-round5-merge.mjs` merges a batch prefix into an apply file, skips fields an earlier apply file already wrote, holds 22 rewordings the copy check asked for (`SUB`), and reads the review drops from `round5-drops.json` (184, each with its reason). The review rule for a season was tightened: months are accepted only from a page about the route itself, its approach trail or its trailhead road, never from a peak-level guide page, a range-wide page, a forecast page or a guide company’s trip dates; that is why `season` is still the most-missed Sierra section. Applied with `enrich:apply --pace 1000`, every row verified on re-read: `apply-r5-fix.json` (6 routes, 8 fields: corrections to round 4), `apply-r5a.json` (39 routes, 116 fields), `apply-r5b.json` (59, 184), `apply-r5c.json` (93, 303), `apply-r5d.json` (28, 42); each has a `rollback-*.json` beside it. `scripts/oneoff/list-pages-round5-hand-patch.mjs` made the ten corrections enrich:apply cannot (`hand-patch-1.json`, rollback beside it): Lamarck, Young and Hale Class 1 to Class 2, Recess Peak Class 2 to Class 3, Jah Man 5.10c to 5.12c (the 2020 rockfall replaced its start), Diamond Peak’s gain 8,860 to 7,100 ft, Koip Peak’s approach (it described the Gem Lake side under a Parker Pass route), and the descriptions of Bugaboo Spire’s East Ridge, Carter Dome and Liberty Spring Trail. `audit:list-pages` now picks a peak’s page route only among routes that reach the summit (`reachesSummit`), as the list rows do; 16 peaks changed page. Missing fillable sections went from 1,456 to 826; filled share by list: Sierra Peaks Section 35% to 68%, New England 82% to 87%, Centennials 91% to 94%, Idaho 12ers 92% to 97%, Desert Towers 63% to 68%, the rest within three points. Left empty on purpose: trailhead and summit pins (the map already draws the peak’s point and a derived trailhead, `lib/mapAnchor.js`) and gear on walk-ups (a Class 1-3 route has no rack). Noticed and not changed: San Joaquin Mountain’s gain (2,600 stored, about 2,900 worked out from round trips), Mount Baldwin’s round-trip distance (pages run 13 to 16 miles), Lippincott’s gain (no page gives one).

**List pages round 4 (2026-12-25).** Round 3's note below is wrong about the Fifty Classics: its worklists `ctx3/ctx-04..08` (43 Fifty Classics routes, 12 Desert Towers) were never opened by an agent, so "source-dry" described three files, not eight. Round 4 (`research-data/list-pages-2026-12-25/`, brief in `BRIEF.md`) researched those and the lists never worked before (New England 4000-Footers, the rest of the Idaho 12ers and California 14ers): 149 routes in worklists, 13 agent runs. `scripts/oneoff/list-pages-round4-merge.mjs` merges the batch files into `apply-fifty.json` and `apply-peaks.json` and holds every review drop with its reason (a first-ascent party's story, a figure from another variation or trailhead, a sum of legs, a season no page fixed). Applied 2026-12-25 with `enrich:apply --pace 1000`, every row verified on re-read: 33 Fifty Classics routes (58 fields), 93 peak-list routes (356 fields), and a closure notice on Shiprock (`apply-shiprock.json`); rollbacks `rollback-fifty.json` and `rollback-peaks.json`. Eleven sentences the copy check refused were reworded in the merge script (`SUB`). The seven fillable sections went from 2,052 missing to 1,632; filled share by list: New England 20% to 83%, Idaho 12ers 67% to 92%, Fifty Classics 64% to 80%, Desert Towers 52% to 70%, California 14ers 73% to 78% (it gained three peaks). A second wave the same day (`ctx-wave2/`, `apply-wave2.json`, `rollback-wave2.json`) took the Colorado 14ers, Centennials, Adirondack 46 and the three new California summits: 103 routes, 177 fields, mostly `season`. After both waves 1,420 of the seven sections are missing (2,052 before): Colorado 14ers 98%, Adirondack 46 94%, Idaho 12ers 92%, Centennials 91%, New England 83%, California 14ers 82%, Fifty Classics 80%, Desert Towers 70%, Sierra Peaks Section 36% (not worked: see the SummitPost note above). Mount Bross's area got a closure note (`scripts/oneoff/bross-closure-note-2026-12-25.mjs`). What stays empty after it: trailhead-to-summit gain and distance on expedition and big-wall lines (no page states one), and season on most New England trails (no page fixes months).

**List pages round 3 (2026-12-17).** Fifty Classics, Desert Towers, California 14ers leftovers, Idaho 12ers and Cascade volcano worklists (`research-data/list-pages-2026-11-26/ctx3/`, 91 routes): only 6 routes had a field a page for THIS line supported (`batch3-apply.json`, rollback-apply6.json); 3 agents opened pages for 36 routes and the rest returned nothing usable (SummitPost-only descriptions, shared-trailhead figures belonging to another line, season never stated). Do not rerun without a new source such as a licensed guidebook.
- **`check:crowds-solitude`** (2026-12-25) guards how the log form's Crowds answer reaches CROWDS & SOLITUDE
  (`lib/crowds.js`). Until then the answers filled only the *Climbers report* box: the Solitude stars were the
  stored `crowds.solitudeRating` whatever climbers said, private reports were left out, and a conditions-only
  report counted as a climb in *Busiest days*. It reads the form's own answers from `COND_ENUMS.crowds`, so a
  renamed answer fails instead of silently no longer counting. It cannot see whether the panel is mounted
  (`check:field-renders` renders it).
- **`check:unsent-logs`** (2026-12-25) guards the log form's saves. It runs `lib/unsentLogs.js` against the in-memory
  IndexedDB (`scripts/lib/idb-shim.mjs`): newest copy wins, an older save's drop or refusal leaves a newer copy alone,
  each account sees its own, photos return. It compares `lib/logLimits.js` with the schema's checks, and reads the
  seams from the source: kept before sent, the insert carries its own id, a repeat of that id is an update, *Remove
  track* sends null (`merged.gpxTrack` is tested against `undefined`: testing for any empty value put the removed track
  back), and the three logbook reads page past PostgREST's 1000 rows. **Cannot see:** the flow in a browser. For that
  run `node scripts/oneoff/probe-log-save-queue.mjs` (sections F to I), which answers the network itself and needs no database.
  Since 2026-12-26 it also reads the seams of the topo photo kept on the device (`lib/unsentTopos.js`: kept before sent, its own id, kept on a connection failure) and of the track taken back from review (`withdrawMyWaitingTrack`). It reads source text only for these; that the photo really waits and is sent is `scripts/oneoff/probe-log-form-sections-and-attachments.mjs`, section F.
- **`check:report-leads`** (2026-12-25) guards two things from the owner's log-form note. (1) `lib/reportLeads.js`,
  bundled with the app's own functions and run over made-up reports: a lead is raised only where the page is blank on
  that fact; a camp name, a plan, gear notes and a write-up come only from a PUBLIC report, while a private one counts
  toward rappels and a hazard chip; two partners logging one day, or one climber logging twice, are one party; no lead
  carries a sentence a climber wrote. (2) The form's wiring, by reading the source: the short ropes, the glacier chips
  (and that no chip already stored on logs was renamed), the open-at-top scroll, a saved log opening on The climb, the
  people picker in Your party, the Edit on every Completed row, the desk section, the plan picker. It cannot see a
  screen: whether a section really lands at the top is the probe's job
  (`scripts/oneoff/probe-log-form-sections-and-attachments.mjs`, a built copy and a quiet box). It also checks
  that every rope the form offers is one `route_private_conditions` hands on (the newest migration defining it, 0692),
  so a private report's short rope is never dropped.
