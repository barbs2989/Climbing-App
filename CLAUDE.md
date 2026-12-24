# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.
It is loaded into every session, so it holds only what nearly every task needs: the command index,
the architecture, and the working rules. The detail lives in `docs/`:

| Read this | Before you… |
|---|---|
| [CURRENT_STATE.md](CURRENT_STATE.md) → `docs/features/*.md` | work on any area of the app: what it does now, its files, tables and connections. **A PR that changes how an area works updates that area's doc in the same PR**, and adds a line to CURRENT_STATE.md's recent changes |
| [docs/guards/README.md](docs/guards/README.md) | change, remove, reason about, or add any `check:` / `audit:` script (one notes file per area) |
| [docs/codebase/supabase-scripts.md](docs/codebase/supabase-scripts.md) | write a script that reads or writes Supabase, or run a DB guard from a worktree |
| [docs/codebase/hand-written-sql.md](docs/codebase/hand-written-sql.md) | hand the user SQL to paste into the Supabase SQL Editor |
| [docs/codebase/route-identity.md](docs/codebase/route-identity.md) | resolve, dedupe, import or write to route rows by id |
| [docs/codebase/enrichment-prose.md](docs/codebase/enrichment-prose.md) | write researched text into any existing `routes` column |
| [docs/codebase/scraping.md](docs/codebase/scraping.md) | fetch a web page from a script or research agent (Firecrawl fallback, its key and limits) |
| [docs/codebase/research-ledger.md](docs/codebase/research-ledger.md) | research or verify route facts, or touch `route_field_evidence` / the lock rules (skills: `.claude/skills/route-research/`) |
| [docs/codebase/deploy-and-icons.md](docs/codebase/deploy-and-icons.md) | touch `public/`, the manifest, the icons, or the Pages base path |
| [docs/codebase/algorithms.md](docs/codebase/algorithms.md) | change the partner match score (`compat()`) |
| [docs/codebase/maintainability.md](docs/codebase/maintainability.md) | debug something that broke on a climber's phone (`npm run errors:read`), look after the LIVE app (`npm run ops:status`, the post-launch runbook), or ask where code lives and why it is shaped the way it is |
| [docs/refactor-progress.md](docs/refactor-progress.md) | extract a component into `src/components/`, or touch one that already lives there (conventions, the per-PR procedure, and where the last session stopped) |
| [docs/BACKEND.md](docs/BACKEND.md) | work on the schema or the catalog pipeline (its "still simulated" lists run stale — re-derive from `lib/db.js`) |

## Commands

The index is grouped by area; each heading names the notes file for the guards under it.

