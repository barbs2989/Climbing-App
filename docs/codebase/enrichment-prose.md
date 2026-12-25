# Enrichment prose must not be written into a display field

Moved verbatim from `CLAUDE.md`, which keeps a one-paragraph summary of the rule and points here.
Read this before doing the kind of work it describes. Where the text says "this file" it means the
project documentation as a whole — `CLAUDE.md`, `docs/codebase/` and `docs/guards/`.

A research pass has one job that keeps going wrong: it answers the question it was asked
and writes the *answer paragraph* into a column the UI renders as a **label**. The column
is then correct — the prose is accurate, sourced and useful — and the screen is broken,
which is why nothing catches it. Every guard the repo has asks whether a column is
populated; none asks whether what is in it is the right *shape*.

Three columns have taken this and all three now have a reader-side defence. **Write the
value, put the reasoning somewhere else.**

- **`season` is a WINDOW, not an explanation.** It is rendered in the route header strap
  beside elevation and pitch count (`8,815 ft · 6p · Jul-Sep`). Enrichment has written up
  to 232 characters into it (`wa_hourglass_gully_winter`), and a paragraph about snow
  bridges then wrapped over the cover photo and pushed the header open. WA currently has
  **14 `season` values containing a parenthetical** and many more that are a whole
  sentence — `"Late May–June is most commonly reported, when snow still covers the couloir
  and brush; by mid-summer the couloir is loose talus/scree"`. Write `"late May-Jun"` there
  and put that sentence in **`best_season`** or `seasonal_guidance.monthBreakdown`, which
  exist for exactly this and are rendered as prose on the Conditions tab.
  `seasonShort()` in `RouteDetail.jsx` defends the header by matching a month range and
  falling back to a cut at `;`/`.`/`(` — but it is a *repair*, and it can only ever show
  less than what was written.
  - **Audited 2026-10-24 over all 1,035 non-null values**: 14 still read wrong in the header —
    9 cut mid-sentence (`"Summer only, and typically…"`), one that lost its end (`"Late May"` from
    `"Late May (when the White River Road opens) through August"`) and one that INVERTED the row
    (`"good in cold weather; avoid May-Sep"` showed `"May-Sep"`). The rows were rewritten to the
    window (`scripts/oneoff/fix-header-season-windows.mjs`); `seasonShort` now skips a window its
    own clause negates (`avoid`/`not`/`except`/`outside`), and `seasonTidy` spells every month
    pair one way. Re-run the audit after any enrichment batch that writes `season`.
  - **Shortening is only half a fix; audit what the box ACTUALLY SAYS afterwards.** When the
    same defence was pointed at `approach_variants[].season`, **15% (132 of 885)** fell through
    to its last-resort truncation and read as nonsense — `"Roughly January through the e…"`,
    `"Same window, and only with th…"`. Three causes wanting three different repairs: **25%
    already fitted 48 characters** (the 30-char budget is a HEADER-STRAP constraint, and the
    approach pill owns its own row — `seasonShort(s, max)` now takes a per-call budget); **38%
    had a real window whose ends are SEASONS not months** (`"August to autumn"`, `"Late summer
    into early September"`); **37% genuinely long**, which now truncate on a **word boundary**
    so the pill reads as a sentence that stops rather than a bug. **132 → 44 (15% → 5%)**, both
    mechanical causes at zero.
  - **WIDENING THE PRIMARY PATTERN CAUSED A REGRESSION, and only measuring the OTHER caller
    caught it.** The rungs run window → clause-cut → truncate, so a widened window **preempts**
    values whose first clause was already the better answer:
    `"Summer (rock) or late winter-spring (ice/mixed)"` showed `"Summer"` and became
    `"late winter-spring"` — the strap telling a climber a summer rock route is a winter route.
    The season-word pattern is therefore a **separate, later** fallback tried only after the
    clause cut fails, never a widening of the first. Header diffs went 13 → 8, and the remaining
    8 are all word-boundary improvements.
    **When you change a shared display helper, diff the other caller's output over real data** —
    `scripts/oneoff/verify-season-short-header-unchanged.mjs` loads the function from a git ref
    and from the working tree and compares across every distinct catalog value.
  - **Point the audit at the surface it claims to describe.** That audit called
    `seasonShort(full)` with the default 30 while the app passes 48, so it was measuring the
    header strap while reporting on the approach panel — its "already fits" bucket stayed stuck
    at 33 until that was corrected.
