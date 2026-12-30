# The route page

Rendering of a route's own page: bare routes, enriched columns reaching a screen, token-shaped boxes, provenance, the summit briefing, route breakdown, trailhead directions, the access checked date, wildfire, gear.

Part of the guard notes — see [README.md](README.md) for the full index.

- **`check:bare`** renders the real `RouteDetail` with `react-dom/server` for a route that
  has **no enrichment** — name, grade, pitches and nothing else — across every discipline ×
  sub-tab, and asserts the screen states what it does not know. It exists because `check:ui`
  walks exactly **one** route detail and the route it samples is an *enriched* one, so the
  shape almost every route actually has was the one shape nothing rendered. Enrichment
  reaches ~648 of 5,477 alpine-scope routes; catalog-wide it is 1,023 of 205,492. Two bugs
  shipped straight through that hole: **#641** (`scarfHrs` coerces `+distKm||0`, so "no
  approach data" and "a zero approach" were identical — Total/Est. summit/Est. return added
  a 0.0hr hike leg and the return tile went **green**, an affirmative "you're down before
  dark" with the walk in *and* out counted as zero, and the "After dark" warning could never
  fire) and **#655** (the sport/trad/bouldering safety advice sat behind the Safety tab,
  which was hidden for exactly those three disciplines). **Those per-discipline boxes are now
  REMOVED by user decision** — "Spotting & landing", "Clipping & lowering", "Gear & anchors" and
  "Watch out for on this type of climb" were the same canned lines on every route of a kind,
  advice about climbing in general rather than this climb — and section 3 pins that they stay
  gone on every discipline. The sport bolt-problem reporter survives: it acts on this route.
  **Section 7 (2026-10-31): a boulder line is a PROBLEM.** Every tab of a bare boulder problem, and of the same
  problem with a description, a season and one report (the branches a bare row never opens), must not say
  "route" in visible text or in an aria-label / title / placeholder; "route-finding" and "Route finder" are
  allowed. Its anchor is the filled problem's *Problem description* card. Injection: put "Route description"
  back in `RouteOverviewTab` and it fails twice (the word, and the lost anchor). It cannot see a string that
  renders only with data it does not seed (a photo, a topo, a crew), nor the forms (LogAscent, AddRoute,
  SuggestFix), which were fixed by reading. A ConsensusPanel string is gated on `VOLATILE_DISC`, which has no
  bouldering, so an injection there is correctly silent.
  Both were invisible to a guard that
  only renders a populated route. Gated by `npm run build`. Injection-tested: restoring the
  pre-#641 file trips 6 assertions, and renaming a UI anchor trips `ANCHOR LOST` rather than
  silently passing. **Effects do not run under `renderToStaticMarkup`**, so anything animated
  (`CountUp`) renders its initial `0` — never assert on those numbers.
  - It also pins **where the nearby-fire panel lives**: first section of the Safety tab, on every
    route, and nowhere else. That needed a **located** fixture — `bare()`'s area has no `lat`/`lng`
    and `FireNearRoute` renders nothing without a coordinate, so every other render here is of a
    route where the panel is correctly absent. Match its loading line, **never its "Fire & smoke"
    heading**: the Safety tab's forecast list links `Fire & smoke — AirNow`, and an injection that
    removed the panel from Safety entirely passed on the strength of that link.
  - **Plan and Safety are gated differently, and it asserts both.** `showPlan` is content-gated;
    the Safety tab is **unconditional**. An empty Plan tab promises an approach and a descent and
    delivers a blank, but the Safety tab is never empty — the forecast
    links and the fire panel all render without the route carrying one safety field of its own.
    While Safety was content-gated too, 99.5% of the catalog had nowhere to show a live wildfire.
    `hasSafetyContent()` is gone; `hasPlanContent()` stays.
  - **ROUTE FACTS, section 6 (2026-10-01).** CRAG is five disciplines now — `toprope` and `aid` are
    crag routes (RouteDetail's `CRAG_CATS`); before, they fell into the alpine layout and a bare one
    printed "Season TBD". On every crag discipline a BARE route must gain no fact row and no
    "Season TBD"; an enriched one must show every row WITH its value (a label alone does not pass);
    the header strap prints NO season on any discipline (owner, 2026-11-18; until then this section asserted the season REACHED the strap) and a protection rating stored on the grade ("5.9 PG13") is its own pill right after the grade pill; and a crag route whose `pitch_detail`/`climate` cannot open a
    Plan tab shows them on Overview — and only there, so a route WITH a Plan tab must not repeat them.
    Injection-tested: removing the Season row, reverting the strap, and reverting `cragOnly` to three
    disciplines each fail by name.
  - **GEAR BETA reaches the rack card on every roped discipline (2026-10-14).** #2363 took a logged
    ascent's `gearBeta` out of CLIMBER BETA so one fact was not two boxes, and "moved" it into a
    `sport` branch of `RouteGearCheck` — which is mounted only OFF `CRAG_CATS`, so the branch could
    never run and on trad, sport, toprope and aid the gear beta reached **no screen**. Nothing here
    saw it because a bare route carries no `activity`. `RackBetaList` is now the one list, at the
    foot of `RouteRackBox` (alpine, Plan) and `CragRack` (crag, Overview, placeholder card included),
    never on bouldering. The section renders a sentinel gear beta on each and asserts it appears
    **exactly once**, under "Rack beta". Proven against the pre-fix `RouteDetail.jsx`: 4 failures,
    one per crag discipline, alpine still green.
  **ONE SEASON section (2026-11-25):** it also asserts the Conditions tab has exactly one SEASON heading, none of
  SEASONAL GUIDANCE / CLIMATE & SEASON / ROCK & SEASON, the season window printed once (the crag's months on a crag,
  the route's own on alpine), the climate inside SEASON, no Aspect/Sun/Season facts row, and no score-card "Wall faces".
  ASPECT & SUN is mounted by App (`condPanels`), which this harness does not pass, so its once-ness is held by the
  facts-row and "Wall faces" absences plus `check:ui`'s route:Conditions marker. The crag-editor pencils for season
  and aspect cannot be clicked under static render; the check reads their wiring (`seasonEdit`, the `#aspect` autoFix
  branch) from RouteDetail.jsx.
  **The ROCK facts' heading (2026-12-16).** The Conditions tab's Wet and Rock quality left their own ROCK section
  for the score card's ROCK & DRYING (owner: "it seems redundant"). A server render has no forecast, so the guard
  finds them under the card's fallback heading, written "Rock" (CSS uppercases it), not the literal "ROCK" it used
  to anchor on; it accepts "Rock" or "Rock & drying", and FAILS if the standalone ROCK section is drawn beside it
  (injected by un-gating `cragFactsEl("cond")` in RouteDetail: trad and sport both failed).
  - **Reports owns the reports (2026-12-16).** For every crag and alpine discipline, a route with two reports must list both and *Been here lately?* on Reports (sub-tab `conditions`), and show none of them on Conditions (`forecast`). Added after the split from Conditions (#4472) shipped with the tab bar's report count still on Conditions: no guard looked, and a code review caught it. **The tab bar carries no number since 2026-12-26** (owner note: "Remove reports number on scrolling bar"): the check reads the buttons inside `[data-cm-route-tabs]` on both tabs and fails any that holds a digit, so it covers every tab and not only Reports; it also fails when it cannot find the bar, which would otherwise pass with nothing read. Until then it asserted the opposite (*Reports 2*). The count put back fails 9 assertions.
  - **Where the crux is (2026-12-25).** The owner moved the Crux sentence out of TECHNICAL STATS to head BETA. The guard renders ten disciplines with a marked `crux` and fails if it shows other than once on Overview, sits before the BETA heading (or with a stats heading between), or if an empty one offers no *+ Crux*. It reads Overview only: it cannot see a second copy on another tab.
- **`check:stored-facts-shown`** pins four readers added by the 2026-12-25 "stored but not shown" audit: the Location
  row on a mountain, ice or mixed route (595 routes stored one; `TechStats` built the row only in its crag branch), the
  when-to-go note (`best_season`) under a best window (819 routes held both and showed only the window), a rope note that
  states none of ROPEWORK's three facts (the card said "No ropework notes yet" over it on 11 routes), and the facts and
  way in a region stores (660 regions hold a parking pin; only a crag, peak or wall drew Getting there). It also runs
  `lib/locationText.js`: a `location` that only names the route's area path ("Concord Tower, Liberty Bell Group,
  Washington", about 1,200 mountain routes) is not printed.
  **What it cannot see:** a column with no reader at all. For that, rerun the sweep it came from:
  `node scripts/oneoff/sweep-stored-but-not-shown.mjs PICK.json OUT.json` draws real climbs from the nightly snapshot on
  all seven tabs, closed and with every fold open, and lists each stored text path whose words never appear.
  **Measured non-findings, do not re-derive:** a pitch's belay and anchor show when its row is tapped open (the row's open
  state is an index, so the sweep's fold pass does not open it); `descent` and `descent_text` show the longer one
  (`descentBeta`); `pro_needs` is the rack source only when `rack_items` and `detailed_rack` are empty; `turnaround`,
  `bail`, `corrections`, `verif`, `data_quality` and `difficulty` have no reader by owner decision.
  **Traps met building the sweep:** forcing every `useState(false)` open also mounts pop-ups, which call
  `document.body` and crash the whole render, so every folded field read as "nowhere" until portals were stubbed; and
  the panels App hands the page (`partnerReqPanel`, `condPanels`, `safetyPanels`, `crowdsPanel`) must be passed in or
  their columns read as unshown.
- **`check:approach-section` §0, one way in at a time** (owner note, 2026-12-25). With two or more ways in the
  section draws ONLY the picked card, the picker offers every way in (linked, stored or described), picking
  another swaps the card, and a described way in says either *Same trailhead as the main way in* (`sameStart`)
  or that its trailhead is not on file. Every later section of the guard that reads "the other card" therefore
  renders the page with that way in picked (`_linkApproach`). Blind to: whether a `sameStart` mark or a way
  in's trailhead is TRUE on the ground; that is research (`audits/approach-follows-picker/`).
  `check:approach-overlay` holds the model side: every way in is an option, one way in alone is no picker,
  and a described way in keeps the row's data with its own camps and hazards.
- **`check:approach-section`** renders the real `RouteDetail` and pins that the Plan tab has
  **one** APPROACH section. There used to be two: "APPROACHES · N ways in" (`approach_variants`)
  and, under it, a separate APPROACH box holding the `approach` paragraph, which read as a third
  way in, while nothing said which way people actually take. Measured 2026-09-24: 796 routes
  carry both, and on 771 the paragraph is the long-form account of the FIRST variant, so it now
  renders **inside the main way in's card** ("Full description"). The main way in is the variant
  with `primary:true`, else index 0; it is drawn first, and badged **Most used** only when that is a
  RECORDED mark on a route with two or more — never on array order alone. When a variant carries
  `longForm:true`, the paragraph and the route-level numbers hang under IT instead (research found
  ~20 routes whose paragraph describes a way in that is not the most used one). Gated by `npm run build`. Injection-tested: moving the paragraph out of the
  main card, or ignoring `primary`, trips 6 assertions.
  - **The paragraph is never collapsed.** `check:field-renders` proves `approach` reaches a screen
    by server-rendering the page; a "read more" whose tail is behind `useState(false)` is not in that
    markup, so the column would read as unrendered.
  - **The Stream crossing chip reads `hazards` only**, never `notes` or `name`: 546 approach texts
    say "creek", and almost all are places ("Icicle Creek Road"). The chip only repeats a hazard
    already on the card.
  - **Route-level numbers backfill the MAIN card only, under Overview's own labels.** On a summit
    route `gain_ft` is the whole ascent — printing it as "approach gain" would claim the trail
    climbs 5,500 ft before the route starts. Section 7 pins that.
  - **With a way in picked (2026-12-25, section 3d).** `approachCards` (`lib/approachIndex.js`) decides which card
    leads, which carries the paragraph and which the numbers, for the page and the printed sheet. The row's numbers
    stay with the way in the row stores; its paragraph stays with the one `longForm` marks, and that way in keeps it
    when picked (`applyApproach` used to clear it, so the one long account vanished on the pick it described).
    Three routes had the split: Hagan South, Glacier Peak Frostbite Ridge, Castle Peak The Drawbridge.
  - **Finding the base is prose (3e).** 601 of 949 stored notes hold paragraph breaks (536 routes) and were drawn as
    one block; it renders through `renderProse`. `approachHours` leaves "About 25 minutes from…" alone.
  - **Structurally blind to whether `primary` is TRUE on the ground.** That is research data; this
    proves only that the screen honours the column.
  - **Section 8 (2026-12-25, owner note on Zig Zag at Mount Erie):** a crag walk-in is an approach card under the one
    heading (no WALK-IN box); a paragraph that repeats the walk-in prints once; the climb's own paragraph sits inside
    the card; the stock approach and descent sentences are recognised and real ones kept (`lib/fillerText.js`), and
    `dbRouteToCamel` applies them (read from its SOURCE: the mapper imports without extensions, so plain node cannot
    load it); the main card lists what it lacks; BETA keeps its heading over one-line tips. Blind to: a stock
    sentence in a wording not in the pattern list (rerun `scripts/oneoff/audit-section-consistency.mjs` and read the
    DESCENT share on single-pitch groups), and to whether a walk-in is TRUE.
- **`check:field-renders`** asks, for every enriched `routes` column, whether its value ever
  reaches a screen. A column can be mapped in `dbRouteToCamel`, offered in the fix form, and
  displayed **nowhere**: `descent_text` was populated on 1,021 routes and rendered on none
  while the form invited climbers to write into it (#707). Grep cannot find that — every
  identifier is referenced. Only rendering can. It pulls a **real value from the nightly snapshot** per
  column, injects it onto a bare route, renders all six sub-tabs, and looks for it on screen.
  Runs on a timer in `render-guards.yml`; not a build gate (it downloads 14 MB).
  - **It reads no database (2026-12-24).** The rows come from the public nightly snapshot the app uses for
    offline states, Washington's files only: raw rows, every column, and at least 8 filled rows for every
    column a sentinel does not judge. `-- --snap <folder>` uses files already on disk. A download that
    fails ends the run before any verdict; a name in `FIELDS` that is no column fails against
    `SUPABASE_SCHEMA.sql` (the snapshot cannot tell "no such column" from "empty").
  - **Why it stopped sampling live: an index costs every write, even one it does not hold.** 0387 (2026-10-28)
    gave each of its 61 columns a partial index `routes (id) where <col> is not null`, because without one each
    sample walked ~282,000 rows. But Postgres's cheap in-page update is ruled out by any column an index
    NAMES, its condition included. Measured with `scripts/oneoff/measure-routes-nn-index-cost.mjs` on 14,230
    real climbs: filling a named column took the cheap path 0% of the time against 50-55% without them, and
    wrote 2.0-2.5 times the log. 0678 dropped 51, which brings the cheap path
    back to 43-51%. **Ten stay** because an audit or check filters the whole catalog on that column: approach_logistics, approach_variants, bivy, gpx, itinerary,
    partner_requirements, rappel_count_note, rappel_detail, seasonal_guidance, waypoints. A NEW whole-catalog
    `<col>=not.is.null` read of any other sparse column should use the snapshot, not a new index.
  - It replaced `scripts/oneoff/measure-which-tab-renders-each-field.mjs`, which hardcoded
    `ROOT` to the `rappels-rack-filter-class-audit` worktree — so it silently measured a
    different branch's code than the one you ran it in.
  - **Six ways this kind of probe reports a healthy column as dead.** All six were live in the
    first drafts and the count went 15 → 3 as each was fixed, so distrust a first run: a
    hardcoded root; too few sub-tabs (`climate` renders on *conditions*); rendering
    `<RouteDetail/>` alone when `ClimbMatch.jsx` also mounts sibling panels that own whole
    columns (`EnrichmentPanels` owns crowds/partner_requirements/seasonal_guidance/data_quality,
    `EmergencyRescueCard` owns emergency); one discipline base, when `RouteGearCheck` is
    `cragOnly`; testing only the longest string leaf, which condemns a column over one hidden
    sub-key (it called `pitch_detail` dead, and that visibly renders); and confusing **used**
    with **echoed** — the old PROTECTION card printed `rackSummary()`, a derived label, so raw
    `gear` prose never appeared verbatim though the column drove the screen (that card and
    `rackSummary` were removed 2026-10-23; the BASELINE below still covers any derived readout).
    - **A SEVENTH, added 2026-08-20 after it produced a wrong claim in a merged PR:
      `dbRouteToCamel` opens `return { ...r, ... }`.** It SPREADS the raw row and then adds
      camelCase aliases, so every snake_case column reaches the app whether or not the mapper
      names it. `grep -c difficulty lib/db.js` returning **0** therefore proves nothing, and a
      session concluded from exactly that grep that `difficulty` (8,029 routes) "was mapped by
      NOTHING" and that DiffRadar was dark catalog-wide. Executing the pre-change mapper settled
      it in one line: `.difficulty` came back intact, 70 keys. **Read the whole mapper — or just
      run it — before concluding a column is unreached.** Same shape as the `descentText`
      rivalry, where three sessions in a row derived a rule from one line of `var M` without
      reading the fix-ups below it.
      - What the episode DID leave behind is real and worth keeping: `difficulty` was absent from
        `FIELDS`, so the guard that exists to catch a column reaching no screen had never asked
        about it; and a rendered measurement (24,236 → 39,027 characters) that is a fact about
        the DATA's value on a route that carries it, not evidence of a defect.
      - **...and since 2026-09-30 `difficulty` is in `KNOWN`, on purpose.** The owner reset
        DIFFICULTY BREAKDOWN to climbers' own reads: every route starts unrated and each axis is
        the plain average of the 1–5 votes, instead of the seeded profile counted as six votes.
        `DiffRadar` no longer reads the column, so its "Route-finding" sentinel went too (the
        label now renders with or without the field). Not a hole to close — do not re-wire it
        as a base rating without asking.
  - The `KNOWN` map records **reasons, not passes**, and a name in it that starts rendering
    fails as stale bookkeeping.
  - **`PROVEN_ELSEWHERE` holds a column read as a STATE, not printed** (2026-12-24):
    `gear_confidence` only switches the RACK caption ("inferred" says so, "verified" says
    nothing). The 2026-12 sport/trad fill runs wrote pipeline notes into it on 399 routes
    ("Area-level details only; … unrecorded"); those must never reach a screen, but the ranking
    picked one and main went red with "reaches no screen". It is reported UNPROVABLE and proven by
    `scripts/oneoff/prove-gear-confidence-caption.mjs`, which itself had been checking nothing:
    its trad fixture looked for RACK on Plan and Overview, and the card is drawn only on Plan,
    only outside `CRAG_CATS`. Its fixture is alpine now. Those 399 notes are still in the column,
    unread; they are bookkeeping, not a defect, and clearing them is a separate decision.
  - **The `FIELDS` list is hand-maintained, and that was checked rather than assumed —
    deriving it automatically was measured and REJECTED.** `dbRouteToCamel` reads 61 columns
    against the 54 walked here, so 21 are unwalked; each was probed with a sentinel across all
    three bases and six sub-tabs. **Every one reaches a screen.** Six are numeric and judged
    only on "did the page change" (`length_m`, `gain_ft`, `loss_ft`, `dist_km`, `max_angle`,
    `high_point_ft`, plus `alpine_draws`/`rope_length_m`), the four grade variants and
    `rope_type`/`ascender` render outright, and the two that *looked* dead are both
    **used-not-echoed**: `grade_system` selects a format via `gradeSystemFor()` and is never
    printed, and `auto_generated` is no longer read by the app at all (its only reader, the
    provenance chip, was removed 2026-10-04). So a derived list would carry ~10
    exemptions to report **zero** findings — bookkeeping that rots, in exchange for nothing.
    Add a column here by hand when one is added, and re-run that measurement before automating
    it. `check:field-renders`' subject is columns that reach a screen, not list maintenance.
  - **A column with ZERO populated rows was unguarded by construction, which is the worst
    possible moment for it.** The method pulls a REAL value, so a column nothing has written
    yet has nothing to pull: it reported `NO DATA` and was never checked — exactly when you
    most want to know the reader is wired, i.e. just after a migration adds the column and
    before any backfill. `0135` shipped the write for `prot_rating`, `start_type`, `landing`,
    `pads`, `rock` and `crux`, and #855 then had to prove they reach a screen with a **106-line
    one-off**, because this guard structurally could not answer it. That one-off is now folded
    in and deleted — a verification nobody runs is not a verification.
    - `SENTINELS` injects a distinctive value (`ZZCRUXZZ`) onto a bare route and looks for it,
      proving the **reader** independently of whether any row is populated. All six render, on
      Overview, in the TECH STATS tiles.
    - **Two traps, inherited from #855's probe rather than rediscovered.** `dbRouteToCamel`
      emits **both** `rock` and `rockType` from the single `rock` column, so patching one
      reports a healthy column as dead — mimic the MAPPER, never the column. And `pads` is
      numeric: the tiles render through `<CountUp/>`, which is `useState(0)` reaching its
      target only inside a `useEffect`, and effects do not run under `renderToStaticMarkup`.
      So a numeric tile renders **0** and its value can never be asserted here — those are
      judged on "did the page change", never on the number. Same warning `check:bare` carries.
    - A third base (`BOULDER`) exists because `landing`, `pads` and `start_type` are shown on a
      boulder problem and nowhere else; probing them from `crag` reports live columns as dead —
      the discipline-gating trap this file already records for `RouteGearCheck`.
    - `NEVER RENDERS (sentinel)` fails the run like any other unrendered column — matched with
      `startsWith`, not `===`, or the whole sentinel class could report a defect and still exit
      0. Injection-tested: deleting the `Crux` tile from `RouteDetail` fails naming `crux` and
      printing the injected patch, and restoring it goes green.
    - **ROUTE FACTS (2026-10-01) added six sentinels**: `bolts` (0240), and `guide_stars`
      (gone with its Reputation tile, 2026-12-24; `check:bare` now fails if the tile returns),
      `alt_names`, `variations`, `ffa`, `fwa`. `bolts` is `numeric:true` WITH an
      `anchor` (`Bolts`), and a numeric sentinel that has an anchor must now show it as
      well as change the page — "the page changed" alone passes on any side effect of the patch.
      `fwa` is probed on the ALPINE base on purpose: a first winter ascent is mostly an alpine fact.
      `anchor` (0242, 2026-10-02) is the seventh: the route's TOP anchor as a short value, an
      ANCHOR row on crag routes other than boulders. `features` was NOT given a row — it already
      draws as RouteTagRow's chips, and a second reader would print it twice.
      `location` (0243) is the eighth: where the line starts on its wall, the FIRST fact row on a
      crag route, capped at 160 characters by both the column and the reader.
  - **A FAILED QUERY IS NOT AN EMPTY COLUMN, and conflating the two produced wrong advice
    rather than silence.** `if (!r.ok) return []` made a dead database indistinguishable from
    "no route has this column populated". Main went red twice on 2026-08-12 with all 46
    columns reading `NO DATA`, and the only line either run printed was
    `STALE allowlist entries (these now render — remove them): data_quality` — i.e. it told
    the author to delete correct bookkeeping from `KNOWN` because the DB was down. Following
    it would have removed the recorded reason a column is not rendered and the guard would
    then have called that column dead forever after. #863 fixed it.
    - That red was an **accident**, and the default was a **false pass**: the stale test is
      the only thing on that path that exits non-zero when nothing rendered, so with an empty
      allowlist the identical outage prints `ok — every measurable enriched column reaches a
      screen` and exits **0**. Measured, not argued.
    - **It was already lying on GREEN runs**, which matters more. Against the last green main
      run: 44 verdict rows identical, and `approach` reported `NO DATA` in CI while it
      demonstrably renders on three tabs. A silent timeout laundered into a coverage gap on a
      *passing* run. Do not read green here as "it read the data".
    - It now fails closed **before any verdict is interpreted** — ahead of the stale test in
      particular, since that is what turned an outage into an accusation. A thrown fetch is a
      separate path from `!r.ok` (connection refused used to escape as a raw `ECONNREFUSED`
      stack, which reads as a broken guard rather than a broken database), and a healthy `200`
      with `[]` for **every** column fails too — that is RLS rejecting every row or a wrong
      project, not a clean catalog.
    - **A `42703` gets its own message.** "This guard names a column that does not exist" and
      "the database is unreachable" need opposite repairs. That paid immediately: `permit_url`
      **is not a column** — `routes` has 95 and exactly one permit-ish one, `permit` — so every
      run had queried a phantom, got a 400, and filed it as `NO DATA`. Removed — this guard's
      subject is column → screen, and with no column there is nothing to query.
      - **The reason first given for that removal was wrong, and the wrong reason is the
        dangerous half.** It said the form does not offer `permitUrl` and no DB route can have
        one; both are false, and together they would justify deleting a working feature. It
        **is** offered — `{k:"permitUrl",label:"Permit link"}` lives in **`RouteDetail`'s own
        `FIELDS`** list, not `ClimbMatch.jsx`'s, which is exactly how the first check missed
        it — it is in `SS`, and RouteDetail renders `<a href={route.permitUrl}>` beside the
        permit prose. A DB route reaches it through the **contribution overlay**, which needs
        no column at all: `dbContribs` rows are grouped by field, gated on `SS[rc.field]` and
        applied onto the route object client-side once the 3-agree gate passes. Not every
        contributable field is column-backed, so "absent from `routes`" does **not** mean
        "unreachable" — check `SS` and the overlay before concluding a field is dead.
    - **Retries are five, and the number is measured.** The failure being retried is `57014`,
      the 3s anon statement timeout, so the *client* timeout is irrelevant — the server gives
      up on its own and only a later attempt against a warmer cache can succeed. A run
      recorded `season — succeeded on attempt 3` and still lost 17 of 45 columns, so three was
      the boundary rather than a margin. The same query measured 233–654ms for
      access/hazards/gear and timed out for approach/descent/road **minutes apart, with the
      slow set moving between runs**. Backoff is exponential because a fixed 400ms re-asks
      inside the same busy moment, and a total retry budget still caps the run so a
      wholesale-slow project degrades to one attempt per column, ends, and fails closed. A
      retry that **succeeds** is printed: absorbing it would turn a measurable flake into an
      invisible one.
    - **`order=id.asc` is what costs, NOT a missing index on the filtered column** — and the
      difference matters because it sends you to opposite repairs. Measured on the live
      project, same column, seconds apart: `descent` **timed out** with the order and returned
      **200 in 193ms** without it; `road` 3131ms → **123ms**; `approach` 13654ms → 6231ms.
      With `order=id.asc&limit=8` Postgres walks the id index and filters row by row until it
      finds 8 matches, so a **sparse** column traverses most of the table; unordered it can
      stop at the first 8 it meets. Narrowing with `id=like.wa_*` does **not** rescue it
      (still timed out on all three).
      - **Read those numbers as a RATIO, not an absolute, and here is the baseline that says
        why.** Every figure above was taken while the project was already degrading. Measured
        again the minute Postgres came back healthy, same three columns, ordering still in
        place: `approach` **206ms**, `descent` **215ms**, `road` **205ms** — against timeouts
        for all three an hour earlier. So the ordering is genuinely the more expensive plan
        and the A/B stands, but it is ~200ms on a healthy database, comfortably inside the 3s
        anon ceiling. It only becomes fatal when the database is *already* sick. Do not read
        this note as "the ordered query is slow" and go optimise it; the query is fine, and on
        2026-08-13 the actual fault was Postgres being unreachable
        (`503 PGRST002`) while Storage and the gateway stayed healthy.
    - **Indexes were considered and rejected, deliberately.** Partial indexes
      (`(id) WHERE col IS NOT NULL`) would make the ordered query instant, but that is ~45 of
      them on a 205k-row table, maintained on every route write, serving **only this guard**:
      `lib/db.js` issues **zero** `not.is.null` queries, so the app gains nothing. Dropping
      the ordering is the other obvious fix and is worse — it is the exact non-determinism the
      note above this one exists to prevent. Retries are the cheap correct answer here, since
      the row genuinely exists and only cache warmth decides whether this attempt sees it.
      **Do not "fix" this with an index without first re-measuring whether the app has started
      issuing this query shape.**
    - CI timeout is 25 minutes for this reason, not because a healthy run is slow (~40–85s).
  - (2026-10-07: `turnaround` and `bail` left the pair list — the owner removed both from the app; the columns stay, unread.) Injection-tested: removing the TURNAROUND section fails naming `turnaround`; neutering the
    long-beta block fails naming `beta`. The fail-closed half is injection-tested against a
    **local HTTP server standing in for PostgREST** — 500s, connection refused, `200 []`,
    `400 42703`, and fail-once-then-succeed — which needs no database and caught the
    wrong-advice path directly. Trap when doing that: `scripts/lib/supabase-env.mjs` makes the
    **dotfiles win over `process.env`**, so a `VITE_SUPABASE_URL=…` prefix is silently ignored
    if `.env.local` exists in the worktree and the injection quietly hits the real DB.
- **`check:summit-briefing`** asserts that a peak page's **ACROSS EVERY ROUTE HERE** panel states
  what its routes agree on and refuses where they do not. Renders the real `SummitBriefing`
  (`lib/DbAreaBrowser.jsx`) over real catalog rows, so it reads the DB and is **not** a build gate;
  it runs on every PR, and on main every 4 hours, via `render-guards.yml`, on the **anon key** — `routes`
  is publicly readable and CI has no business holding a key that bypasses RLS, the same stance
  `check:field-renders` takes one job over.
  - **THE ACCESS & PERMITS BLOCK WAS REMOVED BY THE OWNER (2026-10-04).** The panel's Permit /
    Land manager / Parking rows — and the `sharedFact` containment rule that decided when to state
    or refuse them — are gone from the peak overview; access lives on each route page only. The
    guard now asserts that block's ABSENCE on Mount Baker (all its routes agree, so it is where a
    revert would render first). The sub-entries below about permit/land-manager agreement, the
    Stuart/Adams refusals and the injection cases describe that removed block and are history;
    the approach-range (Adams), rock-span (Stuart) and gate assertions still stand.
  - **IT SHIPPED AS A `scripts/oneoff/` PROBE IN #943 AND WAS RED ON MAIN WHEN SOMEBODY FINALLY RAN
    IT.** Two of its twenty assertions failed and both were real: **Mount Baker's peak page had
    stopped naming its land manager and its parking pass**. Nothing about the app looked wrong,
    because the panel's refusal — *"Differs by route — check the one you are climbing."* — is a
    legitimate state that renders perfectly. *A verification nobody runs is not a verification*, on
    a surface whose entire contract is when to speak and when not to. The promotion is the fix for
    that; the rule change below is the fix for what it found.
  - **ITS EXPECTED PERMIT IS READ OFF THE FIXTURE, NOT PINNED (2026-09-25).** The "states the shared
    permit verbatim" assertion used to hold a literal copy of Baker's live permit sentence. It went red
    on main the day a sourced correction rewrote all nine rows to a new sentence they still SHARE — the
    invariant held, only the copy of the data rotted. It now asserts the panel states whatever single
    permit the rows carry, and dies loudly if they stop agreeing (the fixture then tests nothing).
    Rule for this guard: assert the RELATION between rows and panel, never a copy of a row's text.
  - **AGREEMENT WAS A PREFIX TEST, AND A PREFIX IS ORDER-SENSITIVE.** `sharedFact` asked whether
    every stated value was a prefix of the longest once spelling was normalised — so one agency
    written **agency-first** and **place-first** read as a disagreement. Baker's nine routes carry
    `"U.S. Forest Service"`, `"USDA Forest Service — Mount Baker-Snoqualmie National Forest, Mt.
    Baker NRA"` and two leading `"Mt. Baker-Snoqualmie National Forest — Mt. Baker Wilderness
    (USFS)"`: one agency, four levels of detail, and the page answered *"Differs by route"* to
    both questions.
  - **The rule is CONTAINMENT now — every version must say nothing the fullest one does not — and
    the A/B is why it is safe.** Measured over the whole WA catalog
    (`scripts/oneoff/measure-summit-briefing-refusals.mjs`, which **executes the panel's own
    `normFact`/`sharedFact` rather than a copy**, with `ANCHOR LOST` if either moves): the panel
    renders on **198 WA areas** and prefix agreed on **371 of 563** fact rows. Containment agrees on
    **422** — **51 gained, 0 LOST, and the value displayed where it already agreed does not move.**
    So no page loses a fact and no page changes one it already showed.
  - **The four documented genuine conflicts all still refuse, and that was checked rather than
    assumed**: Mount Stuart's and Argonaut's Enchantment-vs-Teanaway permits, **Mount Adams' Yakama
    Nation land** (a different manager, not a fuller description of one), and Agnes Mountain's two
    forests and two parking regimes.
  - **All 51 gains were READ, not counted.** They are one fact at different specificity — *"National
    Park Service"* against *"National Park Service — Mount Rainier National Park"*, *"Okanogan-Wenatchee
    National Forest — Alpine Lakes Wilderness"* against the same with the ranger district. Several
    are strictly better than the refusal they replace: Morning Star Peak's fullest string says in as
    many words *"…not Glacier Peak Wilderness"*, correcting its sibling, and Bulls Tooth's names both
    forests because the trailhead and the summit are in different ones.
  - **WHAT CONTAINMENT IS LOOSER ABOUT, stated rather than glossed:** a short version can be
    **contradicted** by the fullest rather than merely less specific than it — *"Northwest Forest
    Pass"* sits inside *"Not a Northwest Forest Pass … standard NPS entrance fee applies"*. The
    reader is not misled, because the fullest version is the one on screen and it is the one that
    explains itself; what is lost is the refusal. A negation deny-list was considered and
    **rejected**: it would withhold three correct facts (Little Tahoma, Morning Star, Mount Rainier
    parking) to guard a hypothetical, and this file records four times over that a deny-list is
    beaten by one more adjective.
  - **TWO SYNTHETIC PEAKS BESIDE THE THREE REAL ONES, because the live defect is now FIXED** and a
    case that can only exist while the tree is unhealthy is not a case. One pins the
    order-insensitivity; its **negative** — two different national forests must still refuse — is
    what stops the rule being widened until it agrees on anything.
  - **Assertions are scoped to their own ROW, never to the panel.** The panel says *"Northwest
    Forest Pass"* in more than one place, so a panel-wide match reads one row's copy as another's —
    the count-inside-the-panel rule `check:camping` records three times over.
  - Fails **closed**: an unreachable catalog, a fixture peak that returned too few routes, a panel
    under 400 characters (against which every *"must NOT contain"* assertion passes), and fewer than
    **26 assertions RUN**.
  - Injection-tested **6/6** (`scripts/oneoff/inject-summit-briefing-cases.mjs`), each case proving
    its edit landed **by checksum** and restoring `lib/DbAreaBrowser.jsx` byte-identically. Case 1 is
    the real historical rule, restored verbatim. **Two must stay SILENT** — a comment quoting the
    forbidden prefix shape, and the `ALIAS` table reordered — because both are correct work.
  - **A THIRD MEASURED NON-FINDING, on the one row nothing had examined.** The `Rock difficulty`
    span uses `rock_grade` deliberately — the entry above records that `grade_num` would rank a
    Roman COMMITMENT grade on the same scale as class — and what it still conflates is **class
    against YDS**: `class 3` and `5.3` are both 3, so where the span's ends tie numerically the row
    prints ONE grade, chosen by input order. Measured
    (`scripts/oneoff/measure-rock-difficulty-scale-tie.mjs`): 166 panels render the row, **53 tie
    numerically, and 3** of those are on different scales — `wa_chimney_peak` and
    `wa_klawatti_peak` print *"Class 3"* on peaks that also hold a 5.3, `wa_ottohorn` prints
    *"5.7"* on one that also holds a Class 4. **Recorded rather than fixed:** separating them means
    a LEXICAL scale test inside a display helper, against strings like *"Class 3-4 (scrambling)"*
    and *"Class 3 (Class 4 in spots)"*, and three peaks does not buy the fragility this file
    records for every regex over grade prose. If it is ever worth doing, the honest render is a
    **span** — *"Class 3 to 5.3"* — never a different single grade.
  - **THE PANEL'S RENDERED COPY IS CLEAN CATALOG-WIDE, which nothing had asked.** #1672 swept the
    ROUTE page for broken copy and found it clean; the AREA page had never been swept, and this
    panel is the part of it that DERIVES rather than displays.
    `scripts/oneoff/measure-summit-briefing-copy.mjs` renders **all 198** WA peak briefings and
    scans for `NaN` / `undefined` / `Infinity` / `[object Object]`, and for a value row holding
    prose: **0 findings.** It fails closed under 100 renders, since a short sweep reports a clean
    catalog. A measurement rather than a guard — the contract is already proven on five fixtures,
    and rendering all 198 every run buys a catalog read for a question whose answer moves only when
    the catalog does.
  - **Three more measured NON-findings from the same sitting, recorded so they are not re-derived.**
    Every live `areas.area_type` has an `ATYPE` label (0 fall through to the generic *"Area"*) and
    every live `routes.discipline` has a `DISC_LABELS` entry (0 print the raw column value). And
    the heading **ACROSS EVERY ROUTE HERE** is computed from the area's DIRECT routes while
    `route_count` on the strap above is a SUBTREE aggregate — measured, **0 of the 198** panels
    differ, so the heading is not over-claiming.
  - **THE APPROACH ROW STATED A DIFFERENT DISTANCE FROM THE ROUTE PAGE, on 126 of the 198 peak
    pages, usually by a FACTOR OF TWO.** It read `dist_km` raw; `RouteDetail` has always read
    `effDistKm`, which prefers the route's **own itinerary** — the sum of its days' miles — and
    halves it unless the trip is recorded as a loop or point-to-point. On those rows `dist_km`
    holds the ROUND TRIP while the itinerary agrees with half of it, so this panel labelled the
    whole trip *"Approach"* while the route page for the same climb said half of it. The #1203
    shape — one fact, two screens — arrived on a browse surface.
    - Measured by `scripts/oneoff/measure-approach-distance-two-screens.mjs`: of the **543** WA
      routes carrying both a `dist_km` and itinerary day-miles, **336 differ by more than 15%**.
    - **THE FIX IS CONSISTENCY, NEVER A VERDICT ON `dist_km`.** That column holds two conventions
      at once and this file forbids normalising it in bulk; nothing here touches it. What changed
      is which SOURCE a reader prefers, and only where the route states an itinerary of its own —
      with none, the stored column is returned untouched.
    - The three helpers moved to **`lib/outing.js`** unchanged, for the reason `lib/rack.js` and
      `lib/rappels.js` record: core cannot import `RouteDetail` and `lib/DbAreaBrowser.jsx` imports
      only `lib/`. It reads **both spellings** of the column, because the route page's object has
      been through `dbRouteToCamel` while the area browser holds RAW PostgREST rows — the
      `land_manager`/`landManager` mistake, one module over.
    - **Behaviour-neutral for the route page, proven rather than asserted.**
      `scripts/oneoff/verify-outing-distance-equivalence.mjs` runs a VERBATIM copy of the pre-move
      expression against the SHIPPED function over every WA route: **8,365 compared, 790 resolving,
      0 differ**, plus seven synthetic cases pinning that the snake-case fallback only ADDS (the
      camel spelling still wins where both are present).
    - **Pinned by the guard, because reverting it changes NO identifier** — `audit:silent-reverts`
      says in its own closing caveat it cannot see that. Mount Adams is the fixture, its two
      readings being furthest apart (3.5–23.2 mi raw against 5.0–11.6 mi effective), and the
      assertion first checks that they DIFFER so it cannot pass vacuously.
  - **A measured NON-finding, so it is not re-derived.** The `High point` row is the one row with no
    denominator caveat and no majority gate, unlike its four siblings. Measured: it prints on **15**
    WA peak pages, **1** of them backed by a minority of the peak's routes, and **none** below the
    peak's own stated elevation. A caveat there would be bookkeeping for a class of one. Two of the
    15 state a high point ABOVE their peak, and **both are correct, checked rather than assumed**:
    `wa_mount_torment` at 8,815 ft is Forbidden Peak's height on the **Torment-Forbidden Traverse**,
    and `wa_the_tooth` at 6,238 ft is Chair Peak's on the **Tooth-Chair Traverse** — the peak's other
    six routes all state 5,604-5,606. A traverse's high point is legitimately its far summit, which
    is exactly what the row's own caption claims, so neither is a data question. *Read the route
    that carries an outlier before filing it as one.*
- **`check:token-boxes`** asks whether any element **shaped like a token holds a paragraph**. It is
  - **A SECOND, CRAG sentinel (2026-10-01).** The sample is enriched alpine rows, so the ROUTE FACTS
    rows only a crag discipline draws (bolts, descent, aspect, season) were never offered a long
    value, and `alt_names`/`variations`/`ffa`/`fwa` are empty catalog-wide, so they are not TEXT in
    any sampled row and the first sentinel cannot reach them. The crag sentinel is filed on a `crag`
    area — on a `peak` area catOf() turns trad into alpine and the probe would be the alpine one again.
  the enforcement for the rule CLAUDE.md has stated in prose since `season` — *before writing a
  researched string into an existing column, look at where that column renders* — which had been
  broken **three** times by the time it was written, the third by a pass that had **read the rule**.
  `season` took 232-char explanations into the header strap; `grade` took qualifiers into the pill;
  `bivy[].capacity/.water/.permit` took up to **1,386 characters** into chips. Renders the real
  `RouteDetail` over real rows and reads the markup, so it needs the DB — **not** a build gate; it
  runs on every PR via `render-guards.yml`.
  - **ITS ONE READ TIMED OUT ON FIVE CI RUNS IN A DAY (2026-10-08), AND THE RED SAID NOTHING ABOUT
    PROSE.** `routes?climbing_route=not.is.null&limit=40` is a sparse-filter read, and about fifteen
    render-guard jobs start together and each read the catalog, so it answered `57014 statement
    timeout` on PRs #2284, #2289, #2297 and the merge of #2303 — each also failing its re-run
    minutes later. A guard that goes red on a busy database trains everyone to re-run it, which is
    how a real finding would be re-run into a pass. It now retries a 5xx (4 tries, a growing pause)
    and still FAILS CLOSED if the read never succeeds; a 4xx, or a persistent 5xx, stays a failure.
    Not fixed by narrowing the read: the sample must be enriched rows, and the filter is the only
    way to get them.
  - **`check:field-renders` is the near miss, and the distinction is the whole point.** That guard
    asks whether a column reaches a screen. All three of these did — correctly, in full, in the
    wrong shape. **Reaching a screen and fitting the element it reaches are different questions.**
  - **It found a FOURTH on its first real run**: `approach_variants[].season` in the APPROACHES
    panel, a pill carrying **both** `white-space:nowrap` **and** `flex-shrink:0`, so the text could
    neither wrap nor shrink. **534 of 801 variants (67%), across 470 routes**, up to 392 characters
    — worse than the camping chips, which at least wrapped into a blob. Fixed with the app's own
    `seasonShort()`, the same defence the header strap already uses, with the full sentence rendered
    as prose in the card so nothing is lost (`probe-approach-season-onscreen.mjs` proves that half —
    shortening a display field is a LOSS unless the text still lands somewhere).
  - **TWO EARLIER DESIGNS WERE VACUOUS, and that is the most useful thing here.** Matching a
    rendered `x.prop` to a column **by name** scored **0 of 7** on a real run: `q.status` is a guide
    inquiry's, `v.season` a trip report's, `t.label` a route-tag chip's. Restricting to expressions
    **rooted at `route.<col>`** then reported **ok against the very commit containing the camping
    defect**, because the panel maps over `campSites(route)` — a helper's return value. Resolving
    that needs interprocedural analysis. So it resolves **nothing**: it renders, and asks the markup
    a question that needs no name and no scope.
  - **A regex cannot read nested HTML, and it passed one injection anyway.** The first scanner was
    `/<(\w+)[^>]*style="([^"]*)"[^>]*>([\s\S]*?)<\/\1>/g`, which consumes an element's children
    when it matches the parent — it inspected **1,019** boxes where a real tag stack inspects
    **4,491**, and it found the approach-season pill only by ACCIDENT (the outer flex div's match
    terminated on its first child's `</div>`, leaving the pill exposed as the next match).
    **Injection case 2 came back MISS and that is what exposed it.** A guard that catches one real
    defect can still be blind to the next, and only an injection it FAILS will tell you.
  - **Two exclusions, both measured, both about not reporting correct work.** A box that clips with
    `overflow:hidden` + `text-overflow:ellipsis` degrades correctly (that alone took an early scan
    from 104 candidates to 54, nearly all deliberately-ellipsised route names). And a box carrying
    `word-break`/`overflow-wrap` has been **thought about** — the STAGES table is the measured case,
    where a stage's `grade` really is terrain prose and the JSX already carries wrapping put there
    by someone who found this exact problem. Reporting it would tell an author to undo a correct fix.
  - Fails **closed** three ways: a failed catalog read is reported as a failed read and never as
    "no prose in a chip", zero renders is a broken probe, and zero token-shaped boxes means the
    shape test matches nothing.
  - **It walks a SEVENTH screen, and the route page is not the only place route columns land.**
    `ListsManager` — the tick-list rows on the Logbook tab — renders route columns into pills and
    lives in core, so mounting `RouteDetail` cannot reach it. That is how the **last raw
    `r.grade`** in the app survived every guard: every sibling row goes through `shortGrade()`,
    that one read the column directly, and grades run to **77 characters** in the live catalog
    (`"Grade III, 5.10a (5 pitches, 900 ft: P1 5.9+, P2 5.9, P3 5.6, P4 5.7, P5 5.7)"`).
    - **Adding the screen was measured first, not assumed.** Of **90** distinct token-shaped
      expressions outside `RouteDetail`, exactly **one** was a route column; everything else is a
      name or a count, which cannot be long. So this is the only screen worth the mount.
    - **The fixture's list id MUST be `ul_obj`.** `ListsManager` splits `userLists` into the
      objectives list (that exact id, rendered expanded) and custom lists, which stay collapsed
      behind a `useState` SSR cannot click. With any other id the fixture rendered the panel
      chrome and **no route row at all** — the seventh screen was coverage in name only, and the
      guard reported a screen it had never inspected. Caught only because injection case 5
      **missed**; the box count had gone up, which looked like coverage.
  - **A SENTINEL route is rendered alongside the real ones**, because a sample can only find a box
    holding a paragraph *today*. Long grades exist on ~36 rows catalog-wide, so a 40-row sample
    never meets one and the tick-list pill was invisible to the sampled pass. The sentinel asks
    the stronger question — *can this box receive one?* Same reasoning as `check:field-renders`'
    `SENTINELS`: a column nothing has written yet is unguarded by construction.
  - **`shortGrade()` had NO length bound, and the sentinel is what exposed it.** It cuts at the
    qualifier delimiters in `CUTS` and then stops, so a grade containing none of them rendered in
    full inside a nowrap pill — while its sibling `seasonShort()` has always capped. Now capped at
    **48**, a number chosen to clear both bounds: the longest real `shortGrade` output is **34**
    (`"Class 2 snow climb / non-technical"` — a real compound grade that must NOT be truncated),
    and a cap at 60 would emit 60 + an ellipsis = **61** and trip the very guard it exists to
    satisfy. Proven behaviour-neutral before shipping across **236** distinct grades with the long
    shapes over-sampled (`verify-grade-cap-equivalence.mjs`): **2 differ, both synthetic**, and in
    both the remainder moves into `gradeDetail` rather than being lost.
  - Injection-tested **6/6** (`scripts/oneoff/inject-token-box-cases.mjs`), and **case 0 is the one
    that matters**: it runs the guard against `RouteDetail.jsx` exactly as it stood at `6f82fc0`,
    the commit before the camping collapse. Both earlier designs passed that tree. **Case 5 pins
    the seventh screen** — it reverts the tick-list row to raw `r.grade`, and it MISSED twice
    before the fixture was right. Two cases must stay **quiet**, pinning the exclusions above.
- **`check:provenance` — REMOVED 2026-10-04 with the chip it guarded.** The route page used to put a
  `Climber-verified` / `On file` / `Auto-generated` pill beside ~12 section headings (`ProvChip`,
  its own provenance module). The owner asked for "the auto generated or anything else related to
  sources" to come out of the app, so the chip, its module and this guard were deleted, and the
  `autoGenerated` mapping in `dbRouteToCamel` went with them (nothing else read it). **Do not
  rebuild a per-section "how this was sourced" label** — see `check:no-sources`.
- **`check:gear-fit`** holds the owner's rule (2026-12-24): RACK is what you carry for THIS discipline, bolts, anchors
  and protection quality are GEAR & SAFETY, and a line that says nothing is not printed. It drives `lib/rack.js` on real
  stored values in both directions (what must leave, what must stay) and reads the cards' source for the bolt row.
  - Measured on the 2026-12-24 snapshot (317,183 routes, about 40,000 printing a rack): 9,345 of 12,784 sport racks
    and 3,988 of 19,719 trad racks named no gear to carry once sorted: bolts, anchors, remarks or stock filler.
  - The rule is a READER, not a data write: rows keep their text. `npm run audit:gear-fit` lists what prints nowhere.
  - Traps met: "Set a top rope" is not a *set*; "the anchors have biners" is not biners to bring; "none needed" IS the
    rack answer on snow and scrambles; "Light rock rack" is an answer on ice and none on a trad crag line.
- **`check:no-rack-class-1-3`** holds the owner's rule (2026-11-13): **a Class 1, 2 or 3 route has no
  RACK card, and neither does a hike.** Grays Peak North Slopes (`scrambling`, `Class 1`, no rack
  of its own) printed RACK with `DISC_RACK.scrambling`, "Light rope + a few slings for exposed
  steps", which makes no sense on a walk-up. Static (one esbuild bundle of RouteGearCheck, SSR
  renders), in `npm run build`.
  - **The rule reads the HEADLINE grade, `displayGrade`, not the raw `grade` column**, so a range
    counts at its top: "Class 2-3" is Class 3 and loses the card, "Class 3-4" is Class 4 and keeps
    it. "Class 3+", "3rd class" and "Easy Class 3" count as Class 3. It applies on **every
    discipline**, not only `scrambling`: a Class 2 mountaineering walk-up is a Class 2 route.
    `hiking` is Class 1 by definition, graded or not.
  - **Nothing a route states is dropped.** The card, the generic discipline rack and the "add the
    rack" placeholder go; the route's own rack (`rackForNoRackClass`: counted rows plus
    `routeRackFor`) joins GEAR & ESSENTIALS, so a Class 2 snow route that records a picket still
    shows it. The printed route sheet heads those items "Gear" instead of "Rack".
  - **It fails closed and pins both directions**: a render with no GEAR heading is a broken probe
    (every "no RACK" assertion passes against an empty render), and Class 4, Class 3-4 and a 5.6
    alpine route must still render RACK, so the rule cannot quietly over-reach. The card heading
    is matched as `>RACK<`, never as a substring ("ROUTE TRACK" contains RACK).
  - **It also holds the NO-ROPE rule (owner, 2026-11-25)**, `isNoRopeClass`: the same Class 1-3 routes
    render no ROPEWORK card and no generic *Harness*, and `fieldScope` asks them no `ropeNote`,
    `ropeLen` or `ropeType`. Pinned the other way too: a Class 2 GLACIER walk (reviewed `glacierTravel:
    "yes"`, and one known only from its text), Class 4, Class 3-4 and a 5.6 alpine route keep
    ROPEWORK, the Harness and the ropework editor; a Class 2 route that STORES a rope note shows no ROPEWORK and is offered no rope
    editor (106 live routes store one, nearly all "no rope needed"). A reviewed `glacierTravel: "no"` beats a glacier word in the text ("views of the glacier").
  - **`check:bare`: a sport or trad route on a PEAK (2026-12-02).** `catOf` reads a trad line that climbs a peak as alpine,
    so its Plan tab mounted the alpine GEAR group: the stock alpine rack, GEAR & ESSENTIALS, and a
    *No gear or rack listed* note in a section of its own. The crag rack assertions in `check:bare` could not see it,
    because their probe area is a crag. The block renders a trad route under an `areaType: "peak"` area and
    asserts RACK alone with the prompt inside the card, that the route's own rack and essentials still print,
    and (as the anchor) that a true alpine route still renders the GEAR group, ending its stock rack with
    *No rack recorded for this route*. Trap met building it: `RouteRackBox` falls back to `gearReadout`'s
    per-discipline labels when handed an EMPTY rack, so "no stock rack" needs `ownOnly`, not just `rack={[]}`.
- **`check:access-checked-line`** asserts the road/access **CHECKED DATE** reaches a screen, and that
  a route without one says **nothing**. Static (one esbuild bundle, two SSR renders), so it sits in
  `npm run build`.
  - **`routes` had 94 columns and not one was a date, which is the ROOT of the expiring-closures
    class rather than a detail of it.** `audit:expiring-closures`' standing instruction is *"date it
    or drop the claim"* and there was nowhere to put the date, so the app could not show a reader how
    old a road claim was and nothing could rank ~118 flagged values by staleness.
    `probe-can-a-road-claim-be-dated.mjs` is the measurement, and note the asymmetry it found: a
    `contributions` row CAN be dated (`created_at`, since `0002`), so a **climber's** correction is
    datable while the enrichment pass that wrote the original is not. That runs the wrong way round.
  - **`0172` adds `access_checked_at`, and what it MEANS is the load-bearing part.** It records that
    somebody read this route's road/access claims **against a primary source** on that date — *not*
    when the row was last written. So it is deliberately **not** defaulted, **not** trigger-set, and
    **not** stamped by `patchRow()`: a mechanical stamp on every write would date a typo fix as a
    verification, and the column would become a write timestamp wearing a freshness label.
  - **NULL is the honest backfill and it is the whole point.** We do not know when the existing prose
    was written, so `now()` would assert that 205,492 stale claims were checked today — fabricating
    the verifications the column exists to expose. 39 routes are stamped, each against a named alert
    read on 2026-08-27; **Harts Pass is deliberately excluded** because its research came back
    UNSETTLEABLE, and *a failed check is not a check*.
  - **`check:field-renders` structurally cannot answer this**, which is why a separate guard exists:
    that one pulls a REAL value and looks for it on screen, and this column's value is an ISO
    timestamp rendering as `27 Aug 2026`. It is a **used-not-echoed** column, the same category as
    `grade_system`, and would be reported as `NEVER RENDERS` on a working feature.
  - **The date is hand-formatted, never `toLocaleDateString`, and that is ASSERTED.** A locale date
    emits a different string per machine, so any assertion about the line would pass on the author's
    box and fail in CI — and `DLOCALE` is a global a signed-in user can change.
  - **Silence on an undated route is a DECISION, not a gap.** Saying *"age not recorded"* is more
    informative and would change what ~1,000 WA road blocks say at once, which is a product call;
    showing a date where one exists is additive. The guard pins the silence so it cannot drift into
    a catalog-wide banner by accident.
  - **It states the date and stops** — no staleness verdict, no *"worth re-checking"* past some
    threshold. That would be the app adding a judgement on top of its one fact, with an invented
    threshold; the column's value is that the reader can judge the age themselves.
  - **"Checked", never "verified"**, and asserted: an alert read on a Tuesday can be superseded on
    the Wednesday. The column records the reading, not a guarantee about the world.
  - Fails **closed**: a missing export, a thin render, or a GETTING THERE panel that never appeared
    are each a broken probe — every *must NOT contain* assertion passes against a component that
    rendered nothing. Scoped to the **panel**, never the tab, the mistake the camping work made three
    times in one sitting. Injection-tested **5/5**
    (`scripts/oneoff/inject-access-checked-cases.mjs`), each case proving its edit landed **by
    checksum** and restoring the file byte-identically. **Case 4 must PASS** — a comment naming the
    render site is documentation, and a guard flagging it would forbid explaining itself.
- **`check:climber-hazards`** asserts that a hazard climbers reported, and the route's own hazard lists
  do not state, is announced by **one rule** on the Overview banner, the Safety tab's one line and the
  Conditions tab's HAZARDS list, and that **climber votes never hide one** (owner, 2026-12-09). Static:
  bundles `lib/climberHazards.js` and `buildConsensus` with esbuild and runs them; then reads the readers'
  source for the wiring. In the build. 62 cases.
  - **WHY IT EXISTS: four code reviews and an audit in one week each found a bug in this rule that
    nothing ran.** Road tags stripped on one screen and not another (#4170); undated reports read as old
    (#4170); objective hazards called "not in the route info" (audit); the Overview card listing a hazard
    as current AND cleared (#4275, #4295). And above all, *Gone now* votes hiding a fresh report: old
    votes (#4204), old votes plus one new tap, a UTC time against a local date, an optimistic update
    without times (#4275), a newest date paired with an older report's filed time, a phone's clock, a
    same-day vote, a stale vote that could not be withdrawn (#4295). Every rule for which votes answered
    which report hid a report somewhere, so the owner chose **votes never hide**: they are the tally on
    each Conditions HAZARDS row, and nothing else reads them.
  - **WHAT IT HOLDS:** `climberFlaggedHazards(route, activity)` and `isClimberFlagged(h)` take no votes,
    and a "gone" tally passed anyway changes nothing; `buildConsensus` has no "cleared" list; nothing calls
    a `hazardCleared`; the row's *reported recently* mark is the report's date alone; the tally is still
    drawn on each row. **What is announced = every hazard reported RECENTLY** (owner, 2026-12-09, second
    decision of the day): listed in the route info or not. The route's own text decides nothing announced —
    "not in the route info" was decided from free text five ways that day and each hid a report or claimed
    something false (a softening word anywhere; only after the word; a comma; an em dash; "melted out"). Every flagged hazard is a HAZARDS row
    (`isReportsHazardRow`, which `isClimberFlagged` starts from), and both jumps go to a tab whose block
    draws a component that mounts `ConsensusPanel`. A report's filed time is the database's
    (`createClimbLog` sends no `created_at`).
  - **ALSO HELD (audit of #4344):** a recent hazard TAG no category covers ("Snow/ice on route") is announced, built
    by the same `uncategorisedRecentHazards` the HAZARDS list uses; the banner counts RECENT reports and says
    "A climber" for one reporter (`recentReportCount`, `recentReporterCount`); the Overview card's recent line is the
    banner's list; `isRecent` counts whole LOCAL days (a report exactly RECENT_DAYS old is recent). Sabotage: each of
    the three put back fails 1.
- **INJECTION-TESTED (2026-12-09), final rule:** letting route text decide again (excluding `official`)
    fails 4 cases; announcing two OLD reports fails 1; a vote read in Safety's count fails 1; `activity`
    instead of `condActivity` fails 1. Earlier rules this replaced, for the record: letting votes hide a hazard again failed 2 cases; counting watch-out
    prose as "in the route info" failed 1; the first "plays it down" rule (a whole-entry veto on
    any softening word) was put back and failed 6 cases; a vote-like read in Safety's count failed 1; feeding
    the list `activity` instead of `condActivity` failed 1. Section 3 (every flagged hazard is a row) holds by
    construction; the check that all three readers take `condActivity` is the one that can fail. Looking only AFTER the
    word (the #4344 draft) fails 7 cases: the play-downs before it ("Low avalanche danger"). Earlier, for the vote-timing rule this replaced: write a
    sabotage that replaces the WHOLE branch — a first attempt left the tie branch behind it in place,
    which restored the right answer and read as a miss.
  - **DATES IN THE CASES ARE LOCAL DAYS** (a climb date is the climber's local calendar day); built from
    the UTC date, a same-day case once failed east of UTC. To test another zone on Windows, set
    `process.env.TZ` INSIDE node before importing the guard — a `TZ=` prefix is ignored there.
  - **WHAT IT CANNOT SEE:** a vote cast on the live database (guests cannot vote), and the ring and scroll
    of the landing (a browser walk).
  - **Section 6 pins `countyPlace` (2026-12-25)**: 185 WA climbs store a sentence as `emergency.county`; the card printed
    it title-cased with "County" on the end and found no dispatch line. Two counties are named together and match no
    single line, and a sentence that does not open with a county gives null so the coordinate decides.
- **`check:pitch-split`** asserts that every `pitch_detail` entry is a row of **ROUTE BREAKDOWN**,
  in the record's own order, drawn as the kind of ground it actually is. Static SSR, in the build.
  - **IT USED TO READ THE VERDICT OFF THE HEADING**, because there were two: roped pitches under
    PITCH-BY-PITCH and travel legs under ROUTE BETA, stacked on the Plan tab. **That stacking was
    itself a claim the record never made.** 144 routes hold both kinds interleaved —
    `wa_big_four_mountain_tower_route` is *"Approach gully / First tower / Notch rappel / Second and
    third towers / Summit snowfield"*, i.e. travel, climbing, descent, climbing, travel — and split
    into two boxes it reads as every walk first and then every pitch, which is not the climb. The
    array **order** is the sequence, and the only way to show a sequence is one list.
  - **What does NOT merge is the vocabulary.** A roped pitch and a walk are different kinds of
    ground: a pitch keeps its square `P1` badge, its blue accent and its full detail (length,
    bolts, anchor, per-pitch consensus, photos, beta comments); a section keeps a round badge, a
    terrain chip and its own three tiles. The **spine** down the left runs through both, in order,
    and that is what carries the integration. On a pure-pitch or pure-stage route the section is
    what it always was, renamed.
  - **So the assertion moved to the row's own `data-kind`**, and that is strictly stronger than the
    heading test it replaces: per entry rather than per page, and it can check the **ORDER**, which
    nothing did before. With one heading the classification is only visible in the markup — it is
    the badge shape, the accent and the detail block, none of which survive tag-stripping.
  - The **numeric sort is scoped to a route with no stages**, which is exactly the old behaviour for
    a pure-pitch route. A mixed route's two label spaces (`"1"` and `"Approach gully"`) cannot be
    compared at all, so sorting one is not an ordering — it is the two boxes rebuilt inside one.
  - **#1440's shortfall rule is unchanged and both its cases are kept.** Merging removes the
    MECHANISM that produced the false claim — everything described is now in one list, so
    `pitchShortfall(route, rows.length)` reduces to *"the route claims more pitches than the page
    describes"* — but a route that genuinely climbs more than it describes must still say so, and a
    rule that only ever suppresses is satisfied by deleting the feature.
  - **The cumulative "N ft up" still counts roped pitches only**, stepping over the walking between
    them. It is a climbing figure and always was; summing the approach into it would silently change
    what that number means, which is the
    [[changing-which-record-wins-leaves-the-neighbouring-field-behind]] shape.
  - **NO BROWSER GUARD SEES THIS SECTION, and the two probes beside it exist for that reason.**
    `check:overflow` and `check:a11y-badges` reach the route page with `?zr=1`, which opens
    `ROUTES[0]` — `kings_hf`, a scramble whose `pitchDetail` is null — so "0 offenders" there is a
    statement about a page these rows were never on.
    `scripts/oneoff/probe-route-breakdown-overflow.mjs` lays them out in Chrome at 390×844 over the
    measured worst case (the 51-character terrain prose, a compound grade, a long descriptive
    title) and is **proven non-vacuous**: restoring `nowrap` on the right-hand group reproduces the
    historical **394px** overflow and it catches it.
    `probe-route-breakdown-onscreen.mjs` prints the three shapes as read.
  - **THE ROWS ARE DISCLOSURES, so the state is `aria-expanded` and the NAME does not repeat it.**
    The stage row's old ▸ carried the attribute and lost it when the whole row became the control
    — a regression rather than a gap — while the pitch row had spelled `", collapsed"` into its own
    `aria-label` instead, which announces the state to a screen reader and to nothing else: no
    automation, and no user agent that offers *expand* as an action. This file already states the
    convention on `TagChip` (*"`aria-expanded` rather than `aria-pressed`: this is a disclosure,
    not a toggle that changes anything"*); it simply had not been applied here. With both, a reader
    hears "collapsed" twice, so the attribute carries it and the name says only what the row IS.
    `check:selected-state` accepts `aria-expanded` and cannot see these rows anyway — `?zr=1` opens
    `kings_hf`, whose `pitchDetail` is null. `probe-breakdown-rows-announce-expanded.mjs` is the
    measurement, proven non-vacuous in **both** directions: dropping the attribute and re-adding
    the words each fail it.
  - **IT TOOK `check:ui`'s PITCH-EXPAND STEP WITH IT, AND THAT STEP WAS RIGHT TO GO RED.** That
    walk found the pitch row by the text **`"▸ more"`** — a string only the old pitch row
    rendered, so once both kinds of row got the same bare `▸` the needle matched nothing and the
    step reported *"the pitch-expand render path went unchecked"*. It was not a stale assertion
    about cosmetics: expanding a pitch is the render path that blanked in #359, and it carries the
    photos, the comments and PitchConsensus. It clicks the row by `data-kind="pitch"` now — what
    the step has always MEANT — and a travel section is deliberately not accepted, since expanding
    one exercises a much smaller path. Verified non-vacuous by the capture growing: Plan 21,576
    chars against pitch-expanded 21,820. **A guard keyed on a string that one component happens to
    render is keyed on that component**, and it will go quiet rather than wrong the day the
    component changes — this one failed loudly only because it counts a miss as a failure.
  - Injection-tested **6/6** (`scripts/oneoff/inject-route-breakdown-cases.mjs`). Cases 1-3 are the
    original three re-run against the merged section — *a guard that still catches everything it
    used to* is half the claim. **Case 4 is the property the merge added**: reorder the rows into
    stages-then-pitches (the old two boxes, merged) and only the ORDER assertion can see it. **Case
    5's first version reported MISS while the guard was innocent** — it called `pitchShortfall` with
    a different `shown`, and the `> described` half of that predicate is *inside* the function, so
    the edit landed by checksum and reproduced no defect. *Checksum movement proves an edit
    happened, not that it was the right one.*
- **`check:trailhead-directions`** asserts a screen offers **exactly one way to drive to the
  trailhead**, that the **coordinates** are beside it, and that a **label describes the value under
  it**. Static (one esbuild bundle, five SSR renders), so it sits in `npm run build`.
  - **SECTION 9 (2026-10-25 update): each leg carries its TIME, and the DESCENT strip repeats it.** The
    time on *Summit to trailhead* must equal the time the DESCENT section's leg strip prints, because
    both read one `planTimes()` call at the Planner's settings. The old assertion (`!\bhr\b`, "no time")
    was retired: `\bhr\b` never matches `5.2hr` (no word boundary between a digit and `h`), so it passed
    with a time on the page. The time regex is now `[≥]?\d+\.\d+hr`.
  - **SECTION 9: THE TWO LEGS SIT WITH GETTING THERE** (owner, 2026-10-21). `SummitLegsCard` renders
    *Trailhead to summit* / *Summit to trailhead* under `TrailheadCard`, and the section asserts both
    legs render between the coordinates and ACCESS & REGULATIONS, with `planTimes()`' times and the
    one-way distance. It is a SEPARATE card on purpose: section 7 keeps stat tiles out of the
    TRAILHEAD card, and its slice stops at the next caps heading, which "TRAILHEAD TO SUMMIT" is.
    Injection-tested by hand: removing the mount fails "did not render". Trap met: `/\b5 hr/`
    matches inside "4.5 hr" (a word boundary sits after the dot), so the time assertion is
    `(?<![\d.])5 hr`.
  - **IT IS THE GATE #1437 DID NOT GET.** That change moved `TrailheadCard` up under GETTING THERE
    and dropped the standalone *"Directions to trailhead"* button standing there — both resolved
    the same `trailheadPoint()`, so the page offered one destination twice and printed the road
    name and status twice with it. Its check is
    `scripts/oneoff/probe-trailhead-sits-with-getting-there.mjs`, and **nothing runs
    `scripts/oneoff/`** — the *"a verification nobody runs is not a verification"* shape, on a
    surface this file records as user-visible since the trailhead sweep.
  - **NOTHING ELSE CAN SEE THE CLASS.** `check:dead-props` asks whether a prop is read — both
    controls were read and both worked. `check:field-renders` asks whether a column reaches a
    screen — these reached it **twice**, which is more than enough for that guard.
    `check:waypoint-placement` asks whether a coordinate is DRAWABLE, not whether it is drawn once.
    **A duplicate is invisible to every guard that asks *does this reach a screen*; the question
    has to be *how many times*.**
  - **COUNTING A CONTROL IS THE WHOLE PROBLEM, AND BOTH OBVIOUS METHODS ARE BLIND IN OPPOSITE
    DIRECTIONS — measured, not reasoned about.** By **label** over the page text is a deny-list
    over English, and this catalog writes prose into the very fields that render here: an
    `approach_logistics.trailheadDirection` reading *"Drive here and park at the gate"* makes a
    correct page report two controls. By **destination URL** over the markup looks rigorous and is
    worse: the Plan tab's control is an `<a href>`, but the crag Overview's is
    `<button onClick={window.open(…)}>`, and **React does not serialize a handler** — so the URL is
    not in the markup at all. A first version counted hrefs and reported **zero** controls on a
    screen that plainly has one. It counts **anchor-or-button elements whose own text is a drive
    label**: prose lives in a `<div>` and is not counted, a handler-only button is. Injection cases
    6 and 7 are those two false positives and both must stay **SILENT**.
  - **IT FOUND A MISLABELLED ROW ON 249 ROUTES.** The crag Overview printed
    `road.driveNote || road.name` under the heading **"Trailhead"**, so *"Roughly 25-30 minutes
    (about 20 miles) from Dayton, WA via S 4th Street"* read as the name of the trailhead — a
    description of the **drive**, under the name of the place you drive to, and the same string the
    Plan tab labels correctly as *"Drive notes"*. **One label cannot be right for both values**, so
    it is chosen per value (`"The drive"` / `"Road"`) rather than picked once and made to cover the
    other. `scripts/oneoff/measure-crag-drive-note-label.mjs` is the count.
    - **That class is now closed BY CONSTRUCTION, which is stronger than the assertion it
      replaces.** `road` is one of the fields `hasPlanContent()` reads, so a route carrying a drive
      note always has a Plan tab, and the Overview panel it used to be mislabelled in no longer
      renders that route's road at all. Section 4 therefore asserts the label on the tab that DOES
      print it, plus the negative that the surviving crag Overview panel carries no drive note under
      any label. **Injection case 4 had to be repointed for the same reason and MISSED first** —
      aimed at the Overview it found nothing to mislabel, which reads as a guard that stopped
      working and is really a defect that stopped being reachable. Asserting the old shape against
      today's crag Overview would pass **vacuously**.
  - **"With GETTING THERE" is asserted as ORDER, not as a character window** — the control renders
    inside `TrailheadCard`, so slicing N characters after the heading would encode a guess about
    the panel's size, the trap the camping panel and the Logbook badge both record. It must fall
    between the GETTING THERE and APPROACH headings.
  - **The seasonal gate is asserted because it nearly went with the duplicate.** It had two render
    sites; the surviving one showed it only as a **suffix on the road STATUS row**, so a route with
    a gate and no status would have lost it silently — the
    [[changing-which-record-wins-leaves-the-neighbouring-field-behind]] shape.
  - **THAT KNOWN GAP IS CLOSED, and reading it as a worklist rather than a caveat is what closed
    it.** The entry here used to say a crag route shows GETTING THERE **twice** — once on Overview,
    once on Plan, with a different drive control on each — and defer it as *"a product decision
    rather than polish"*. #1493 is that decision: the gate is `cragOnly && !showPlan`, so exactly
    one tab owns the panel. Measured on the pre-fix tree, the same crag rendered GETTING THERE and
    a drive control on **both** tabs; after it, a crag **with** plan content shows it on Plan only
    and a crag **without** one still shows it on Overview — moved, not deleted, and both directions
    are asserted. This is the [[a-stated-limitation-is-a-worklist-not-a-caveat]] shape for the
    fourth time in this file.
  - **The two PRs looked like a collision and were not.** #1493 forked before this guard existed,
    so its merge was the first time they met, and the guard went red on `ANCHOR LOST` — its crag
    Overview fixture asserted the very duplication its own entry called a defect. What changed is
    the fixture and the section, never the invariant: section 1 now walks the Plan tab and the crag
    Plan tab, section **1b** asserts the no-duplication rule directly, and the crag Overview fixture
    is a route with **no plan content**, the only state in which that panel is the owner.
  - **A crag Overview can never carry a drive control, by construction rather than by fixture.** A
    control needs `trailheadPoint()` to resolve, which needs a placed Trailhead waypoint or
    `approach_logistics.trailheadLat/Lng` — and **both are fields `hasPlanContent()` reads**, so the
    Plan tab exists and owns the panel. Section 1 says so where it drops that row, rather than
    leaving a reader to wonder whether coverage was lost.
  - Fails **closed** five ways: a thin render, either GETTING THERE panel missing, a missing
    APPROACH heading, a `TrailheadCard` that did not render, or a control detector that matches
    nothing anywhere — every "exactly one" assertion here is satisfied by a page that rendered
    nothing at all.
  - **SECTION 10 — THE TRAILHEAD CARD CARRIES THE TRAILHEAD'S OWN FACTS (owner note 2026-11-26,
    "Add more detail to the trailhead").** A fixture with `trailheadPass`, `trailheadParking` and a
    blank `trailheadFacilities` must show the first two under their labels inside the card, above the
    coordinates, and draw no *Toilet and water* label over the blank. These are labelled rows, not
    the stat tiles section 7 forbids: none restates a TECH STATS figure. Injection: dropping the
    `facts` list from the render fails both "renders" lines.
  - **SECTION 7 — THE TRAILHEAD CARD CARRIES NO STAT TILES (2026-09-25, user request).** The card
    used to print Elevation, `"Approach (one way)"` and a straight-line `"To the peak"` bearing
    above its directions. The user asked for them gone: elevation and approach are already in
    TECH STATS on the same page, and the card now answers only WHERE the trailhead is and HOW to
    drive there (name, directions, one compact *Drive here* + copyable-coordinates row). The
    fixture carries every input those tiles read — a placed Trailhead pin with an elevation, a
    `distKm`, and `approachLogistics.peakLat/peakLng` — so a returning tile would render.
    **NON-VACUITY:** the card must be found and must carry its coordinates first.
    - **HISTORY, so it is not re-derived:** this section used to pin the Approach tile's SOURCE —
      it was labelled "one way" and read raw `route.distKm`, which on hundreds of WA routes holds
      the ROUND TRIP, so one page printed two different one-way approaches for one climb. Fixed by
      reading `effDistKm` (with two fixtures, because an unconditional halving is wrong for a
      recorded `point`). Removing the tile retired that assertion; TECH STATS and the planner
      (section 8) still read `effDistKm`, and section 8 still pins the planner's reading
      behaviourally in both directions. Measurement scripts from that work:
      `scripts/oneoff/measure-planner-distance-vs-the-tile.mjs`,
      `scripts/oneoff/probe-trailhead-approach-is-one-way.mjs` (the latter now anchors on a tile
      that no longer exists — it is spent).
  - **SECTION 8 — THE PLANNER WAS THE LAST READER ON THIS PAGE STILL ON THE RAW COLUMN.** TECH STATS
    states the one-way approach; the planner is a second reader of the same fact on the same page, so
    `scarfHrs(route.distKm, …)` meant Est. summit, Est. return and the After-dark warning were
    computed from a distance the page did not show. Four readers already used `effDistKm` — TECH
    STATS, the header strap, the (since removed) TrailheadCard tile and the area browser's span — and this was the
    holdout, so the page stated the approach distance two ways.
    - **IT READS THE TOTAL TRIP, NOT EST. SUMMIT, since 2026-11-18.** Two of its four fixtures carry a
      2-day itinerary (that is where their miles live), and a multi-day route now renders its SUMMIT
      DAY from camp (`summitDayPlan`, lib/planTimes.js), whose summit clock leaves the walk in out, so
      Est. summit stopped moving with the distance on those two and the outback assertion passed for
      the wrong reason. *Total trip* prints on both views and carries the whole walk; it separates the
      same three readings (point 100 vs control 80; raw 70 and double-halved 50 both shorter). The
      failure texts are unchanged, so injection cases 11-13 still land (12/12).
    - **THE CURRENT ARITHMETIC DOUBLE-COUNTED THE WALK OUT on the rows that move most.**
      `wa_blizzard_peak_standard` is a 64-mile round trip whose `dist_km` holds the whole 63, so
      the walk was charged once to reach the summit and **0.75 of it again** to get out — **110
      miles of walking for a 64-mile trip, 72% over**. With `effDistKm` it charges 1.75 × 32 = 56
      against that 64, and the shortfall is the deliberate downhill-is-faster factor rather than an
      error. **72% over versus 12% under.**
    - **BEHAVIOURAL, NOT A SPELLING, and that is what makes it an anti-revert gate.** Reverting the
      call moves **no identifier** — `effDistKm` stays imported and four other readers keep calling
      it — so `audit:silent-reverts` is blind to it by its own closing caveat, and a source match
      would pin one way of writing the call and forbid a correct refactor. Each fixture is instead
      rendered against a **CONTROL identical but for the itinerary**: read raw, the two are
      byte-identical inputs and the estimate cannot move at all. The itinerary reaches that
      estimate through `effDistKm` and nothing else (`gainCoversWholeOuting` reads gain/loss,
      `publishedIsWholeDay` reads timing, `sectionsCoveredByItinerary` touches only the
      published-times block), which is what makes the movement attributable.
    - **BOTH DIRECTIONS, because a rule that only ever demands a SHORTER estimate is satisfied by
      an unconditional halving** — section 7's own lesson, and why a recorded point-to-point
      fixture exists here too: an out-and-back halves its itinerary total and gets shorter, a
      `point` does not retrace, so its total IS the one-way distance and it gets LONGER.
    - **THE INJECTION FOUND A WEAKNESS IN THE GUARD RATHER THAN IN THE APP, which is what a suite
      is for.** Section 8's point-to-point control was section 7's **30 km**, and against that a
      shape-blind halving (99.8 → 49.9 km) still reads LONGER — so case 13 **passed silently**
      against exactly the over-reach it exists to reject, while section 7 correctly failed. The
      control is **70 km** now, between the halved and the full figure, and only then does the case
      fire. Section 8 keeps its own fixtures rather than widening section 7's, so an edit to one
      section's data cannot silently weaken the other's assertion.
    - **CASE 13 IS ALSO WHY THE SUITE NOW JUDGES ON THE GUARD'S OWN FAIL LINES.** It trips section
      7 AND section 8, so a harness reading only the exit code would credit section 8 with its
      neighbour's catch — *an injection that produces a different failure is not a catch*. Each
      case may name the text its own failure must carry, matched against **FAIL lines only** (never
      the word, since these assertion labels are prose and several contain it), and the harness
      **refuses any expectation that already appears in the clean run**. It also snapshots every
      file a case may touch — case 13 edits `lib/outing.js` — and reports **TREE NOT RESTORED**
      rather than exiting 0 on a tree it has damaged.
    - **WHAT IT DOES NOT CLAIM**: that `effDistKm` is the better number on every row. Among the 118
      that get LONGER are routes where `dist_km` may correctly hold the one-way while the itinerary
      covers more than the approach, and there it overstates — conservatively, and agreeing with
      TECH STATS, which is the property being bought.
  - Injection-tested (`scripts/oneoff/inject-trailhead-directions-cases.mjs`), each case
    proving its edit landed **by checksum** and restoring every file it touches byte-identically. Cases 1-3 put
    the duplication back one piece at a time so the guard cannot pass on the strength of its
    neighbours; **case 4b reverts #1493's gate** and must fail on section 1b, so the closed gap
    cannot quietly re-open. Case 8 is section 7 — the stat tiles put back on the card (cases 9-10,
    which pinned the removed tile's source, were retired with it). **Cases 11-13 are section 8** — the planner reverted to the raw
    column, a **SILENT** hoist to a local (section 8 is behavioural, so it cannot be defeated by
    how the call is spelled), and the shape-blind halving, which is the one that edits
    `lib/outing.js` rather than the app file.
- **`check:trailhead-direction-shape`** asserts that `approach_logistics.trailheadDirection` says
  how to **reach** the trailhead and stops there. The TRAILHEAD card prints it under the trailhead's
  name beside *Drive here*, and the contribute form labels it *"Driving directions"*. Static in the
  build; `--live` scans the catalog daily (`trailhead-direction-shape.yml`, anon key).
  - **IT IS THE FOURTH COLUMN TO TAKE PROSE IN THE WRONG SHAPE**, after `season`, `grade` and
    `bivy[]` (CLAUDE.md, *Enrichment prose must not be written into a display field*). On 2026-09-24
    **230 routes** carried the walk here: *"From Slate Pass (~6,900 ft) at the end of Harts Pass Road:
    backpack ~13 miles via the Whistler Cutoff toward the Pasayten base camps"*, seven Rainier routes
    reading *"From Paradise: Skyline Trail to Camp Muir…"*, **ten bare compass words** (*"North"*,
    *"West then North"*) and **two strings cut off mid-sentence** (*"From Glacier, drive Mt."*). The
    column was populated, so `check:field-renders` and every coverage audit read it as done.
    `check:trailhead-directions` asks how many drive CONTROLS a screen has, not what the prose says.
  - **THE ORIGIN IS THE HAND-WRITTEN SQL, and `check:sql` now refuses it.** 31 of the 48 values
    the committed `.sql` files write fail the test, most of them from `docs/archive/root-2026-07/alpine_trailhead_enrichment.sql`
    (*"North-northeast via glacier traversals"*). `scripts/lib/trailhead-direction-sql.mjs` reads
    the three shapes those files use (a `jsonb_set` JSON string, `to_jsonb('…')`, a whole JSON object)
    and `check:sql` exits before any DB read if one fails. The `wa-enrich-batch` workflow does NOT
    write this key, which is why the fix is there and not in the workflow prompt.
  - **THE RULE: the value ENDS AT THE TRAILHEAD.** It may name the trail you start on (*"via
    Trail #677"*). It may not say where that trail goes, how far or how long on foot, what you cross,
    or what terrain you reach, and it must name somewhere you can drive to. A first cut drew the line
    by feel and was **inconsistent**: it kept *"via Trail #677 to the Coleman Glacier moraine"* while
    flagging *"via Killen Creek Trail #113 to the PCT and High Camp"*, the same shape. Writing a
    detector exposed that, and ~20 values joined the repair so one rule decides all of them.
  - **A DENY-LIST OVER ENGLISH, SO IT IS HELD TO A CORPUS, BOTH DIRECTIONS.**
    `scripts/trailhead-directions-reviewed.json` is every distinct live value on 2026-09-24 (377),
    each read by hand, plus the 79 new values the repair wrote: **302 drive, 154 not**. Section 1
    fails on any disagreement. A false alarm matters as much as a miss, because
    `TrailheadCard` **hides** a refused value (reader-side defence, the `seasonShort()` precedent),
    so a detector that widened silently would delete good directions from the page. The drafts
    measured the hazard: keyword rules first ran **35 missed / 36 false**, then **11 / 63**. Words
    like *summit* (*"Stevens Pass summit"*), *glacier* (the town of **Glacier, WA**; *Glacier Creek
    Road*), *cross* (*"cross the Sauk River bridge"*) and *walk* (*"walk or bike ~8 miles to the
    Whiskey Bend Trailhead"*, which is the way TO the start) are all legitimate drive vocabulary. What
    fixed it was structure rather than more words: **a value that names nowhere you can drive to**
    (no trailhead, lot, pullout, road, gate) cannot be driving directions, and an on-foot mileage that
    ends *at a trailhead* is access, not the walk.
  - **THE CORPUS FOUND DEFECTS THE HAND REVIEW MISSED**, which is the argument for having one: two
    values the reviewer had passed turned out to be truncated (*"…has, in recent years, added a bike
    or"*) or trail description (*"which climbs steadily through forest"*). The review also mislabelled
    four values by writing LINE numbers where it meant INDEX numbers in the second half of the file.
    **Key a hand review by the TEXT, not by a position in a listing.**
  - **WHAT IT CANNOT SEE.** Agreement with 456 values is not proof on new prose; a phrasing none of
    them used can slip through, which is why the live scan runs daily. It does not judge whether the
    directions are TRUE, only whether they are the right KIND. A climber's contributed value that
    fails is hidden by the card with no message to the contributor. That's accepted: the form's
    placeholder already shows the drive shape, and a contributed hike narrative belongs in `approach`.
  - **WHEN IT FIRES:** repair the ROW (cut it back to the drive part, or clear the key; the walk is in
    `approach`). If the DETECTOR is wrong, add the value to the corpus with its verdict **first**,
    then change the rule until both agree. Never widen the rule without a corpus row that proves why.
  - The repair is `scripts/oneoff/apply-trailhead-direction-repair.mjs` over
    `research-data/trailhead-direction-repair-2026-09-24.json` (`old` is the rollback; `--rollback`
    restores it). It refused any row changed since review, and refused to clear a row whose own
    `approach` was under 50 characters. **230 written, 230 re-read holding the target, 0 skipped.**
    Injection-tested **3/3** (`scripts/oneoff/inject-trailhead-direction-shape-cases.mjs`): a walk
    labelled drive FAILS, good directions labelled walk FAIL, a correct row PASSES; each edit proven
    landed by checksum, corpus restored byte-identically.
  - **The daily scan was red for 12+ days and the emails said "deploy failed" (2026-10-08).** Two
    causes stacked, so fixing one still left it red. (1) **15 live rows** the repair never reached
    (the scan had been timing out on some days, which hid them): 12 were drive-plus-walk and were
    cut back to the drive part (the walk was already in each row's `approach`); **3 were the detector
    being wrong** — `trail` with no trailing `\b` matched inside *Trailhead* ("1.25 miles on gravel FR
    5400 to the Robinson Creek **Trailhead**"), *"about a mile east of Galena"* is where to park, and
    *"to Harts Pass"* is the end of a road, not a pass crossed. All 15 old and new values now sit in
    the corpus with their verdicts, so the rule is held to them in both directions. (2) **The first
    request of a CI run is cold**: 2.6s against the 3s anon `statement_timeout` is a measured first
    call, and `--live` now retries a 5xx (4 tries, growing pause) and still throws if it never reads.
    Locally the retry absorbed two 57014s before reading all 681 directions.
  - **Red again for 9 days (2026-12-26): 30 live rows, ALL of them the detector being wrong**, and the
    card had been hiding all 30. The catalog fill for other states (#4499, #4517) wrote drives in
    wording the corpus had never seen: a road called a Trail (*"Apache Trail, which is State Route
    88"*), a place called Moraine Lake, a ford on a gravel road, a shuttle's minutes, *"onto Mountain
    Rd."*, a fly-in to a glacier. Each has one narrow exception (`ROAD_WORDS`, `flyIn`, `locatesLot`,
    `roadFords`) and a corpus row. **Tie an exception to the whole phrase it was written for, and give it a
    WALK row too**: the first cut keyed on a word ("road" anywhere, any "it bends", any "Moraine Lake") and
    review found seven walks it let through. Measured before shipping: of 1,150 live values
    the 30 are the only verdicts that changed, and the 2026-09-24 repair file's strings are refused
    exactly as before.
- **`check:crew-gear` was REMOVED (2026-10-14) with the thing it guarded.** The crew card used to
  derive a "what to bring" list from the route (`crewGearFor`, `GearTiers`); the route page already
  shows the gear a climb takes, so the card now holds the crew's OWN typed list, and each member
  marks what they bring (`lib/CrewGearList.jsx`, on `gearExtras`/`gearClaims`, stored per member by
  0209). Since 0286 a confirmed member can also put a CREWMATE down for an item; every write is ONE
  item (`assign_crew_gear`; 0287 stopped a whole-list write erasing assignments, 0289 made adding and
  removing one item too and matched items ignoring case), and 0291 limits a claim to a confirmed
  target (or yourself) and to an item that is on the list. The client runs a crew's writes in order,
  one patch at a time (`queueCrewGear` in `ClimbMatch.jsx`), so an item is listed before it is
  claimed; `scripts/oneoff/verify-crew-gear-assign.mjs` checks the functions as two real climbers. It shows
  for every discipline -- the bouldering gate went with the route-derived list. Nothing is derived,
  so there is no ranking to invent and no stock list to staple under a route's own rack.
  - `rackFromText`/`_rackEdited`/`contribRack`/`routeRackFor`/`DISC_RACK` moved to **`lib/rack.js`**
    for this: core cannot import `RouteDetail.jsx` (lazy-loaded, and it already imports *from*
    core, so a static import both cycles and drags the route page into the main bundle). Same
    shape as `lib/rappels.js`, which is why that file was already in
    `check:correction-readers`' `FILES`; `lib/rack.js` was added to it in the same commit.
- **"Specific to this route" is gone; `mergeGearList` folds it into the one list.** The route page
  used to print the stock per-discipline kit and then a second box headed *Specific to this route*,
  so a route naming "Helmet" got two Helmet bullets under two headings — a climber packing off that
  page reads it as two things. `gearKey`/`sameGear`/`mergeGearList` in `RouteDetail.jsx` merge them:
  the key collapses the **qualifier** and not the item (`"Crampons"` == `"Crampons (early/mid-season
  or lingering-snow years)"`, `"Rope"` == `"ropes"`), the **richer wording wins in place**, and
  genuinely different gear stays apart (`"Ice axe"` vs `"Ice tools"`, `"Warm layers"` vs
  `"Weatherproof shell jacket and pants"`).
  - Measured on the live catalog, not on fixtures: across the **600** WA routes carrying
    `what_to_bring`, **633 duplicate lines removed on 409 of them**, and **0 routes lost a stock
    item**. `scripts/oneoff/probe-gear-merge-dedupes.mjs` **lifts the three functions out of
    `RouteDetail.jsx` by balancing braces** rather than copying them, with `ANCHOR LOST` if any is
    renamed — a copy would agree with the source the day it was written and measure a fossil
    afterwards, which is the whole question here.
  - The **conditional** block keeps sole ownership of its items, so an item that is only needed in
    early season does not also appear in the unconditional list.
- **"Do online research on gear" is 13 routes of RE-HOMING, not 4,938 of research — measured.**
  4,938 roped WA routes carry no rack. That number is not a worklist: **4,908 of them populate
  zero or one text column each** — catalog stubs literally named `10a Right` and `#1`, where no
  published rack exists to find and `DISC_RACK`'s honest *"Typical … rack — not this route's own"*
  is already the right answer. Turn the question round and it collapses: of the **594** roped
  routes that have been **written up**, **568 already carry a rack**. Only **30** are written up
  and rackless. *"Rackless" and "un-enriched" are very nearly the same population.*
  - Of those 30, **13 already STATE their protection inside their own `pitch_detail`** — *"3 bolts
    plus small gear for crux"*, *"small nuts/cams"*, *"protect w/ #5 Camalot"*, *"Hand crack,
    natural gear; only unbolted pitch"*. Surfacing that into `gear` is **re-homing**, the same
    operation the `climbing_route` sweep performs, and it is verifiable the same way.
    `fix-derive-rack-from-pitch-detail.mjs` writes them behind a traceability gate and refuses
    the whole run if any entry names something the row does not.
  - **The other 17 are deliberately left alone, and that is the load-bearing half.** Five Goose
    Egg routes carry an overview a previous pass wrote saying, in as many words, *"no published
    approach, pitch-by-pitch, or gear beta was found beyond this record"*. That is a **documented
    negative result**; writing a plausible rack over it is fabrication. Same for the Hozomeen,
    Molar Tooth, Mole and Pyramid lines, whose own beta says the protection is unrecorded or
    disputed. **A previous pass's recorded failure to find something is evidence, not a gap.**
  - Entries carry **only what is specific to the route**. `DISC_ASSUMED` already supplies rope,
    harness, quickdraws, helmet, shoes and a nut tool, and `mergeGearList` folds the two together
    — restating them would rebuild the duplication that work removed.
  - **The traceability checker had FOUR bugs and every one flagged CORRECT work**, which is the
    direction that teaches people to ignore a guard, committed by the guard's own author. Each is
    a different way a text comparison lies: `leaves()` returns only string **values**, so
    `pitch_detail`'s `"pitch": 1` never entered the source and every pitch number read as
    invented; keeping `.` in the token pattern (so `5.10` survives) left **sentence periods**
    attached, so the source's `belay.` and `cams.` never matched; keeping `-` made `tip-jamming`
    one token so `tip` missed; and demanding generic connectives be quoted demands a **copy**
    rather than a rewrite, which is the opposite of re-homing. The stemmer also needed the
    **trailing-`e` strip this file already records for `check:enrichment-traceable`** — without
    it `traverse` and `traverses` never meet.
  - It carries a **self-test that runs on every invocation**, because every entry passing is
    exactly what a broken checker prints. The positive cases matter as much as the negative ones:
    a checker tightened until it rejects everything is no more useful than one that accepts
    everything. Numbers stay strict — `pitch N` is stripped **before** that test, or any small
    number could launder itself through a pitch index.
  - **Verified on screen, and the render found a defect the write could not.**
    `routeRackFor()` reads `contribRack → detailedRack → proNeeds → route.rack` and **not**
    `route.gear`; the write lands only through `dbRouteToCamel`'s
    `rack: toArr(r.rack).length ? toArr(r.rack) : gearArr(r.gear)` fallback, so a populated
    `routes.rack` would have shadowed all 13 silently. Checked: all 13 rows have it empty.
- **A SPORT route could not say it needs natural gear, on any tab.** `RouteGearCheck` took an
  early branch for `sport`, computed a quickdraw count from bolt counts and returned — so the RACK
  box never rendered and the route's own rack reached **nothing**. (That branch is DELETED: since
  crag routes moved to `CragRack`, `RouteGearCheck` mounts only off `CRAG_CATS` and the branch could
  not run. A sport route's natural gear now rides in `CragRack`'s `rack_items`, which `check:bare`
  asserts with its quantities.) Right for a pure sport line,
  where the rack IS draws; a lie for the exception. `wa_technicians_of_the_sacred` is a 6-pitch
  5.12c whose own pitch 6 reads *"Hand crack, natural gear; only unbolted pitch"*, and a party
  racking off that page brings draws and arrives with nothing to place.
  - Measured at **3 of 2,714** WA sport routes (`probe-sport-routes-needing-natural-gear.mjs`),
    and the measurement is the story: the first run said **19**, and **17 of those were routes
    saying "no trad gear needed" / "Fully bolted; no natural gear required"** — the exact opposite
    of the thing being looked for. **A negation is not a claim**, the same trap
    `check:rappel-lengths` records for *"Not plowed in winter"*. The 19th was `wa_lady_slipper`, a
    fully bolted 5.5, matched on *"tie a **stopper** knot"* — a knot, not a nut. Fix the **phrase**,
    never the word list.
  - Guarded in **`check:bare`**, because bare-vs-enriched is exactly the axis it fails on — the
    quickdraw note renders identically either way, so nothing else would notice. **Both
    directions** are asserted: a route with no rack of its own must add **no** list, or the stock
    quickdraw kit gets restated directly under the note that already says it. Injection-tested
    2/2, each restored to the pre-injection checksum.
- **A packing list has no negative form, and three entries were exploiting that.** `what_to_bring`
  renders as bullets under WHAT TO BRING, so every entry reads as *carry this*. Three were not gear:
  two Monte Cristo routes said **"Approach shoes unnecessary beyond a short roadside walk"** while
  their own approach is a **4-mile** walk of closed railroad grade from the Barlow Pass gate, and
  `wa_cordwood` carried *"Do not climb until you have personally assessed the loose blocks"* — a
  safety instruction. All three removed (`fix-non-gear-packing-entries.mjs`), each only after
  confirming the fact survives elsewhere: Cordwood's warning is in `hazards`, `watch_out` **and**
  `beta` in fuller form.
  - The two Monte Cristo entries are **wrong, not merely misfiled**, and the phrasing matches **The
    Dikes** — a southeast-Washington basalt area whose approaches genuinely are "very short and
    roadside". That is the cross-region duplicate-field-value fingerprint `audit:identity`
    describes, landing in a gear column instead of a prose one.
  - **Precision was 3 of 11 on the negation probe and 2 of 7 on the follow-up, and both bad buckets
    are instructive.** `probe-what-to-bring-negations.mjs` flags a negation anywhere in the entry,
    so it reports 8 correct entries whose *justification* contains one — *"headlamp — long days are
    common even for parties that don't get lost"*, *"Gaiters and gear you do not mind soaking"*,
    *"Northwest Forest Pass … (not needed at the #1587 US-2 trailhead)"*. Read the entry, never the
    flag.
  - **`probe-roadside-gear-contamination.mjs` reported 7 of 7 contradicted on its first run, with a
    "consistent" bucket of ZERO — which is the tell.** It was matching any mileage in the approach,
    and *"drive the Mt. Baker Highway 13.3 miles past Glacier"* is a **drive** to a genuinely
    roadside cliff. Mileage now counts only inside a sentence that says somebody is on foot and does
    not say they are in a car.
  - **`dist_km` is deliberately excluded from that verdict**, and that was measured. Using it as a
    floor condemned `wa_east_ridge` on a `dist_km` of 6.4 (= 4.0 mi) while its own approach — 
    byte-identical to two sibling routes on the same spire — says the walk-up is *"around 20 minutes
    or less"* from a road that *"runs almost directly beneath the formation"*. The gear note is
    correct and the **6.4 is wrong**; that is an `audit:distances` finding, not a gear one. Prose is
    the better record for *is this walk short*.
- **`check:fire`** enforces the honesty invariants of the wildfire surfaces (`lib/fire.js`,
  `lib/FireMap.jsx`, `lib/FireNearRoute.jsx`). It exists because those screens were each
  verified by hand in a browser against live federal services, and every one of those runs
  was throwaway — while what they proved was not *rendering* (`check:ui`/`check:zero` cover
  that) but a set of rules about what the screens may **claim**. Six of those rules had
  already been broken at least once, and a wildfire screen is the worst place in the app to
  quietly re-break one. Static — no browser, no dev server, and no calls to NIFC or NOAA —
  so it sits in `npm run build`, cannot flake, and does not hammer a public federal service
  on every commit.
  - What it locks down, each a shipped defect: **`uDistMi` used as a boolean** (it is a
    *formatter*, so the branch is always truthy and every metric user saw "mi" — invisible
    to `check:dead-props` and `check:refs`, since the prop is both read and bound, and
    imperial is the default); **`resultRecordCount` with no `orderByFields`** (the server
    returns an arbitrary OBJECTID slice while the UI says "showing the largest", and
    truncation is the *normal* case on the default viewport); **`onset` fetched and dropped**
    (a Red Flag Warning starting tomorrow rendered as current danger — 15 of 48 live products
    had a future onset); **`where: "1=1"` on the perimeters query** (prescribed burns drawing
    as wildfires, dormant out of burn season); **`Date.parse(z.ends || 0)`** (stringifies null
    to `"0"`, parses as the year 2000, so a product with *no* end time outranked every real one
    and became the headline); and **`placeholderData` on the per-route query** (the key is the
    route's coordinate, so it would print the previous route's fires under this route's heading).
  - It also asserts the two caveats are still on screen — there is **no national closures API**,
    so both surfaces must say so, and the per-route panel must say its distances are to the
    fire's *reported point of origin* (a 138,000-acre fire is ~24km across, so its edge can be
    far closer than that number).
  - **An empty result and a failed read are checked by source ORDER, not proximity**: an error
    branch and a `.data` read must both precede the "No active wildfires" claim. A first draft
    used "look at the preceding 600 characters" and reported the route panel's real gate —
    early returns 40 lines up — as missing.
  - Injection-tested, 13/13, each naming its own defect. **Two started as false passes and both
    were scope mistakes rather than missing rules**: the `body.error` check looked for `throw`
    within 200 characters and found the *next statement's* throw, and the `zoneInEffect` check
    only asked whether the name appeared in the file, so neutering the draw while leaving the
    in-effect/upcoming split intact kept it green. Presence is not use, and proximity is not
    scope — the `injection logged, counter didn't move` shape again.
  - Writing it found a live gap nobody had noticed: the **fire-weather query was the one capped
    request still going out unordered**. Size is meaningless for a weather zone, but
    "which of these ends first" is exactly what you want to keep, so it now orders `ends ASC`.
  - It also reads `RouteDetail.jsx`, for **reachability only**. The first version had the same
    hole one level up: it asserted a great deal about the panel's contents and nothing about
    whether the panel was *mounted*. Measured rather than assumed — neutering the mount left it
    green, which is the `descent_text` shape (populated on 1,021 routes, rendered on none).
    Since **#769** the placement is two mutually exclusive mounts (`{fireEl}` on Safety;
    `{showSafety?null:fireEl}` on Overview) because `showSafety` is **content-gated** — a bare
    crag route is offered no Safety tab at all. So *neither* is a reachable state and would be
    #655 again, and *both* would double-render a red hazard box; the guard pins exactly one.
    That block reads **raw** source, because the discriminator is a string literal
    (`tab==="safety"`) and the blanker wipes string contents, collapsing every branch to
    `tab===""` — the first run failed with "gone blind" for precisely that reason.
  - **Which fires the panel lists** (owner note 2026-11-26, too-far fires): the panel must filter
    through `fireMatters` and take red from `fireIsClose`, and the guard IMPORTS `lib/fire.js` and
    runs nine concrete fires through the pair (a half-acre start 8 mi off is hidden, a 100%-contained
    fire 6 mi off is hidden, a 100,000-acre fire with its origin 40 mi off is listed, its edge ~33),
    plus asserts `NEAR_ROUTE_KM` still reaches the widest reach plus a million-acre radius. The
    thresholds are a judgement from NWCG size classes, spread rates (Bootleg 2021 ran 4-5 mi/day)
    and spotting (3-10 mi); no competitor publishes a route-alert radius (Watch Duty alerts by
    county, NSW Fires Near Me lets the user pick 5-50 km). Changing a threshold means changing the
    expected cases here on purpose.
  - **Randomized invariants (2026-12-09, owner: "you keep finding bugs").** Fixtures check cases the author thought of; this
    checks the RULES on 500 seeded random scenarios, bell and phone side by side. Its first version PASSED with two real
    bugs present (the bell/phone 15-place split, a repeated row changing the words) because no scenario went past 15 places
    and it compared ids, not messages — so a randomized test must itself be injection-tested. Now: big scenarios past the
    cap, shuffled bell input, repeated rows, message parity; caught 203x and 106x. Also pinned through the REAL `fireZone`
    mapping (stand-in fetch): a warning's key survives an update, differs next year, and 0000 is no number.
  - **One alert per EVENT (2026-12-09).** A fresh-eyes review found a warning over N places made N alerts and a
    warning update after midnight a new id (`onset` is the update time on the live layer). Four fixtures now pin: one
    alert per warning across places, one per fire named for the nearest objective, the id kept through an update, an
    ended warning silent. Injection-tested 3/3 (onset-date id, per-place fire id, no end check).
  - **Alerts need a LISTED, CURRENT fire (2026-12-09).** A dry run of the push against the live feeds found two
    false alarms the fixtures had not: every "uncontained" federal fire that day reported NO containment and most were
    weeks or months old (never closed out), and the alert rule skipped the panel's own list test (`fireMatters`), so
    it alerted on fires of unknown size 5.7-9.5 mi off that the route page does not show. `fireAlertsFor` now needs
    `fireMatters && fireIsClose && fireIsCurrent`; 4 new fixtures, each injection-tested.
  - **Still burning (2026-12-25).** The Fire map drew last summer's fires in December. `fireIsCurrent` used to pass any
    fire reporting under 100% containment, whatever its age; it now needs a DATE (found within 14 days, or an ICS-209
    within 7). Seven real records from that day's feed are fixtures, and the guard fails if the map's fires, its
    perimeters or the route panel stop asking, or if hidden fires are not counted on screen. Do not date a fire by
    `ModifiedOnDateTime`: clerical edits renew it, which is why NIFC's own fall-off rules leave them in.
  - **Objective fire PUSH (0592, 2026-12-09).** The data layer is now TWO files, `lib/fire.js` (hooks) and
    `supabase/functions/_shared/fireData.js` (readers + rules, no React, so the `send-push` edge function runs them);
    the guard reads them as ONE text and fails if `lib/fire.js` stops re-exporting the core. It runs `runFireScan`
    with fakes and checks 0592 is plpgsql-only, scan-gated on the push tables, and cannot be aborted by `pg_cron`.
    Injection-tested 4/4. A fixture found a real bug on the way: a target with no coordinate became 0,0 (`Number(null)`).
    The per-do-block scope of the pg_cron check is deliberate: a whole-file search let the NEXT block's handler vouch
    for a block that had none (an injection proved it).
  - **Objective fire alerts (2026-12-09).** Home's Notifications now carry fire trouble at a saved
    objective (`fireAlertsFor` / `firePlaces` / `useObjectiveFireAlerts`, wired as `_fireNotifs` in
    `ClimbMatch.jsx`). The guard runs 8 fixtures through `fireAlertsFor` (only the panel's RED cases
    alert: a listed-but-amber fire, a contained one, a watch, a warning issued for later and a read
    with no answer make none), checks `firePlaces` groups one spot and caps at `FIRE_ALERT_PLACES`,
    and that App gates the reads on the Objectives switch, files the rows under it, and adds them to
    the list. Injection-tested, 4/4: gate removed, rule loosened to `fireMatters`, rows not listed,
    an upcoming warning alerting.
  - **Fire weather over the climb (2026-12-02).** The panel has a SECOND read, `useFireWeatherAt`
    (Red Flag Warnings / Fire Weather Watches whose zone holds the climb's point), so the silent
    branch is now `if (!fires.length && !wx) return null;` and the guard accepts that form. Two new
    rules, each injection-tested: `wq.error` must be read BEFORE the silent branch (dropping it
    renders a failed warning lookup as "no warning"), and `useFireWeatherAt` joins `useFiresNear`
    in carrying no `placeholderData` (it would show the previous route's warning). The error copy
    must also keep "not a report that no warning is in effect".

- **`check:approach-overlay`** (in build) — when a climb has more than one way in, the PICKED one
  drives the whole page and nothing from another leaks under its name.
  - **Hazards (2026-10-25, KNOWN HAZARDS follows the pick).** A way in with its own `hazards` / `objHaz`
    replaces the row's list (`overlayHazards`); one with none keeps the row's. Asserted on fixtures:
    the picked way in's list shows, another's does not, and a list-less way in keeps the row's.
  - **`audit:approach-hazards`** (read-only, not in build) is the catalog census: every switchable way in
    has its own list (MISSING) and no two ways in on one route share identical text (IDENTICAL). It reads
    with keyset paging — an offset-paged filter over the 315k-row table returns 500. It cannot say whether
    a list is RIGHT for its way in; the apply run's `unsure` flags are the reading job.
    **That reading job is done (2026-12-02):** all 67 flagged lists (58 routes) plus four borderline
    routes were researched against outside pages, one way in at a time, and rewritten or confirmed;
    decisions, before/after text and what stays open are in `audits/approach-hazards-unsure/`. Lessons:
    a list written from stored text alone inherits the stored text's mistakes (a wrong basin name, a
    glacier the way in never touches, a ford the "ford-free" way in still makes), and a dated closure
    is not a hazard — it belongs to the road and closure notes, where `audit:expiring-closures` reads it.
  - **A VARIATION (2026-10-24, Boving Roofs on the Southwest Rib)** is a via route the climb leaves
    and REJOINS (`viaPitches`). The guard asserts it keeps its OWN `itinerary` — the parent's narrated
    "7 pitches of 5.6–5.8" on Boving Roofs' page — while still taking the parent's walk, that a plain
    via route still lends its trip plan, and that `wholeLine` orders parent 1–3, own 1–3, parent 6–7.
    Injection-tested: dropping the itinerary exemption fails the first assertion.
  - **Mount Shuksan's Southeast Ridge is why.** It is a summit-pyramid FINISH reached by the
    Sulphide Glacier or the Fisher Chimneys, from two trailheads. The row could hold one: its pins,
    camps and numbers were the Sulphide's while its own road prose named Lake Ann, and its 6,627 ft /
    11.3 km were the whole Sulphide trip, not the ~600 ft ridge.
  - **The model** (`lib/approaches.js`): an `approach_variants` entry may carry `viaRouteId` (a
    sibling route that IS the way in) or `trip` (its own trailhead, whole-trip numbers, GPX).
    RouteDetail lays the picked one over the row ONCE (`route = applyApproach(routeRow, …)`) so every
    panel follows without being rewritten. Unlinked prose cards get no picker — it would change
    nothing.
  - **Every owned key is replaced, including the empty ones.** A way in with no camps recorded
    shows no camps — not the other way in's. That is the half the guard's fixtures pin hardest.
  - **A via route's own `summitTimeHrs`/`totalHrs` are dropped**: they time ITS finish (the
    Sulphide's summit gully), which this climb replaces; the planner times the climbing from this
    route's own pitches instead.
  - **...and a trailhead way in drops the stored way's TIMES, even when it records none** (2026-10-01).
    Windy Peak's Iron Gate way in showed "Long Swamp Trail to the summit and back, 9.5 hr" under
    PUBLISHED TIMES, because the overlay only touched `timing` when the trip carried one. Now the
    stored `approachTimeHrs`, `descentTimeHrs`, `recommendedStart`, `totalHrs` and `sectionBreakdown`
    go for any `trip` (and `sectionBreakdown` for a via route too); only `summitTimeHrs`, the climb's
    own time, stays. A fixture pins it.
  - **Camps follow the pick in both directions** (batch 1, 2026-10-01). The row's `bivy` was
    written for the whole climb, so it held the other way in's camps (Stuart's North Ridge listed
    Goat Pass, the south-side camp, under Mountaineer Creek). The way in the row describes carries
    `camps: [names]`; a `trip` carries its camps whole; a linked route lends only the way in ITS own
    page opens on. A camp both ways share is named on both.
  - **`storedRow:true`** names the way in the row's own trailhead and numbers describe when it is
    not the most-used one (Sloan's Corkscrew stores the Cougar Creek pullout; most parties go up
    Bedal Creek). Without it the picker labelled Cougar Creek's data "Bedal Creek".
  - **The raw column spelling leaks.** `dbRouteToCamel` spreads the row, and `lib/outing.js` reads
    `dist_km` when `distKm` is null — so a way in with no distance showed the other's 4.8 mi. The
    overlay clears both spellings of every owned key; a fixture pins it.
  - **A way in can live on another peak** (the Fury ridge traverse starts on East Fury's summit):
    RouteDetail reads any linked route the peak's own list lacks by id.
  - **SuggestFix is handed `routeRow`, never the overlay** — seeding an edit from the overlay would
    write the Fisher Chimneys pins into the Southeast Ridge's own `waypoints` column. The wiring half
    of the guard fails on any other `<SuggestFix route={…}>`.
  - **Cannot see:** whether a variant's linked data is TRUE — that is `audit:multi-approach` and
    research. Nor a panel that reads a field outside `APPROACH_OWNED_KEYS` that is in fact
    approach-specific; add the key there, not a special case in the panel.

- **`audit:rack-items`** — **the RACK card showed an ice axe**, and three columns and one table put it
  there. Measured 2026-10-15 over **14,200 WA routes**: 1,275 rendered a rack of their own and
  **386** of those printed non-rack gear under RACK — 331 through `detailed_rack` (158 whole
  sentences such as *"Carry an ice axe if snow lingers."* and 226 mixing both: *"A 60m rope and a
  medium alpine rack; light crampons and a light ice axe are recommended into early summer."*),
  33 through `gear` (95 entries — "Helmet", "Sturdy boots that edge well" — reached because db.js
  falls back `rack -> gear` and `routeRackFor` printed whatever came), 22 through `pro_needs`
  (a *"no protection"* statement that goes on to advise an axe), plus 52 `rack` arrays holding
  *"Ice axe and crampons (glacier approach)"*. The other 12,925 routes rendered `DISC_RACK`, whose
  alpine, mountaineering, ice, mixed and scrambling rows carried ice axe, crampons, layers,
  navigation and food — so the generic card did it too.
  - **Two halves, data and reader.** `scripts/oneoff/fix-rack-non-rack-items.mjs` rewrote the data
    (**379 rows** in the first pass, **~20** in the second): the rack half of each sentence stays in
    `detailed_rack`, the non-rack half becomes a `what_to_bring` entry in *"item — qualifier"* form so
    `mergeGearList` folds it into GEAR & ESSENTIALS by item; `pro_needs` keeps the protection
    statement; `rack` arrays keep only rack. The 403 sentence rewrites live in
    `scripts/oneoff/rack-rewrites.json`, keyed by id **and** the exact stored sentence, so a row
    edited since is skipped rather than half-repaired; the script re-reads and reconciles after
    writing (379 of 379 exact). Two routes went rackless after the split and were **researched**
    rather than left to the generic table: Lane Peak's Zipper (pickets, 1–2 screws only with ice, a
    rope to rappel — Mountaineers route page and 2017–2025 trip reports) got a sentence restating the
    rack already in its `rack`/`gear` columns; Mount Adams South Climb's `pro_needs` keeps *"rope and
    glacier gear are not needed"* (Gifford Pinchot NF summit page).
    - The reader half is `isRackEntry` / `isNonRackGear` / `splitRackEntries` in **`lib/rack.js`**:
      `routeRackFor` now returns only the rack-shaped entries of whatever source it answered from, and
      **`rackLeftovers`** hands the entries that NAME non-rack gear to `RouteGearEssentialsBox`, so a
      future import that files a helmet under rack cannot put it back on the card and loses nothing.
      An entry that is neither ("Terrain includes sections of loose boulders.") stays where it is —
      GEAR & ESSENTIALS would be the wrong card for it too — and the audit lists it separately. A
      sentence saying **no** rack is needed is rack information and stays (`unroped`, `non-technical`,
      `no rock gear` are in the rack regex for that reason). `DISC_RACK` is rack-only now; the kit it
      lost is `DISC_ASSUMED`'s and renders there already.
  - **Every state, not just Washington (owner, same day: "make this a general rule for all states").**
    Catalog-wide the three columns are populated on **6,177** routes; the WA pass left **141** of them
    filing non-rack gear — 136 through `detailed_rack` (CA 41, CO 32, WY 23, BC 13, AK 12, UT 10, AB 5)
    and 7 `rack` entries — and the same rewrite ran over them (fourth pass). The audit now reads the whole
    catalog by default and `--state wa` narrows it.
  - **The way down is not rack (2026-12-17).** `isRackEntry` accepts any sentence naming a rope, so
    *"Descent raps are reached with a single 60m rope."* sat on the RACK card. Measured over the whole
    catalog: 1,576 `detailed_rack` sentences and 47 `pro_needs`/`rack` entries were descent or route
    description. Rule the pass used: a rope length needed only to reach the ground is DESCENT; gear to
    carry for a rappel anchor ("bring webbing") and a rope that also serves the climb stay in rack;
    mixed sentences were split. Sonnet classified each sentence (no regex decided a rewrite); rewrites
    live in `scripts/oneoff/rack-rewrites-descent.json` and `rack-rewrites-descent-other.json`. The
    audit's new section lists remaining sentences that talk about the way down and name no gear —
    informational, since the test is a heuristic. Not done: the reader (`lib/rack.js`) does NOT hide
    such a sentence, because a wrong hide would drop real rack.
  - **What it cannot see.** It reads `detailed_rack`, `pro_needs` and `rack`; **`gear` is not a
    finding** — it is the whole gear list by name and the reader splits it. The classifier is two
    regexes: a sentence naming gear it does not know ("portaledge" was added when met) is reported
    as *neither* rather than as non-rack, so a new kind of kit shows up in the second list, not the
    first. It is a WA audit by scope (`--state`), hand-run, exit 1 on any finding; `--selftest`
    asserts `DISC_RACK` and eight classifier cases with no database.
  - **Runs DAILY since 2026-11-26** (a step in `.github/workflows/rappel-length-drift.yml`, anon key,
    whole catalog). Two sweeps had brought it to 0 (#2453, then #2667), and in between **44 routes**
    imported from eleven states had put helmets, axes and approach shoes back under RACK — found
    only because the owner's note sent a session to look. The importers that write `detailed_rack`
    are many (pipeline, one-off research appliers), so the drift is caught where it lands, not at
    each writer. Not a build gate: no code change causes or fixes it. A red run is fixed by adding
    the sentence to `scripts/oneoff/rack-rewrites.json` and running `fix-rack-non-rack-items.mjs`.
    - **One writer refuses it now (2026-12-30).** The data team's `shapeErrors` holds back a
      `detailed_rack` sentence this audit would fail (`nonRackSentences` in
      `scripts/lib/rope-and-rack-rules.mjs`, the same two classifiers), after 33 more routes had to be
      re-homed (#5006). Still caught only where it lands: `pro_needs` (this audit's own regex, not
      shared), the `rack` array, and any run that writes outside the data team.
  - **The *neither* list is a backlog now, not noise (2026-11-26).** The owner's rule reads "Rack only
    needs to be the protection", so a sentence that is neither rack nor gear ("The rock is chossy.",
    "Rap the route.", "The landing is flat.") does not belong on the card either. **877 sentences on
    827 routes** were each read and sorted: **464 are rack** that the regex misses (cam sizes, "Fingers
    through hands", "Chains finish it", runout and ground-fall notes, spotting) and are listed by id +
    exact sentence in `scripts/data/rack-entries-reviewed.json`, which the audit skips; the other 413
    are rewrites in `scripts/oneoff/rack-rewrites-neither.json`: `toBeta` (rock, landings, pitch
    lengths, conditions), **`toDescent`** (rappels, lowering, walk-offs, appended to `descent_text`,
    which DESCENT on the Plan tab reads), packing-list gear, or a dropped empty fragment ("For gear,
    note the following."). The classifier stays two regexes on purpose: the reader leaves a neither
    sentence on the card either way, so widening the regex would only hide the backlog. The fixer
    paces itself at one write a second past 50 rows and stops when `dbslot.mjs check` fails.
    - **Third pass, 2026-12-09**: the fill runs had added 385 more neither sentences on 371 routes.
      290 were read as rack and joined the reviewed list; 96 were rewritten (69 to DESCENT, 18 to
      beta, 9 empty fragments such as "Gear." dropped, one of them a split). A rope length ("Lowering
      needs a 70m.", "Use two 60's to rap the route.") was read as RACK, not descent, so the
      one-rope rule for the RAPPELS section is not fed a two-rope sentence. The list grows with
      every fill run; expect to repeat this pass.
    - **Fourth sweep, 2026-12-09 (later the same day)**: 3 more, all Utah trad, all rack (fixed rings
      on the top ledges, a cam list, "Fingers to fists."); added to the reviewed list. The audit
      read 0 neither and 0 non-rack across 20,376 routes afterwards.
  - **Trap: `rackFromText` splits on "Mt." and "Mr."** — "Nothing demands a rappel, though Mt." is
    one "sentence". A rewrite keyed on the head of such a split must also handle its tail.

- **`check:declination`** asserts that **the base-of-the-climb arrow turns a magnetic phone compass
  into TRUE north**. *Point the way with your compass* (`BaseCheckinPanel`, 2026-10-28) rotates an
  arrow toward the base from `bearingDeg`, which is TRUE, against the phone's heading, which is
  MAGNETIC: WebKit fills `webkitCompassHeading` from `CLHeading.magneticHeading` and corrects nothing
  (`WebCoreMotionManager.mm`, read 2026-10-28), and Android's absolute orientation follows the
  geomagnetic field. In the Cascades the gap is ~15°, so without the correction the arrow points at
  the wrong line from 100 m and looks exactly like a right one. The correction is `declinationDeg`
  in **`lib/declination.js`**, a World Magnetic Model evaluator carrying NOAA's WMM2025 coefficient
  file verbatim.
  - **It EXECUTES the model** against NOAA's own 100 published test values (`WMM2025_TestValues.txt`,
    shipped in the coefficient zip), each within 0.01° — NOAA prints two decimals, so the measured
    worst case of 0.005° is rounding alone. It then runs the heading helpers in `lib/baseCheckin.js`
    on constructed events: an iPhone heading plus the declination, Android's counter-clockwise
    `alpha`, the screen-angle term, refusal of a non-absolute `alpha` (measured from wherever the
    phone faced when listening began, never north) and of iOS's uncalibrated `-1`, the eight turn
    words, and the circular average (359° and 1° → 0°, not 180°).
  - **What it cannot see.** Whether a real phone's sensor is right: a magnetometer near a rack or
    against rock is off by more than any declination, which is why the card tells the climber so,
    shows iOS's own accuracy when it exceeds 25°, and stops pointing inside GPS error. The model is
    valid 2025.0–2030.0; replace the `COF` table with WMM2030 when NOAA publishes it (the test file
    in the new zip replaces `NOAA` here).

- **`check:bare` section 6, rewritten 2026-11-13 (crag facts on one line, crag-wide facts on the crag).**
  The old assertion — every missing fact a "Not on file yet" ROW with "+ Add" as the next segment —
  is replaced: each discipline fact must appear as a `+ <Fact>` button, none may still render as
  its own "Not on file yet" row, and there are at most five "Not on file yet" lines (the card,
  WHERE IT STARTS, RACK, GEAR & SAFETY, CONDITIONS). New cases: a crag with `seasonMonths` shows
  Season "(the crag's season)" and offers no `+ Season`; a wall with only an ancestor season shows
  "(the area's season)"; with `onSubmitAreaEdits` wired (it was `onSuggestAreaEdit` until 2026-12-16, when the crag's rows moved into the route's own sheet), Season and Aspect read `+ … · crag` while
  Location stays the route's; on an `areaType: "area"` (not editable on the area page) nothing goes
  to the area editor. `render()` now takes a third `extra` props argument for such cases.
  - Trap met: react-dom/server escapes the apostrophe, so a regex on "crag's" must also accept
    `&#x27;`. And a value read from a `const` declared later in `RouteDetail`'s body throws "Cannot
    access … before initialization" when the JSX reading it is built earlier — `check:bare` caught
    `areaFactEdit` doing exactly that on every tab; declare it before the first TechStats mount.

- **`check:profile-gain`** asserts that **the Gain and Loss above the elevation profile add up, and
  that GPS jitter on steep ground is not counted as climbing** (`lib/elevGain.js`, read by
  `src/components/ElevChart.tsx`). In the build; no database, no browser.
  - Why: a test of the profile on live data (2026-11-23, 430 drawn profiles) found 23 routes reading
    more than twice their whole relief as gain. Liberty Bell's Beckey Route printed 15,393 ft on a
    recording spanning 2,372 ft. Its stored elevations match the ground (USGS 3DEP) to within a foot
    at the same points, so they are terrain heights read at each GPS point, and on steep rock a few
    metres of sideways wander moves that height by tens of feet (neighbouring samples up to 266 ft
    apart). The flat 10 ft deadband counted all of it.
  - What was measured before choosing the method, so it is not re-derived: a wider flat threshold
    does not cure it (8,248 ft at 80 ft); a distance-smoothing window wide enough to help erases real
    climbing on clean recordings (at 250 m, 88 routes read below their own net climb); a running
    deadband with a jitter-scaled threshold loses the top of the climb on 10-14 routes. Turning
    points with the jitter-scaled threshold (5 x local RMS departure from a 150 m average, over 400 m)
    lost nothing on any route, moved clean recordings by about 1%, and took routes within 10% of
    their stored gain from 180 to 201 of 354.
  - What it cannot see: whether a route's stored track is the right track. Dot Mountain's profile
    reads 16,000 ft because the recording is 75 km of walking; no way of counting changes that. And
    the worst jumpy recordings are halved, not cured (Colfax Cosley-Houston 20,427 -> 8,715 ft on
    5,800 ft of relief), so a profile gain far above the headline gain is still worth reading as a
    track question.
  - Section 4 carries its own proof it can fail: the same jumpy recording under the flat threshold
    must read over 1.5 times the real climb.
  - Section 6 (2026-11-23): a track that starts more than 2 km from the trailhead pin prints no Gain
    and Loss (`RouteMapProfile` reads `trackCoverage`'s `missingApproach` and hands `partial` to
    `ElevChart`). A study of the 63 profiles still far from their headline found 21 whose track
    starts over 1.5 km from the pin; the 2 km bar is `trackCoverage`'s existing one, not a new number.
    It cannot see a recording that also goes over other peaks, or one that runs downhill.
  - Trap met: a sharp summit turnaround is itself a departure from the local average, so even a
    perfect recording's threshold lifts to 20-30 ft for a few samples at the top. The guard asserts
    that honestly (10 ft on the slopes, under 30 at the turnaround) and that the totals stay exact.

- **`check:bare` section 8 (2026-11-25): every discipline's sections, drawn EMPTY, in order.** Owner note: sections that match the discipline must show with no data, in one order per discipline. The section reads headings off two markers added for it, `data-section-head` on SL's divider form (RSL) and `data-card-head` on CardHead and Head (the enrichment panels' title, e.g. SEASON), so a section counts only when its HEADING is drawn. Per discipline and tab it asserts a list in order (other headings may sit between). Built from a census: the three most-filled real routes of each discipline vs the same rows emptied (dbRouteToCamel + SSR, script kept out of the repo). Deliberately NOT required: DESCENT on single-pitch crag lines, RAPPELS on scrambles / Class 1-3, TRIP PROFILE (derived), AVALANCHE FORECAST/TODAY, PRO TIPS. Injection: restoring CLIMBING ROUTE's old `!isPitched` empty gate fails alpine, ice and mixed planner by name. A trad line on a peak uses the mountain layout (`catOf`), so the census's order check compares by layout, not by `discipline`.

- **`audit:next-door`** — **are the climbs NEXT DOOR right?** (owner note, 2026-11-26: *"Are routes next door
  correct? Audit all"*). NEXT DOOR (`WallNeighbours`) shows the climbs either side of a crag climb by
  `routes.sort_order`; every position came from Mountain Project's area pages (`data-lr`) through
  `order-from-mp.mjs`. The audit re-reads the SAME cached pages (`~/dev/mp-fresh`, `~/dev/mp-data/_mp`; the
  later crawl wins) and asks of every wall that draws the card: TIE, ORDER (ours vs MP's left-to-right, outside
  the longest run they agree on), FOREIGN (a position that is a place on ANOTHER MP wall), MP-UNPLACED,
  DUPLICATE (ours holds a name MORE times than MP lists it), NO-SOURCE, SPLIT, and **GAP** (a climb MP places
  that we hold in the area WITHOUT a position, so the card steps over it). Read-only; `--refresh` re-reads the DB
  (service key, keyset paged, ~4 min), otherwise it uses the cached read.
  - **First run (2026-11-26): the ORDER was almost entirely right** — 18,807 walls, 172,414 climbs, 153,607
    left/right pairs, 4 ORDER and 6 FOREIGN findings. **What was wrong was the CLIMBS, not the order: a climb
    stored twice.** Our first import's row under an older name (*RBF*, *Holy War*, *Webelo*) sat beside the row
    the wall-order run matched or ADDED under MP's current name (*Resting Belayer Face*, *Holey War*,
    *[L] Webelo*), so NEXT DOOR named a climb as its own neighbour. 557 name-alike pairs among the 2,075 placed
    climbs MP no longer lists; each was read against OpenBeta's OLDER copy of MP's list (a rename shows the old
    name there and the new name on MP, never both) by two Sonnet reviewers, then every SAME read again by hand.
    **201 merged** (the script that is now `scripts/pipeline/merge-or-delete.mjs`: the MP-listed row keeps its name and position,
    fills each blank column from its twin, keeps the higher grade; a twin anything points at is SKIPPED, never
    cascaded — 4 were, each one duplicate `route_field_evidence` row its keeper already held). Record, verdicts
    and merge log: `audits/next-door-2026-11-26/`.
  - **Kept apart on purpose, do not re-merge:** placeholder names with different grades (*Unknown*, *N/A*,
    *Unknown Left* 5.10c/d / 5.10b — owner rule from 0271), *Black Sabbath* / *Black Slabbath*, *Lower Abyss* /
    *The Abyss*, the 33 UNSURE pairs in `verdict-*.json`, and ice-and-rock pairs of one name (*Centerfold*,
    *Percolator*, *Discord*: MP files both on the wall).
  - **Also fixed:** three walls split across two of our areas (The Pit, MN: 6 rock climbs moved off the bouldering
    copy; Glory Dome North Face, CA: 3 climbs filed under "Glory Dome Routes"; *The Lighthouse*, NV, filed on
    Spy Cliff — `fix-next-door-walls-2026-11-26*.mjs`), the Praying Monk East Face order, MP re-ordering X-World Wall II after our run, and 11 GAP
    climbs (Emerald City KY, West Wall WA ×5, Upper Tier, West Face) — `scripts/pipeline/reorder-walls.mjs`,
    which refuses a plan that is not exactly the wall's placed climbs plus the named additions.
  - **Its denominator:** 170,334 climbs are checked against MP's own row; **1,883 placed climbs MP does not list**
    (OpenBeta-anchored older climbs, later adds) are checked only for ties and duplicates — their place is not
    verified against anything. A full rename with no shared words was searched separately (an unlisted climb
    next to a climb the run ADDED): 30 candidates, 6 one climb, merged.
  - **Trap met:** MP lists two climbs called "Project" at Hassler Crag and two "East Face" at the Praying Monk;
    a name match there pairs the wrong rows. It matches by name only when MP lists that name ONCE on the wall.
  - **Trap met (the merge tool):** `supabase db query` prints the SQL error on STDOUT and only "Initialising
    login role..." on stderr; reading stderr turned a refused pair into an unexplained stop.

- **`check:route-sheet`** (owner's note, 2026-12-24: the PDF "needs to share all the details it only shows a little bit
  now") guards *Save as PDF* on a climb. It bundles `lib/routeSheet.js` with esbuild and prints a synthetic mountain route
  whose every field holds its own token, a crag route and a bare one: each token must reach the page, a heading never
  stands over nothing, nothing prints undefined/null/NaN, stored text is escaped, lengths follow the units, a failed read
  is SAID, and the window opens before the first await. PRIVACY: the page leaves the app, so no reporter is named and only
  a report marked public prints its words (`_vis` from `tripRowToActivity`, `visibility` on your own); a stored report
  that does not say is treated as not public.
  - **A field added to the route page is NOT added here by itself.** Add it to `routeSheet.js` and give it a token in the
    guard's `peak` or `crag`. Rows a card works out come from the card's own exported function (`accessRows`,
    `summitLegs`, `trailheadInfo`, `rackCardLines`, `gearEssentials`, `emergencyFacts`), so those cannot drift.
  - **What it cannot see.** Whether the PDF LOOKS clean. Print one: Playwright's `page.pdf()` over the bundled sheet with
    `preferCSSPageSize` gives the real pages. Look for a last page holding only the footer, a heading repeated by its
    first row, and long text squeezed into a narrow column: all three were there on the first draft.

- **`check:crag-guide`** (2026-12-09, theCrag audit item 3) guards the area page's **Print guide** on a crag or
  wall: `fetchCragGuide` (lib/db-catalog-more.js) reads the areas under it a level at a time and their climbs, and
  `cragGuideHtml` (lib/cragGuide.js) turns them into one printSheet page. The guard bundles cragGuide.js with esbuild
  and drives synthetic crags: grade bands ("5.10a" with "5.10d"), wall order (sort_order, an unplaced climb last by
  name), sections (the crag first, walls depth-first A to Z, an empty wall left out), BEST AT EACH GRADE (worthy
  climbs only, easiest band first), and the page itself: escaped, no undefined/null/NaN, a column nobody fills
  dropped, lengths in the climber's units, no tick column when ticks were not read and a NOTE when the read failed,
  PARTIAL when the read was cut. TOPOS (2026-12-16): a photo prints under the wall holding most of its drawn climbs, numbered to
  that wall's rows; a one-point line, a non-https photo and a photo of no listed climb are left out; URL, alt and caption
  escaped; a failed topo read SAID. Wiring: the window opens BEFORE `await fetchCragGuide(` (a window opened after an
  await is a blocked pop-up), printSheet takes it as `opened`, and a failed read closes it and toasts. *Done* is ticked through
  `isCompletedTick` (2026-12-26: it had ticked attempts, projects and conditions-only reports).
  - **What it cannot see.** Whether the printed page LOOKS right on paper (print one by hand), whether the live
    read stays inside the caps on a real crag, and whether a photo has LOADED before the climber prints (the page draws
    it straight from storage; a slow image prints blank until it arrives).