```bash
# ── Build and run ──
npm install        # install deps (React 18 + Vite)
npm run dev        # local dev server with HMR
npm run build      # production build to dist/ — runs every guard in build:guards first (concurrently), then vite
npm run preview    # serve the built dist/ locally
npm run errors:read # what crashed on climbers' phones (app_errors), grouped, each stack frame mapped back to file:line via the build's source maps (service key, DB gate)
npm run ops:status # is anything on main red, and since WHEN? every workflow's state, how often each cron REALLY ran, open Dependabot + stale PRs (gh only; the Ops status workflow keeps ONE ops-status issue in step)
npm run clean:worktrees # list worktrees + local branches whose PR merged (idle 24h, nothing untracked or precious); -- --apply removes them

# ── Guard infrastructure — notes: docs/guards/infrastructure.md ──
npm run check:drift# does the live site actually serve the current tip of main?
npm run check:ci-cancel # can a guard running on main be cancelled by the next merge? (in build)
npm run check:quiet-box-wiring # every BROWSER probe refuses an oversubscribed box BEFORE launching one (in build)
npm run check:guard-wiring # every guard RUNS, is named here, and this file agrees about its CREDENTIAL (in build)
npm run check:action-versions # no workflow pins an action below the version we moved to (in build)
npm run check:portable-scripts # no script uses a spelling that breaks on WINDOWS: a URL's .pathname as a path, npx/npm spawned by name, import() of a bare path (in build)
npm run check:types # every TypeScript file under src/ type-checks, strict — Vite strips types and checks nothing (in build)
npm run type-check # the same as check:types, under the name the owner asked for
npm run lint # ESLint, every rule an error: unused variables, `any`, rules-of-hooks + hook dependency arrays; ZERO findings, no baseline file, every disable names its rule and a reason (in build)
npm run measure:guard-reach -- --out before.json # ...then --out after.json --compare before.json: did moving code make a guard go BLIND? (hand-run around every extraction)

# ── Static code guards — notes: docs/guards/static-code.md ──
npm run check:refs # identifiers referenced but never bound (runs in build + CI)
npm run check:jsx-comments # a comment in JSX children position renders to the USER (in build)
npm run check:no-emoji # the app draws NO emoji — an ActionIcon or the words alone (owner, 2026-10-25); the one exception is the REACTIONS table (owner, 2026-11-05) (in build)
npm run check:no-left-stripes # no box wears a thick coloured line down its LEFT side — a knot, a corner glow or a tinted panel instead (owner, 2026-11-25) (in build)
npm run check:no-purple-text # the app draws NO purple text: C has no purple token, and the few purple MAP marks are an allow-list (owner, 2026-11-25) (in build)
npm run check:no-nul  # no source file git would treat as BINARY, so diffs stay readable (in build)
npm run check:double-submit # a button tapped twice writes ONCE: every non-idempotent insert exported from lib/db.js is wrapped by lib/inflight.js `once` (in build)
npm run check:no-secrets # no Supabase service key, service_role JWT, or literal anon key / project URL in source (in build)
npm run check:safe-href # no link can run script: every dynamic href goes through safeHref(), and both builds carry the CSP (in build)
npm run check:script-roots # no script reads the app files of somebody ELSE's worktree (in build)
npm run check:dup-attrs # a declaration written TWICE: the later wins, the earlier is dead (in build)
npm run check:field-outline # every text field (input, textarea, select) is outlined in C.field, never C.border — its outline is what shows where it is, so it needs 3:1 (in build)
npm run check:no-module-scope-core-reads # a component core imports BACK must not read core at module scope — the bundle throws before React mounts (in build)
npm run check:bottom-panels # a fixed panel at the bottom must RESERVE the space it covers (in build)
npm run check:hooks# React hooks-rules violations (runs in build + CI)
npm run check:back-button # the phone's Back button steps back inside the app (lib/backButton.js), and NO sideways swipe changes the page — removed 2026-11-18 (in build)
npm run check:page-trail # closing a popup returns to the page it was opened from, never the tab underneath — lib/pageTrail.js (in build)
npm run check:fix-filter # the "you are here" dot on every map (lib/fixFilter.js): which readings count, the dot smooths jitter standing still but keeps up walking, a coarse first fix frames its ring instead of zooming in (in build)
npm run check:dead-props # props passed or declared but never read (runs in build + CI)
npm run check:boot # index.html's boot placeholder AND the Help tour still match the real nav
npm run check:screen-lists # every guard walks EVERY tab the app has, and no tab it hasn't (in build)
npm run check:icons # the app declares an icon, and every icon it names exists (in build)
npm run check:toast-reachable # every screen App returns can SHOW a toast (in build)
npm run check:clickable # no NEW control that only a mouse can operate (in build)
npm run check:overlays # every overlay inside #appscroll is portalled to document.body (in build)
npm run check:overlay-width-cap # a full-screen view must be drawn in the app's own 520px column (in build)
npm run check:disc-labels # one spelling per discipline, everywhere (in build)
npm run check:a11y-names # every control a screen reader reaches has a name (in build)
npm run check:flex-scroll # no scroll pane in a flex column that cannot actually scroll (in build)
npm run check:dialog-dismiss # every dialog can be left without guessing (in build)
npm run check:popup-chrome # ...and every ✕, ← Back and remove-✕ in the app look the SAME — lib/popupChrome.js (in build)
npm run check:tap-slop # a touch just off a small control still reaches it — lib/tapSlop.js stays installed, 44px, and never steals a hit (in build)
npm run check:dropdown-targets # every dropdown toggle is DRAWN 44px tall, and every turning chevron sits in a control that says aria-expanded (in build)
npm run check:doc-paths # every file path this document names still EXISTS (in build)
npm run check:feature-docs # every docs/features doc names files and SYMBOLS that exist, and CURRENT_STATE.md indexes them all (in build)
npm run check:injection-anchors # every INJECTION CASE still LANDS, so a guard's proof cannot rot (in build)
npm run check:zindex # the toast stays above every overlay, so an error can be read (in build)
npm run check:scroll-containment # every scroll pane contains its overscroll, so a sheet never reads as STUCK (in build)

# ── Browser walks — notes: docs/guards/browser-walks.md ──
npm run check:ui   # drives the real app in Chrome and asserts per-screen invariants
npm run check:overlay-discovery # every modal the app declares is still reachable by the guards (in build)
npm run check:zero # walks every tab and all 27 modals as a BRAND-NEW account sees them
npm run check:signed-in # walks a REAL signed-in account that owns a crew and a group
npm run check:message-delivery # a message from a SECOND real account arrives, and names its sender; a climb it shares opens
npm run check:block-guarantees # blocked: cannot read, message or crew-invite you (2 real accounts; hand-run)
npm run check:new-climber-journey # a new climber onboards, opens a crew, removes a friend — did any of it reach the DB? (hand-run)
npm run check:overlay-scroll # no overlay pane may chain its scroll to the page behind
npm run check:pinned-dismiss # a popup's ✕ / ← Back stays on screen, and tappable, scrolled to the end; and a popup OPENS at its top unless it edits one field
npm run check:overlay-fullscreen # on a phone every popup COVERS the screen as a page; the app behind never shows through
npm run check:a11y-badges # no control announces two fragments welded into one token
npm run check:selected-state # a control that LOOKS selected must SAY it is selected
npm run check:control-names # a control says WHAT IT IS; a switch says what it is SET TO (in build)
npm run check:axe # every screen, signed in AND signed out, passes axe-core's WCAG 2.2 A/AA rules (render-guards.yml)
npm run check:blue-on-blue # no blue TEXT on a blue BOX: the RENDERED colours, a fill on a wrapper included (render-guards.yml)
npm run check:overflow # nothing runs off the right-hand edge of a 390px phone
npm run check:anniversary # the climb-anniversary notification still reaches a screen

# ── Outages and failed reads — notes: docs/guards/outage-and-read-failures.md ──
npm run check:verification-fallback # a failed verification read must not un-verify you (in build)
npm run check:profile-edit-gate # a failed profile read must not open an editor that WIPES it (in build)
npm run check:outage-copy  # an OVERLAY must not read a failed read as an empty account (in build)
npm run check:topo-outage-copy # the topo box must not invite the FIRST topo when the read failed (in build)
npm run check:outage-landmark # ...and check:outage's own sub-tab landmark must identify that view (in build)
npm run check:overlay-absence # every overlay that claims you have none is gated or explained
npm run check:outage # with the database down, does any screen say you have nothing?
npm run check:read-failures # no failed read that a caller reads as an empty one (in build)
npm run check:write-readers # a write REFRESHES every cached query that reads its table — the acting screen is not the only reader (in build)
npm run check:outage-flag-reach # no outage flag that is computed and then read by nothing (in build)
npm run check:chunk-reload # a lazy screen whose file a DEPLOY removed reloads once, not "This screen hit a bug" (in build)

# ── Honesty of what the screen claims — notes: docs/guards/honesty-claims.md ──
npm run check:conditions-score # the crag CONDITIONS SCORE adds up, leaves out what it did not measure, and stays off alpine (in build)
npm run check:alpine-conditions # the ALPINE Conditions tab: each discipline its own flags, a start counted back from the Planner, nothing it did not read; snow bridges only where a route was REVIEWED as glacier travel (in build)
npm run audit:conditions-forecast # does the crag SCORE agree with the forecast panel beside it, and with NWS + MET Norway, about RAIN? (many crags, every state; network only, no DB; --selftest needs none)
npm run audit:glacier-travel -- --state wa # which routes still get snow / glacier warnings on a GUESS? (routes.glacier_travel / snow_in_season not settled; the per-state worklist, read-only)
npm run check:no-sources  # no screen prints a field named source, or any text about sources or "auto-generated" (in build)
npm run check:preview-claims # no toast tells a climber the app is a PREVIEW, a demo or a simulation (in build)
npm run check:policy-claims # no legal surface claims a control or a capability the app lacks (in build)
npm run check:offline-claims # an offline promise is backed by the write that makes it true (in build)
npm run check:match-percent # the match % blends what the screen SAYS it blends; no term may saturate it (in build)
npm run check:profile-claims # the résumé and the profile claim only what they can support (in build)
npm run check:claims # no success toast for a write that only runs signed-in (in build)
npm run check:writes # no success message in front of a write whose failure is unobservable (in build)

# ── Settings, forms and persistence — notes: docs/guards/settings-and-persistence.md ──
npm run check:photo-removal # a climber can take their OWN photo down, and only their own (in build)
npm run check:onboarding-reach # a climber who has not onboarded is ASKED; one who has is left alone (in build)
npm run check:profile-draft-persists # a profile field the editor collects and the DB can hold must be SENT (in build)
npm run check:visibility-switches # a rendered visibility switch must PERSIST, or it promises nobody (in build)
npm run check:notification-switches # ...and a notification switch must SUPPRESS something, or it hides nobody (in build)
npm run check:count-matches-its-list # a count and the list under it must agree — on ONE screen (in build)
npm run check:float-plan-persistence # a form on a sub-tab must survive leaving it — float plan AND planner (in build)

# ── Units and formatting — notes: docs/guards/units-and-formatting.md ──
npm run check:units # a surface renders in the climber's units, and a control that WRITES converts first (in build)
npm run check:date-locale # every date or time on screen is formatted through the climber's date preference, never the device default (in build)

# ── Seed data and identity — notes: docs/guards/seed-and-identity.md ──
npm run check:seed-history # seed climbs must never be attributed to a real account (in build)
npm run check:dead-flag-gates # UI fed only by a constant a false flag empties (in build)
npm run check:sample-content-removable # the sample content really does come out with the flag (in build)
npm run check:seed-only-surfaces # a component reachable ONLY on the seed path renders for nobody (in build)
npm run check:crew-member-readers # no crew member id resolved against seed CLIMBERS (in build)
npm run check:real-profile-rows # no row prints a level/trust a real profile lacks (in build)

# ── Social, crews and groups — notes: docs/guards/social-and-crews.md ──
npm run check:mutual-friends # a mutual friend is real, named as they asked, and counted as the list that renders (in build)
npm run check:crew  # guards the crew "Ready" calculation (in build)
npm run check:target-ask # "Did you climb it?" asks only about a target day the ACCOUNT holds, that has passed, with nothing logged since (lib/targetAsk.js); App goes through it, behind its three reads (in build)
npm run check:partner-areas # crag partners are found by AREA both ways up the tree, and a crag-route objective is a tick list, not a match signal (in build)
npm run check:crew-place # a crew has ONE place, a route or an area, and every surface that names it resolves it through crewPlace() (in build)
npm run check:rank-breakdown # the climbs behind a Ranks number ADD UP to it: leaderboard() and rank_breakdown() count the same way, and the sheet's sentences state the SQL's constants (in build)

# ── The route page — notes: docs/guards/route-page.md ──
npm run check:bare # renders a route with NO enrichment — the shape 99.5% of them have
npm run check:access-checked-line # the road/access CHECKED DATE reaches a screen (in build)
npm run check:no-rack-class-1-3 # RULE: a Class 1-3 route (headline grade, any discipline) or a hike has NO RACK card; its own rack items go to GEAR & ESSENTIALS; and NO ROPE (ROPEWORK, harness, rope fields) unless it crosses a glacier (in build)
npm run check:trailhead-directions # ONE way to drive there, coordinates with it, labels that match (in build)
npm run check:trailhead-direction-shape # ...and those directions END AT THE TRAILHEAD, not a hike narrative (in build; --live daily)
npm run check:approach-section # ONE approach section; the most-used way in is first, marked, and carries the paragraph (in build)
npm run check:area-name-embed # an areas() embed missing `name` prints "undefined" at a climber (in build)
npm run check:area-surfaces # a climber can DISCUSS an area and NAVIGATE to a crag (in build)
npm run check:area-edit-fields # the seven editable AREA fields are ONE list — constraint, applier, editor and page agree (in build)
npm run check:area-page-honest # the area page prints only STORED facts, its chart headline is the sum of its bars, and it drives there ONCE (in build)
npm run check:crag-guide # PRINT GUIDE on a crag or wall: stored facts only, walls A to Z and climbs left to right, in your units, escaped; a failed tick read or a cut guide is SAID; the window opens before the reads (in build)
npm run check:photo-contract # route photos keep their ordering, refusal and gating promises (in build)
npm run check:fire # the wildfire surfaces cannot claim what they don't know (in build)
npm run check:field-renders # every enriched route column actually reaches a screen
npm run check:profile-gain # the Gain and Loss above the elevation profile add up, Gain minus Loss is last minus first, and GPS jitter on steep ground is not counted as climbing (in build)
npm run check:declination # the base-of-the-climb arrow turns a MAGNETIC phone compass into TRUE north, to NOAA's WMM2025 test values (in build)
npm run check:summit-briefing # a peak page states only what its routes AGREE on — and does not withhold what they do
npm run check:token-boxes  # no element shaped like a chip holds a paragraph
npm run check:pitch-split # every pitch_detail entry is a row of ROUTE BREAKDOWN, in order (in build)
npm run check:climber-hazards # every hazard climbers reported RECENTLY is announced on Overview and Safety by ONE rule; neither votes nor the route's own text hide one (in build)
npm run check:approach-overlay # the PICKED way in drives the page, nothing from another leaks, edits hit the stored row (in build)
npm run audit:approach-hazards # does every way in you can pick show its OWN hazard list? (MISSING / IDENTICAL, read-only)
npm run audit:next-door    # are the climbs NEXT DOOR right? every wall's left/right vs Mountain Project's own order: ties, order, a position from another wall, a climb stored twice, a climb MP places that we leave unplaced (--refresh re-reads the DB)
npm run audit:rack-items   # does any rack column, in ANY state, file NON-RACK gear (an ice axe, a helmet) where the RACK card reads? (--state wa narrows; --selftest needs no DB)

# ── Camping and bivy — notes: docs/guards/camping.md ──
npm run check:camping      # CAMPING & BIVY reaches Planner, and merges both stores (in build)
npm run audit:camp-elevations # are the camp elevations already ON SCREEN right? (99% are)
npm run audit:camp-route-fit  # is this camp plausibly usable FOR THIS ROUTE? (6 candidates)
npm run audit:camp-pins       # is every camp the panel lists a PIN on the map, with a coordinate, ON the recorded track?

# ── Planner estimates, gain and rappels — notes: docs/guards/planner-and-rappels.md ──
npm run check:logged-times # a climber’s logged time reaches the planner (in build)
npm run check:pitch-discount # the climbing-time discount is bounded, and the planner SAYS it applied (in build)
npm run check:rappel-single-rope # the headline rappel count is the single-rope one (in build)
npm run check:gain-floor-stated # a gain the route's own PINS contradict is stated (in build)
npm run check:impossible-leg # ...and no leg prints a distance its own two pins make impossible (in build)
npm run check:sun-times # the Calendar's sunrise and sunset match an ephemeris to the minute — longitude, equation of time and DST included (in build)
npm run check:itinerary-shape # a trip plan is day by day or NOTHING, never prose (lib/itineraryShape.js), and every pipeline loader and trip-plan apply script still refuses prose (in build)
npm run audit:itinerary-shape # does every LIVE trip plan follow that rule? fails on prose; reports gap days (service key)
npm run audit:itinerary-gain-loss # do a trip plan's per-DAY gain and loss close (out-and-back climbs what it drops), keep a sane pace, and agree with the route? read-only, service key
npm run check:return-leg      # the walk is split at the summit, a route's stored legs win, the descent is the longer of stored and walked, and each red warning names the DAY it lands on (in build)
npm run check:trip-profile # every route walked to a summit draws TRIP PROFILE, empty or not, and its legs split the route's own figures (in build)
npm run check:leg-loss-regain # the leg cards print the downhill on the way up (Loss) and the uphill on the way back (Regain) from PUBLISHED figures only (0449), never measured; a loop's whole-outing gain is not printed as a leg (in build)
npm run audit:gain         # is a route gaining LESS than its own waypoints demand?
npm run check:rappel-lengths # can the rope a route describes actually reach the rappel it states?
npm run audit:rappel-claims  # does `rappels` claim raps the route's own descent_text denies?
npm run audit:rappels      # do a route's rappel fields agree with each other?
npm run audit:rappel-one-rope # does the RAPPELS section describe ONE rope only — no station past one rope's reach, no two-rope wording? (--selftest needs no DB)
npm run audit:rappel-section-gap # does a route's OWN text describe rappelling while RAPPELS holds nothing? (reads the nightly snapshot: network only, no DB; report-only; --selftest needs neither)

# ── Waypoints and tracks — notes: docs/guards/waypoints-and-tracks.md ──
npm run check:wp-styles    # the app can DRAW every waypoint type it recognises (in build)
npm run check:waypoint-placement # an undrawable waypoint says so, and one test decides (in build)
npm run check:waypoint-dedupe # a route has ONE summit, MORE THAN ONE trailhead, and an upper AND a lower (in build)
npm run check:track-caveat # a line drawn between waypoints must not pose as a GPS track (in build)
npm run check:gpx-caveats  # ...and the DOWNLOADED file must carry that same caveat (in build)
npm run check:waypoint-caveat # manufactured waypoint COORDINATES must say so — incl. vs the GROUND (in build)
npm run audit:coord-origin # is every coordinate a route stores actually NEAR the route?
npm run audit:waypoints    # is each waypoint actually on the route's own gpx track?
npm run audit:waypoint-order # is the waypoint LIST sensible — order and duplicate pins?
npm run audit:waypoint-track # THIRD waypoint audit — same question as audit:waypoints, different answer
npm run audit:map-pins     # what the route MAP draws: two trailheads, and pins it silently drops
npm run audit:map-discipline # does every PEAK climb's map read trailhead-to-summit, not like a bare crag? (incl. routes with NO pins)
npm run audit:waypoint-distances # a trail cannot be SHORTER than the straight line — needs no gpx
npm run audit:summit-pins  # is the SUMMIT pin on the summit? (pin vs the peak's own coordinate)
npm run audit:peak-coords  # is the PEAK itself where we say it is? (its coordinate vs the ground)
npm run audit:summit-splits # ...and do a peak's OWN routes agree where it is? (SIXTH pin audit — the ground decides)
npm run audit:traverses # does a traverse tell ONE story: itinerary hours = trip time, a summit pin, high point = highest pin, every day's end on the map? (report-only; `--list <id>` prints a route's pins in order)
npm run audit:pin-elev-vs-own-prose # ...and does a trailhead pin agree with the height its OWN prose states? (--ground adjudicates)
npm run audit:waypoint-elevations # is EVERY waypoint at the height it claims? (no track needed)
npm run audit:waypoint-elevations -- --ground # ...with the TERRAIN setting the tolerance, not a constant
npm run audit:ground-index # is the SHIPPED ground measurement still describing this catalog?
npm run audit:waypoint-geometry # FOURTH waypoint audit — pins vs EACH OTHER, so it reaches routes with no gpx
npm run audit:waypoint-geometry -- --ground # ...and asks the TERRAIN which of two clashing pins is the wrong one
npm run audit:stranded-track-vertices # a pin repair left the DRAWN LINE behind, so the sketch caveat vanished
npm run audit:cross-route-pins # FIFTH waypoint audit — do TWO ROUTES disagree about one named point? (place, and height)
npm run audit:travel-bearings # does the prose send a party the way its OWN pins say the summit is?
npm run audit:synthetic-waypoints # are the pins REAL, or computed? (3 tests; --selftest needs no DB)
npm run audit:water-pins    # is every water source a route NAMES (creek, lake, spring) a Water pin on its map, on the track?

# ── Roads, trailheads and access — notes: docs/guards/roads-and-access.md ──
npm run audit:access-prose # road/permit sentences filed in a column that renders elsewhere
npm run audit:road-coverage # a route that describes a WALK but nothing about the ROAD to it
npm run audit:trailhead-agreement # a route stores its trailhead TWICE — do the two copies agree?
npm run audit:expiring-closures # does a route state a closure that has already expired? (--json for consumers)
npm run audit:closure-distance # does the DISTANCE include the closed-road walk the route's own text describes? (--selftest needs no DB)
npm run audit:trailhead-road # routes sharing ONE trailhead/road — open? same road? same gate?

# ── Route prose and catalog structure — notes: docs/guards/route-prose.md ──
npm run audit:area-parents # is every area filed under the place it belongs to?
npm run audit:note-voice   # a waypoint note RENDERS — is it written for a climber or for the pipeline?
npm run audit:prose-citations   # does rendered prose still name a third party as its SOURCE?
npm run audit:misplaced-prose # ...is ANY rendered string the pipeline talking, NAMING A SOURCE (every state + area blurbs), or a FIRST ASCENT that argues?
npm run audit:shouted-prose # does any rendered string SHOUT in ALL CAPS? (enrich:apply refuses it too)
npm run audit:copied-prose -- batch.json # does a research batch repeat its OWN SOURCES word for word? (enrich:apply refuses it too; --selftest needs no network)
npm run audit:copied-prose -- --live # ...and does the LIVE text of every route our research cited a page for repeat that page? (--cache DIR keeps fetched pages)
npm run audit:approach-scope # does a route's approach text run past the base of the climb?
npm run audit:mountaineering-rule # mountaineering is ONLY a walk-up and a scramble is never roped: no mountaineering or scrambling row carries a 5.x grade (alpine instead), and every disciplines list names its own primary; trigger 0280/0366 + catOf/rDiscs enforce it
npm run audit:aspect-name    # does a route's NAME point the same way as its `aspect`?
npm run audit:optimal-season # does the HEADER season, the OPTIMAL WINDOW and its month CALENDAR say one thing? (and no window reads like research notes; --selftest needs no DB)
npm run audit:prose-length   # does a route's DESCRIPTION state a length or pitch count its own STATS contradict? (--selftest needs no DB)
npm run audit:partner-grade  # does PARTNER REQUIREMENTS ask for a lead grade the route's own GRADE contradicts? (--selftest needs no DB)
npm run audit:multi-approach # a climb reached MORE THAN ONE WAY that the page cannot switch between yet
npm run enrich:next-batch  # next unpitched routes still needing a route breakdown (sections)
npm run check:enrichment-traceable # does a climbing_route batch invent anything?
npm run audit:terrain      # does a route's safety advice match the terrain it crosses?
npm run audit:hazard-redundancy # how much repetition the KNOWN HAZARDS merge removes (NOT a backlog)
npm run enrich:apply       # write approach_variants / breakdown sections / bivy (--dry first)
npm run scrape -- <url>    # read one page as markdown: plain fetch, then Firecrawl (needs FIRECRAWL_API_KEY in .env)
npm run check:research-locks # can a research batch overwrite a field the evidence ledger has locked? (in build)
npm run audit:coverage     # how much of each STATE × DISCIPLINE is filled / sourced / LOCKED (approach, descent, protection, pitches, coordinates…), and which destinations to research next, most-used first (writes audits/coverage/<date>.json; --compare an older one; --selftest needs no DB)

# ── Contributions and the logbook — notes: docs/guards/contributions-and-logbook.md ──
npm run check:contrib-fields # every field the contribute form offers is actually applied (in build)
npm run check:facts-pencil-open # a facts card/section pencil opens at an open field; a locked grade never locks empty facts (in build)
npm run check:contrib-summary # ...and its CURRENT-VALUE line never prints [object Object] (in build)
npm run check:correction-readers # no enrichment column out-votes an agreed correction (in build)
npm run check:suggestion-discs # suggestions cover EVERY discipline you climb (in build)
npm run check:log  # BOTH climb_logs hydrations keep every column worth showing (in build)
npm run check:log-import # IMPORT CLIMBS reads a Mountain Project / theCrag / 8a CSV as meant: quoted cells, the date order, tick words our log form uses, and two climbs of one name are a CHOICE, never a guess (in build)
npm run check:area-warnings # a climber's AREA WARNING (0662) is live at once, never names who raised it, ends within 180 days, 5 a day; a failed read says it could not check; the area page and a climb's Overview both draw it (in build)
npm run check:grade-votes # CLIMBERS' GRADE (0661): one vote a climber, in the LADDER's order, the middle vote only from 5, a vote off the ladder never counted; the log form, App, the own-logs read and the newest route_stats keep grade_vote (in build)
npm run check:challenge-rows # tick-list rows say something true, the tick matches the row, and no row's text overlaps at 390 or 320px
npm run check:route-tags # real list prose still reaches a list key, and each key renders (in build)
npm run check:list-summit-audit # a peak list ticks only from a route that reaches the SUMMIT; every list peak was audited (in build)
npm run check:contrib-shapes # what the contribute form SUBMITS is the shape its readers READ (in build)
npm run check:consensus-clustering # three climbers who agree must be COUNTED as agreeing (in build)
npm run check:edit-removes # an edit that takes something OFF the page (waypoints, pins, rows, a field) is re-checked at APPROVAL against the page now; only the owner approves one (in build)
npm run check:add-route-fields # add-a-climb asks what the discipline needs, and nothing unstorable (in build)
npm run check:edit-scope # the route EDIT SHEET offers, per discipline, only fields that discipline's page draws — one rule, lib/fieldScope.js (in build)
npm run check:route-prose-format # a route field the edit sheet FORMATS (description, approach, descent, location) is READ as formatting: RichEditor in, renderProse out (in build)
npm run check:contrib-field-columns # every editable field has a DB row naming the routes column its confidence is computed from (in build)
npm run check:editable-coverage # every routes column a climber can SEE has an editor, or a written reason it has none (in build)
npm run audit:fifty-classics # which Fifty Classics does the catalog hold, and are they tagged?
npm run audit:list-coverage # how full is each named tick-list against the total it advertises?
npm run audit:list-pages # ...and does every climb on those lists have a FULL route page? (description, approach, descent, season, hazards, gain, distance)
npm run audit:list-summit-routes -- --check # DB slot: any route on a list peak with no summit verdict yet?

# ── Grades — notes: docs/guards/grades.md ──
npm run check:grade-parser  # grade_num is parsed in one place, and so is the DISPLAYED grade (in build)
npm run audit:grade-num-drift # ...and does the STORED grade_num still agree with that parser?

# ── Database, migrations and git history — notes: docs/guards/database-and-history.md ──
npm run check:search-norm # "mt baker" finds Mount Baker — the JS and SQL spelling rules are ONE table (in build)
npm run check:approve-route-columns # nothing may fork approve_new_route again (in build)
npm run check:counts# does every areas.route_count still match the truth?
npm run check:catalog-duplicates # can a duplicate route land again (triggers live on INSERT+UPDATE), and has one?
npm run check:area-duplicates # is any PLACE filed twice? (same-name areas < 3 km, vs a READ list; daily)
npm run check:area-sort-labels # no area is named with the source's sort label ("a1. The Uberfall"); daily
npm run check:generic-area-names # no area is named only by discipline ("Bouldering", "CO Ice & Mixed") or by the source's placeholder ("New Sub-Area 1"); daily
npm run check:function-columns # does every column a stored FUNCTION writes still exist?
npm run check:function-drift # is the LIVE function the one the migrations describe?
npm run check:column-drift # ...and is the LIVE TABLE? (a column git has never seen)
npm run check:migration-claims # do two OPEN PRs claim the same migration number?
npm run check:sql -- fix.sql # would this hand-written SQL actually match anything? (run before handing it over)
npm run check:merge-survival # did a merge silently DELETE what a parent added?
npm run audit:silent-reverts # ...and did a SQUASH, which leaves no merge commit?
npm run check:schema # lib/db.js never reads a table or column the database lacks (in build)
npm run check:list-row-columns # the Climbs list's THIN ROW carries every column its readers read, and nothing they don't (in build)
npm run check:migrations # two migrations must never share a number (in build)
npm run check:migration-replay # does supabase/migrations rebuild an EMPTY database, as a Supabase preview does? (--compare-live: into the LIVE schema)
npm run check:profile-privacy # PGlite replay, then profiles read as anon/authenticated: hidden name/photos and private columns refused, every app select list still allowed; and signed out, climb_logs.partners is refused while every other climb_logs column is granted, and every invoker function a guest can call that reads climb_logs still runs (CI on a PR touching a migration or lib/db.js; 0434/0501/0540)
npm run check:trip-reports # PGlite replay, then RELIABILITY (0519) driven as each climber: one report counts, hidden until the climber files or 7 days pass, "I was there" takes it out, called off marks nobody, leaving stays reportable (hand-run)
npm run check:vouch-rules # PGlite replay, then VOUCHES (0640) driven as each climber: a vouch rests on a shared climb (your log naming them, or a crew trip you were both on), says at least one thing, can be hidden by its receiver, is silenced by a block or a ban, is read signed-in only, and the counts count only what shows (hand-run)
npm run check:crew-trip-day # PGlite replay, then crews driven through ticks, orders, picks and locks: the STORED day (what trip reports read) is the day the card says is Locked in, after every write (hand-run, 0560)
npm run check:rls   # policies bind the right column; definer fns pin pg_temp; every table has RLS; every write policy asks WHO is calling; every view is read-only to the app's keys (in build)
npm run check:hook-signature # does the screen-content hook signature (0429) agree between pgcrypto in the trigger and the edge function, and refuse stale/forged calls? (in build)
npm run check:push-rules # PGlite replay, then PHONE NOTIFICATIONS (0562) driven as each climber: every event pushes whom it should, a block either way, a muted switch and the allow-list each silence it, a crew chat buzzes once until opened, no climber can read the queue or push anyone (CI on a PR touching a migration)
npm run check:push-crypto # the push sender encrypts to RFC 8291's own example byte for byte, round-trips, signs a valid VAPID JWT, and refuses any address that is not a push service (in build)
```