- **`grade` is a GRADE.** It reaches the compact route rows on an area page and the header
  pill, where there is room for `5.9` and not for `"5.11b/c (6c+ French, E4 6a British)"`
  or `"4th class, described by guidebook sources as 'probably low 5th to most'"`.
  `shortGrade()`/`gradeDetail()` in `lib/grade.js` split them, and the qualifier renders in
  the GRADES panel on the route page — so the words are not lost, but the split is done by
  a list of cut tokens and a new phrasing can defeat it. Put the qualifier in
  `pitch_detail[].notes` or `beta`.
- **A field with nothing known is NULL, never a sentence saying so** (owner, 2026-12-24). About 2,300 WA and AZ
  climbs held "Route-specific crux not recorded.", "Season not specified; check current conditions." or "Aspect not
  specified." It prints as the fact, hides the add prompt, and outranks the crag's own season and walk-in.
  `scripts/lib/states-nothing.mjs` refuses it in `enrich:apply`. The same census (nightly snapshot, no DB) cut
  `routes.rock` to the rock type (4,367 climbs; `rockName()` in `lib/rockType.js` holds it on screen), `aspect` to
  compass letters or `varies`, `prot_rating` to PG/PG13/R/X, `rope_type` to the type (length is `rope_length_m`, the
  reasons are `rope_note`) and `areas.parent_peak` to the name. Undo: `scripts/rollback-rock-type-only-2026-12-25.json`
  and `scripts/rollback-value-fields-2026-12-25.json`. **Measured clean or already split by the reader, don't redo:**
  `rock_grade` / `ice_grade` / `aid_grade` (`gradeDetail` prints the words under the chips), `emergency.county`
  (`countyPlace` reads the county; the card's County row prints the sentence), `face`, `season`, `areas.rock` / `aspect` / `avy_zone`.
- **`itinerary` (the Trip plan) is a STRUCTURE, never prose** (owner, 2026-11-11: "text only plans
  convert day by day, make that a rule in the app when we do other routes and states"). 310 rows held
  a prose string on 2026-11-11 (283 shown on a peak route's Plan tab, 27 on trad/sport rows that show
  no plan); the page could only guess days from "Day 1:" markers and show no figures. All were
  converted (`scripts/oneoff/apply-trip-plans-2026-11-11-wave2.mjs`): researched day cards where the
  conversion cleared the bar, otherwise the prose split at its own Day markers with each day's text
  kept whole. The rule is `lib/itineraryShape.js`: stored plans must be `{ days: [ … ] }` with typed
  figures; a NEW or converted plan must also clear `{ complete: true }` (every day titled, <= 60
  characters, with hours, miles or gain). Road, gate and closure sentences never go in `cal` — they
  belong to GETTING THERE. Enforced by `check:itinerary-shape` (build), `audit:itinerary-shape`
  (live) and migration 0409 (the database).
- **`rappels` is prose today and reads like a count.** Every WA value is a sentence
  (`"~5 single-rope rappels, approximately 400 ft total, down the NE Face"`,
  `"Variable — downclimb/short rappels on West Ridge itself, or ~5 single-rope raps via
  East Ledges/NE Face"`). There are also `rappel_count_note` and `rappel_detail` columns.
  A UI that wants "how many rappels" cannot get it from any of them without parsing
  English, and a parse that reads "~5" out of the second example is **wrong** — that route
  is a downclimb unless you choose the East Ledges descent. If a numeric rappel count is
  ever needed it has to be a new, explicitly-nullable column, and `null` must mean
  "depends on the descent chosen" rather than defaulting to 0. See
  [[fail-open-coercion-hides-missing-data]] for why the 0 would be the dangerous part.
  - **"Every WA value is a sentence" is MEASURED NOW, and understated: it is every value in the
    CATALOG.** `scripts/oneoff/measure-rappels-column-shape.mjs` reads the whole column rather than
    the WA subtree — **733 of 733 rows are strings**, no objects, no numbers, no arrays.
  - **That is what makes `fmtRappels`' unit branch DEAD, and it is why the unit census flags it.**
    That helper returns early on `typeof r!=="object"` and otherwise renders `r.lengthM+"m"` or
    `r.lengthFt+"ft"` — a unit chosen by WHICH COLUMN the value came from rather than by the
    climber's setting — reaching `rappelNoteText` and the TECH STATS *Rappels* tile. It is a
    **false positive** of `measure-imperial-unit-literals.mjs`, not a defect to convert, because no
    row can reach it. **The measurement is the tripwire**: the day something writes an object here,
    the branch arms itself and shows metres to an imperial climber, so re-run the script rather
    than re-reading this sentence. Same discipline as the `sling_rack` shapes — *a claim about the
    stored shape is a claim about the DATA*, and this file records being wrong about that before.

- **`bivy[].capacity` / `.water` / `.permit` are CHIPS, and the camping enrichment filled all
  three with paragraphs.** Measured on the live catalog: median **130 / 136 / 297** characters
  and up to **1,386**, so **5,001 / 5,008 / 5,020 of 5,083** sites carried prose inside a
  rounded pill (`borderRadius:20, padding:"2px 9px"`). The panel reached **15,796 characters**
  on one route and was always fully expanded on a 390px phone. This is the same defect as
  `season` and `grade` above, committed by a pass that had *read this section* — the two named
  columns were avoided and three unnamed ones took the identical hit, because the rule was
  remembered as a fact about `season` and `grade` rather than as a question to ask of any
  column. **Ask the question of the column you are actually writing.**
  - Defended reader-side, the way `seasonShort()` and `shortGrade()` defend theirs: the pill is
    gone, the sites are **collapsed** to name + elevation + type, and the prose renders as a
    labelled block inside the disclosure. `check:camping` pins both directions — prose out of
    the default view, and prose still *selected* by `campDetail()`, since a disclosure that
    stops selecting has not hidden the data, it has deleted it.
  - **A derived "water · no permit" summary line was designed, measured and REJECTED**, and the
    measurement is worth not repeating (`scripts/oneoff/measure-camping-verdict-vocabulary.mjs`).
    A keyword rule leaves **44% of permits and 30% of waters** in no bucket at all, and where it
    *does* fire it is wrong in the dangerous direction: *"Free self-issued wilderness permit at
    the Killen Creek trailhead"* reads as **no permit** to any negation rule, and a self-issued
    permit is one you still have to fill in. Being wrong about a permit costs a fine; being
    wrong about water sends a party up dry. Same refusal as `rappels` above — **do not read a
    fact out of English prose**, least of all a safety- or money-adjacent one.
  - The measuring script's own first-clause splitter cut *"Cascade Volcano Pass (Mt. Adams)"* at
    the abbreviation, which is the tokeniser trap `audit:approach-scope` already records. **A
    count is only as good as its tokeniser**, including the count you are using to decide
    whether a rule is safe.

- **`approach_logistics.trailheadDirection` is how to DRIVE there, and it ends AT the trailhead.**
  The TRAILHEAD card prints it under the trailhead's name beside *Drive here*. **230 routes** had the
  walk in it, e.g. *"…at the end of Harts Pass Road: backpack ~13 miles via the Whistler Cutoff"*,
  *"From Paradise: Skyline Trail to Camp Muir"*, a bare *"North"*. Most came from hand-written
  enrichment SQL. Name the start and the road to it, and put the walk in **`approach`**.
  `check:sql` now refuses a file that writes the walk here, the card hides such a value, and
  `check:trailhead-direction-shape` holds the rule (its entry is in `docs/guards/route-page.md`).

The rule generalises: **before writing a researched string into an existing column, look at
where that column renders.** `npm run check:field-renders` will tell you; a column that
reaches a header, a pill, a chip or a table cell takes a value, and its explanation belongs
in the prose column beside it. Note what that guard could **not** catch here: it asks whether a
column reaches a screen, and all three of these did — correctly, in full, in the wrong shape.
**Reaching a screen and fitting the element it reaches are different questions.**
- **`approach_variants[].primary` says which way in MOST PARTIES TAKE, and `approach` is ITS
  long form.** Since 2026-09-24 the Plan tab has one APPROACH section: the variant with
  `primary:true` (else index 0) is drawn first and badged *Most used*, and the route's `approach`
  paragraph renders **inside that card** as its full description. So with two or more ways in:
  mark exactly **one** `primary:true` (the writer refuses two) — an unmarked route shows NO badge —
  and if `approach` describes a different way in than the most used one, mark that variant
  `longForm:true` so the paragraph and the route-level miles/gain hang under the right card. Give every variant a `season` that says why you would pick it over the main one —
  two variants that both read `"Jul-Sep"` leave a climber no reason to choose. A crossing only
  shows its *Stream crossing* chip when it is in that variant's `hazards`, not its `notes`.

## Every word must be our own

Facts may come from Mountain Project, a blog, a guidebook or a trip report; the sentences may not.
The owner set the rule on 2026-10-01 — reword so nobody could tell where it came from, keep it
accurate, and name no source — and #2142 rewrote 292 copied strings that day. Grades, lengths,
pitch and bolt counts and anchor types are facts and can be stored as found. Pitch notes,
approach, descent, hazard and overview text cannot: deleting words from the source's sentence while
keeping its order is not a rewrite.

- **Enforced at the write, since 2026-10-24.** `enrich:apply` fetches every URL in the batch's
  `review.sources` and refuses a string that shares a run of 8+ words with one of them
  (`scripts/lib/source-overlap.mjs`). It was added because the brief alone did not hold: the
  #2655 pitch wave, written under "do not copy any run of 4+ words", shipped 74 strings on 21 of
  its 25 routes that repeated their sources, rewritten by `audits/pitch-rappel-detail/2026-10-24-copied-prose-rewrites.json`.
- **List the pages you read.** A batch with no `review.sources` is checked against nothing, and a
  source that will not load (SummitPost and theCrag refuse scripts) is warned about, not counted as
  clean. Research from a book or a non-loading page still has to be reworded by hand.
- **Check a batch before review:** `npm run audit:copied-prose -- <batch.json>`.

## `partner_requirements`: ask for the grade the route IS

The route page's **Partner requirements** panel prints `experienceLevel` and `requiredSkills` a
scroll below the grade, so a lead grade written there is a second answer to *how hard is this?*
Liberty Bell's Overexposure, a 5.8, read *"Strong 5.10-5.11 free climber"* (owner, 2026-10-28;
the row had been corrected in #1965, and the class had never been measured).

**The standard.** The leader should lead the route's crux grade **solidly, in its style** (trad or
sport), at a crag. For alpine terrain (boots, a pack, commitment, route-finding) ask for **one step
of margin** and say so: *"Solid 5.8 trad leader; 5.9 at the crag gives margin."* A step is a number
grade through 5.9 and a letter from 5.10a up. Followers need to follow the crux grade cleanly. Never
ask for a grade more than one step above the route, and never name a grade below the crux unless
the text says how the crux is passed (aided, French-freed, an optional variation).

**Why that standard** (researched 2026-10-28): guide services set the alpine-rock bar at the grade
of the objective, not above it (an alpine 5.8 course asks you to follow 5.8; the Matterhorn asks for
5.7 in boots; AMGA alpine-guide candidates need 5.8 alpine leads). The common rule of thumb among
climbers is to lead about a grade below what you top-rope, because leading adds the fall and the
gear; nothing published asks for two or three grades of headroom on lead. Mountain Project and
theCrag print no partner requirement at all; this panel goes further than they do, so it has to be
right.

`npm run audit:partner-grade` lists rows that ask for more than one step above the route, less than
its crux, or a 5.x lead on a route with no 5.x grade. Read each row before rewriting it.

## `beta` is how the climb goes; a plan fact goes to its own section

**`routes.beta` is the BETA card**: how the moves go, the crux, rests, route-finding on the climb.
What a party needs to *plan* has its own section in the Plan body (the Plan tab on a peak route,
lower on Overview on a crag), and a fact filed in beta instead is either printed twice or missing
from the section a climber looks in (owner note 2026-11-26: "Audit the beta section and see where
things might overlap to the plan section and move to the plan section").

| what the sentence says | where it goes |
|---|---|
| getting from the car / trailhead / camp to the base | `approach` (APPROACH) |
| getting off after the top | the longer of `descent` / `descent_text` (DESCENT) — **but not on a single-pitch crag line**: it has no DESCENT section (owner, 2026-11-11/18), so "lower off" stays in beta |
| what to bring (cams, nuts, sizes, draws, slings, ropes) | the RACK source the card already reads: `rack_items` rows, else `detailed_rack`, else `rack` (never add `rack_items` to a route whose rack is `detailed_rack` / `pro_needs` text: rows replace it on the card) |
| a whole-route bolt count / the anchor / where on the wall | `bolts` / `anchor` (≤ 80) / `location` (≤ 160) — COPIED, the beta sentence stays when it says where |
| a named camp | a `bivy` site |

Keep in beta: a sentence that mixes the fact with the climbing ("climb past six bolts to a roof"),
a gear sentence that gives a reason or a place on the climb, a camp named as a starting point, and
time figures. The 2026-11-26 pass (`audits/beta-to-plan/`, `scripts/oneoff/apply-beta-to-plan.mjs`)
read all 3,928 routes that store beta; its counts and decisions are in that folder's README.