There is no unit test suite; `check:types` type-checks `src/` (strict TypeScript), `lint` runs
ESLint (`eslint.config.js`), and the other `check:` scripts stand in for the rest. They target the failure mode this codebase
actually ships: not a build error, but a screen that renders wrong or not at all.

**Per-guard notes live in `docs/guards/`**, one file per area, indexed by
[docs/guards/README.md](docs/guards/README.md) — deliberately NOT loaded every session. Before
changing, removing, or reasoning about any `check:` / `audit:` script, or before building a new
one, run `grep -rn "check:NAME" docs/guards/` and read its entry: each records why the guard exists,
what it structurally cannot see, the measured non-findings not to re-derive, and the traps met
building it. The rules they encode still apply. **New guard entries go in the matching
`docs/guards/<area>.md`, not here** — only the one-line command index belongs in this file.

Pushing to `main` (or `master`) triggers `.github/workflows/deploy.yml`, which builds and publishes `dist/` to GitHub Pages at https://barbs2989.github.io/Climbing-App/. `vite.config.js` sets `base: "/Climbing-App/"` to match the repo name — this must stay in sync with the repo name or asset links break on Pages.
Anything under `public/` has two traps — Vite does not rewrite paths *inside* `public/` files, and
the maskable icon is a separate, full-bleed file — so read
[docs/codebase/deploy-and-icons.md](docs/codebase/deploy-and-icons.md) before touching it.

## Architecture

This is **ClimbMatch**, a mobile-first social app for finding climbing partners, planning objectives, and sharing route conditions. Nearly all of it lives in three dense JSX files — `ClimbMatch.jsx` (the `App` component), `ClimbMatchCore.jsx` (constants, helpers, presentational components) and `RouteDetail.jsx` (the route page) — plus `EnrichmentPanels.jsx` and the DB-backed modules in `lib/`.

- `index.html` → loads `main.jsx` → renders `<App/>` from `ClimbMatch.jsx`.
- **`ClimbMatch.jsx` + `ClimbMatchCore.jsx` are essentially the whole app.** `ClimbMatchCore.jsx` holds bands 1-2 (constants, seed data, pure helpers, presentational components — everything that used to sit above `App`); `ClimbMatch.jsx` holds the `App` component and imports the rest from core. Module globals that `App` reassigns (`UNITS`, `DLOCALE`, `RESPONSE_RATES`, toast/celebration timers) are written through `__set_*` shims exported by core, because ESM import bindings are read-only. Both files keep the deliberately dense, single-line-per-declaration style (many `const`s and components packed onto one physical line). Expect very long lines; use `grep -n` with the symbol name rather than scrolling.

### A real Supabase backend exists, but most of the app still runs on in-memory seed data

A `USE_DB` flag (`lib/supabase.js`, on when `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`/`VITE_USE_DB=true` are all set) gates a real DB path: `lib/db.js` (the one import path; its code is split by domain into `lib/db-*.js` since 2026-11-25 — `grep -n "function NAME" lib/db-*.js`) (`useAreaRoutes`, `submitContribution`, `dbRouteToCamel`) and `lib/DbAreaBrowser.jsx` back the Climbs tab's area browser + route list from Supabase's `areas`/`routes` tables, which hold Washington's full alpine + rock catalog (thousands of routes — see `docs/BACKEND.md` for the schema and pipeline). `lib/auth.js`/`lib/AuthModal.jsx` provide real login. See `docs/BACKEND.md` for the schema and the pipeline — but note that its "still simulated" lists were **over a month stale** when corrected on 2026-09-02, so re-derive what is DB-backed from `lib/db.js` rather than reading it off that page.

Everything else — crews, messages, connections, vouches, logs, trip reports, and any state outside a DB-backed route's own fields — is still **seeded from module-level `const` arrays/objects at the top of the file and lives only in React state for the session** (refreshing resets everything). Key seed data structures:

- `ROUTES` — the in-memory climbs fallback/demo set (each has an `id`, `mountainId`, grade, `activity`/trip reports, gear, hazards, GPX points, etc.). DB-backed routes bypass this via `dbRouteToCamel()`.
- `MOUNTAINS` — a **hierarchical area tree** (world → country → state → range → canyon → peak/crag/wall) linked by `parentId`, for the in-memory fallback. Routes reference areas via `mountainId`. `inArea(mid, sid)` walks parents to test membership; `areaPathNames(mid)` builds the breadcrumb. The DB-backed path uses the equivalent `areas`/`routes` tables and `ltree` instead.
- `CLIMBERS` / `FILLER_CLIMBERS` — other users; `ME` is the current user. Not migrated to the DB yet (see the note below on real profiles).
- `DEMO_FILLERS` — a boolean toggle that gates a lot of seed content (clubs, crews, my-climbs, etc.). Turning it off empties those sections.

`ME`, and the globals `UNITS` and `DLOCALE`, are **mutated directly** (not via `setState`) inside `App` — e.g. `ME.objectiveIds = wishlist` at the top of the component (~line 2212). Be aware that some state lives on these mutable module globals rather than purely in hooks.

> **Do not write to `ME` directly.** Profile/user state is owned by React hooks (`wishlist`, `myAvail`, `profile`, and the `editDraft`/`saveEdit` flow) — always update it through those setters (`setWishlist`, `setProfile`, etc.). The existing `ME.* = ...` assignments at ~line 2212 are a legacy sync hack that copies state back onto the global each render so the rest of the code can read `ME`; they are not a pattern to extend. Mutating `ME` directly is invisible to React, won't trigger a re-render, and creates a second source of truth that silently drifts from the hooks.

### The single `App` component

`export default function App()` (~line 214 of `ClimbMatch.jsx`) holds **~250 `useState` hooks** and every screen — where each kind of state lives, and why there is no global store, is in [ARCHITECTURE.md](ARCHITECTURE.md). Navigation is driven by a single `tab` state string. Main tabs:

- `today` — home dashboard (greeting, *Your next climb* (`NextClimbCard`: your soonest crew, or Get out climbing), a setup checklist, *Notifications* (one dropdown, the bell's list: what waits on you, then the rest; called *Alerts* until 2026-11-11), *Jump back in* tiles, recent condition reports, recent friend activity). **Not suggestions** — the only suggestion surface is `DbSuggestedClimbs` (*More climbs in this area*), which takes an `area` and renders inside the Climbs area browser.
- `routes` — explore climbs by area, and (when `selRoute` is set) the route detail screen. Route detail has its own sub-`tab` state: `overview`, `planner`, `forecast`, `conditions`, `safety`, `partners`, `photos`.
  - **`forecast` is labelled "Conditions"** and is on EVERY route, aid included: the crag conditions score on sport/trad/top-rope/bouldering, and FLAGS plus a start time (no stars) on alpine/mountaineering/scrambling/ice/mixed, then the forecast, aspect & sun, season and (on a crag) rock.
  - **`conditions` is labelled "Reports"**: what climbers reported (the consensus, hazards voted on, road reports, Been here lately?) and the trip / send report list. It was merged into Conditions on 2026-12-02 and is its own tab again since 2026-12-16 (owner: the reports sat too far down Conditions).
  - **`partners` is labelled "Find"** (owner, 2026-11-23): signed in, Crews › Find's own search set to this climb (`PlaceFind`, 2026-12-02): open crews, climbers, Start a crew here, See more in Crews. A guest sees Current crews and the climbers listed. The Crews tab's Find view (`discover`) carries the same word, so a walk reaches the Crews one through `scripts/lib/menu-screens.mjs` and the route one inside the route's own tab bar (`[data-cm-route-tabs]`).
  - **Seven, and Ranks is NOT one of them** — that is a top-level NAV tab. This bullet used to say so, omitting Partners,
    which is the same wrong list `check:screen-lists` records as costing `check:token-boxes` a whole walk. The guard was
    fixed then and this sentence was not, so a reader starting here would reintroduce it; section 4 of that guard now
    reads this bullet and fails on a foreign or missing id. Keep the list on ONE line — the check reads that line, and
    prose naming the absent id would fail on its own explanation.
- `discover` — **the Crews tab's FIND view** since 2026-12-02 (owner: the crew, a plan, is the unit; a partner is how you fill one). Partners left the bar: NAV marks `discover` `bar:false, view:"crew"` (label "Find"), the bar's Crews button stays lit on it (`_navOn`), and a `CrewsViewSwitch` (*Mine · Find*) heads both screens. Tapping Crews opens Mine once you have a crew and Find while you have none, and a failed crews read opens Mine, never Find (`_crewsTarget`). Inside is ONE search (2026-12-02, PR 2): the place picked under *Search by* lists **open crews** first (`lib/CrewFinder.jsx` in its embedded mode, `embed`), then **climbers** (`lib/PartnerSearch.jsx`, which hosts it), then *Start a crew here*. `partnersMode` survives only as a hand-off: `"crews"` scrolls the open crews into view once and is reset to `"partners"`. The guide directory (*Hire a guide*, guide applications and the guide dashboard) was removed on 2026-11-14 (owner: "I don't want that anymore").
- `crew` — the Crews tab's MINE view: your crews and direct/crew messaging (`crewView`); a line under the switch says how many requests wait on you and opens Requests. Friends and Requests are `crewView`s opened from the Menu's tiles; the tab's own view is crews only.
- `groups` — the Groups screen: Your groups · Events · Discover (`groupsTab`; three since the 2026-12-02 redesign, Your posts and Saved posts open from Your groups). **Not on the bottom bar**: NAV marks it `bar:false`, and it opens from the Menu's Groups tile. A group opens as the `openGroupId` overlay over it.
- `logbook` — your objectives, completed climbs, trip reports.
- `me` — profile, verification, trust score. The bottom bar's **right-most tab** (back since 2026-10-24; it left the bar in #2074), and the **Menu** (the three-line button at the top right, `menuOpen`) still leads here too, from its "You" card. The Menu also holds what used to be the footer strip (How ClimbMatch works, Feedback, Rate app, Settings, Privacy, About us), shortcut tiles and sign in/out. Browser walks reach Profile and Menu rows through `scripts/lib/menu-screens.mjs`.

`openRoute(x)` is the standard way to navigate into a route (sets `routeFrom`, `selRoute`, and `tab="routes"`).

### File layout across the two app files

Read it in three bands:

1. **`ClimbMatchCore.jsx`, top: constants + pure helpers.** The `C` object is the shared dark-theme color palette used everywhere via inline styles (there are no CSS files or Tailwind). Domain helpers live here: `catOf`/`tripOf` (discipline categorization), `compat` (partner compatibility scoring), `scarfHrs`/`techHrs` (time estimates), `sunReadout`/`aspectDirs` (sun/shade by wall aspect and time of day), `buildConsensus` (aggregates trip reports into conditions consensus weighted by `trustScore`), `gpxDownload`, `passesFilters`, `distMiles`, `fuzzyMatch`.
2. **`ClimbMatchCore.jsx`, bottom: presentational components** — `OverviewMap` and the other larger panels. The small ones (`RiskBadge`, `DiscBadge`, `DiscBadges`, `TrustBadge`, `Lbl`, `CountUp`, `Pill`, `ActionIcon`, `ElevChart`, `DiscIcon`, `Av`, `SwipeRow`, `ChatComposer`, the two loading skeletons, the chat bubble and typing indicator, `Hr`, `Stars`, `Bar`, `CardHead`, the photo alt-text field and describe box, `ShareExportRow`, `ReactionPicker`, `PullToRefresh`, `TopContribBadge`, `PlaceMatches`, `MiniCalendar`, `SunCorrect`, `StartLocationForm`, `AreaRegionSelect`, `TopContributors`, `PhotoStrip`, `ReportStats`, `ItineraryEditor`, `RealClimberRow`, `CommentMenu`, `DbAreaLevel`, `DbCountryAreaHits`, `BadgeGrid`, `VouchCard`, `SpeedCompat`, `TrackedLists`, `SpeedProfile`, `TickList`, `CrewInviteModal`, `SearchSplit`, `WaypointMapPicker`, `SharedListView`, `ConnectModal`, `AspectSunPanel`, `Questionnaire`, `RichEditor`, `AreaTree`, `LogRoutePicker`, `ReportModal`, `FriendsFeed`, `Contributions`, `DbAreaPicker`, `AscentPyramid`, `DbClimbPicker`, `LoginScreen`, `FloatPlan`, `Comments`, `Challenges`, `Resume`, `FullProfile`, `PolicyUpdateNotice`) and the route map (`GPXMap`) have moved to band 4; `VerifyBadge`, `ProvenancePanel` and `RouteGearCheck`, once listed here, no longer live in core (`RouteGearCheck` is in `src/components/RouteGearCheck.tsx`).
3. **`ClimbMatch.jsx`: `App`** — all stateful screen logic (state, data reads, handlers) and the render switch, gated by `tab===...` and `selRoute`. Since PR61–63 each screen and overlay body is its own component in `src/components/` (`TodayTab`, `CrewListView`, `SettingsPrivacySheet`…), handed App's values as props of the same name.
4. **`src/components/<Name>.tsx`: single-job components being extracted from the three files above** (since 2026-10; first: `RiskBadge`). Strict TypeScript, one `export default function` each, props declared as an `interface`. The guards still see each one as its parent file's code — every move is registered in `MOVED` in `scripts/lib/guard-sources.mjs`, or the text-reading guards go blind to it. Conventions and the per-PR procedure: [docs/refactor-progress.md](docs/refactor-progress.md). A JS function's destructured params are inferred as REQUIRED props; type the seam with a JSDoc `@param` on the JS side (as `Pill` has), not with casts in the component.

### Domain concepts to know

- **Trust & safety** is a first-class theme: vouches, `VERIF` verification states, `RISK_LEVELS`, `SAFETY_ESSENTIALS`/`WATCH` (per-discipline safety advice), and float plans on crews.
- **Crews** are trip parties around a `routeId` with members, proposed `dates`/`dayAcks`, and a "Ready" state computed by `datesAgreed`/`agreedDate` (everyone confirmed + a day everyone acked).
- **Conditions consensus** is derived, not stored: `buildConsensus(route.activity)` weights reports by reporter trust and recency (`RECENT_DAYS`, `isRecent`) and extracts top condition tags, hazards (`HAZARD_TAGS`), and best months.

### Key algorithms (the computational core)

Four functions do the real work; everything else is UI around them. The code is the source of truth for the exact constants/formulas — these are just pointers.

- `compat(a, b)` (~L1414) — partner compatibility score (20–99) from shared disciplines, grade closeness (every profile ladder: sport, trad, alpine, ice, mixed, aid, boulder), where you climb (shared objectives OR listed areas, one term), verification of BOTH sides, pace (`hikingSpeedFtHr`), and availability overlap. Every term is BOUNDED and the total is RESCALED onto that range; it does not clamp. It is SYMMETRIC (`compat(a,b) === compat(b,a)`), and a term either side left blank scores half (2026-11-23 audit).
  Its design history — why the terms are bounded and rescaled rather than clamped, and how the
  design was measured — is in [docs/codebase/algorithms.md](docs/codebase/algorithms.md).
- `buildConsensus(activity)` (~L344) — distills a route's trip reports into a conditions summary, weighting each report by the author's `trustScore` and recency; separates all-time vs recent tags and surfaces hazards.
- `datesAgreed(c)` / `agreedDate(c)` (~L382/384) — a crew reaches "Ready" only when every confirmed member (including ME = id `0`) has acked the same proposed day (`dayAcks`).
- `scarfHrs(...)` + `techHrs(...)` (~L336/337) — planner time estimates: Naismith-style approach time (fitness tier + pack weight) plus pitch-by-pitch climbing time (exponential slowdown by grade).

## Working in this codebase

- **Before finalizing ANY feature or fix, run `npm run lint` and `npm run type-check`** (owner's standing
  rule, 2026-10-15). Any finding about unused variables, implicit or explicit `any`, or a hook's dependency
  array is fixed in the code before the work is presented or merged — never silenced with a new
  `eslint-disable`, a cast to `any`, or `--suppress-all`. An omission from a dependency array that is
  genuinely intended gets a `// eslint-disable-line react-hooks/exhaustive-deps -- <why>` naming the reason
  (lint fails a directive with no rule or no ` -- `). The legacy backlog is cleared (2026-10-28): there is no
  `eslint-suppressions.json`, and lint fails if one reappears.
- When adding a feature, follow the existing pattern: add seed data to the relevant top-level `const`, add `useState` in `App`, and add a `tab===...`/sub-view branch in the render tree. Match the dense, inline-style formatting of surrounding code.
- Styling is always inline `style={{...}}` referencing the `C` palette — do not introduce CSS files or a styling library.
- For anything outside the DB-backed routes/areas/contributions/auth path (crews, messages, connections, vouches, logs, trip reports, etc.), "saving" means updating React state — don't reach for storage APIs unless explicitly asked to add persistence. For DB-backed data, use the existing `lib/db.js`/`lib/supabase.js` patterns (e.g. `submitContribution`) rather than writing new ad-hoc persistence.

### Data work: the rules that apply every time

Each rule below is a summary; the linked file has the incidents behind it and the full procedure.

- **A worktree has no credentials.** Before any DB-touching script, audit or guard, symlink
  `.env`, `.env.local` and `supabase/.temp` from the main checkout, or they fail in ways that read
  like broken guards. → [supabase-scripts.md](docs/codebase/supabase-scripts.md)
- **Use `scripts/lib/supabase-env.mjs`, never hand-rolled env loading.** `requireServiceKey()` for
  anything that writes, `patchRow()` (throws unless exactly one row changed), `selectAll()` with
  `{ pageSize: 1000 }` for whole-table scans. RLS turns a wrong-key write into **200 with an empty
  array**, so after any batch write, re-read and reconcile: a 200 is not evidence the data changed.
- **A row count that decides something must be read with the service key.** An RLS-protected table
  answers `count=exact` with **0 and a 200** under the public key, whatever it holds.
- **The Supabase GitHub integration REPLAYS `supabase/migrations/` (on since 2026-09-26).** Every
  migration PR gets an empty preview database, and a merge to `main` applies whatever production
  has not RECORDED. So when you apply a migration by hand, record its version in
  `supabase_migrations.schema_migrations` in the same step, or the merge applies it twice; and run
  `npm run check:migration-replay` before pushing one. → [README-numbering.md](supabase/migrations/README-numbering.md)
- **After any change to the database structure, run `npm run gen:schema` and commit `SUPABASE_SCHEMA.sql`.** It is generated from the live catalog; `npm run gen:schema -- --check` says when it has drifted. → [supabase-scripts.md](docs/codebase/supabase-scripts.md)
- **Run `npm run check:sql -- fix.sql` before handing over any SQL.** The SQL Editor reports
  success for an UPDATE or DELETE that matched zero rows; a wrong id has already destroyed the only
  copy of a route. → [hand-written-sql.md](docs/codebase/hand-written-sql.md)
- **~91% of route ids are derived from the route NAME, not the peak.** Resolve ids through
  `areas` and assert the row's `area_id` before writing; never trust a name-shaped id. `dist_km`
  holds two conventions at once — never normalise it in bulk — and re-importing a legacy state
  duplicates it rather than updating it. → [route-identity.md](docs/codebase/route-identity.md)
- **Before ADDING any area, peak or route, look it up in the catalog directory (0214).** An
  import filed MP's `North Cascades › Mt. Baker` beside our `Bellingham and Mt Baker Hwy › Mount
  Baker` because it only checked the one parent — ~225 copies across 27 states. Ask the whole
  state, under every spelling: `select * from catalog_find_area('<name>', '<State>', lat, lng)` and
  `select * from catalog_find_route('<name>', '<target area_id>')`; a hit is a candidate to READ,
  not proof. Browse a state as the Climbs tab lays it out:
  `select outline from catalog_directory where state = 'Washington' order by sort_key`.
  Since 0216 the database ENFORCES this: an INSERT of a same-named area within 1.5 km (or a
  same-named peak, when the new area has no coordinate) or a same-named route nearby raises an
  error naming the existing row. Add to that row instead; only after READING it and finding a
  different place, bypass for one transaction with `set local catalog.allow_duplicate = 'on'`.
- **Before writing a researched string into an existing column, look at where it renders.** A
  column that reaches a header, pill, chip or table cell takes a *value* (`season` is a window,
  `grade` is a grade); its explanation belongs in the prose column beside it. And every word must be
  OUR OWN — facts may come from a source, sentences may not; enrich:apply refuses a string that
  shares 8+ words with a page in the batch's `review.sources`. `rappels` is prose
  and must never be parsed for a count. → [enrichment-prose.md](docs/codebase/enrichment-prose.md)
- **A trip plan (`routes.itinerary`) is DAY BY DAY or null, never prose** (owner, 2026-11-11, for
  every route and state): `{ days: [{ title, objective, note, gainFt, lossFt, hours, miles, packLb,
  schedule }], cal, totalNote }`. A new or converted plan clears `itineraryShapeErrors(it, { complete:
  true })` in `lib/itineraryShape.js` (every day titled, with hours, miles or gain); every loader and
  apply script calls it (`check:itinerary-shape`), the live table is `audit:itinerary-shape`, and
  migration 0409 makes the database refuse a non-object plan. No trip data for a route? Leave it null.
