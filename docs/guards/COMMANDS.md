# Command index

Every npm command in this repo, one line each: what it asks, and whether it runs in the build. This is
the full index `CLAUDE.md` used to carry; it moved here on 2026-12-24 because it was over half of a file
every session loads. **Look here before building a new guard**, and add a new command under the matching
heading: `check:guard-wiring` reads the block below and fails if a guard on disk is missing from it.
Each heading names the notes file for the guards under it.

```bash
# ── Build and run ──
npm install        # install deps (React 18 + Vite)
npm run dev        # local dev server with HMR
npm run build      # production build to dist/ — runs every guard in build:guards first (concurrently), then vite
npm run preview    # serve the built dist/ locally
npm run errors:read # what crashed on climbers' phones (app_errors), grouped, each stack frame mapped back to file:line via the build's source maps (service key, DB gate)
npm run ops:status # is anything on main red, and since WHEN? every workflow's state, how often each cron REALLY ran, open Dependabot + stale PRs (gh only; the Ops status workflow keeps ONE ops-status issue in step)
npm run system:map # the Review desk's System map as an outline, read off the code: every part and what it needs (-- --json for all of it)
npm run system:watch # one pass of the agent team's manager: test every part, decide what is a problem, move each one a step (service key; -- --dry writes nothing, -- status prints where things stand)
npm run clean:worktrees # list worktrees + local branches whose PR merged (idle 24h, nothing untracked or precious); -- --apply removes them

# ── Guard infrastructure — notes: docs/guards/infrastructure.md ──
npm run check:drift# does the live site actually serve the current tip of main?
npm run check:ci-cancel # can a guard running on main be cancelled by the next merge? (in build)
npm run check:quiet-box-wiring # every BROWSER probe refuses an oversubscribed box BEFORE launching one (in build)
npm run check:guard-wiring # every guard RUNS, is named here, and this file agrees about its CREDENTIAL (in build)
node scripts/system-tester.mjs open --guest # the agent team's Tester's browser, for anyone: the LIVE app on a phone's screen, one command at a time (look, shot, tap <n>, back, measure, close); saves climbers could see are held
npm run check:system-map # is EVERYTHING in the app on a part of the System map (tables, functions, schedules, workflows, hosts, tabs), does every part have a complete How-it-works page (docs/system/), and do the agent team's rules hold on made-up inputs? (in build)
npm run check:action-versions # no workflow pins an action below the version we moved to (in build)
npm run check:portable-scripts # no script uses a spelling that breaks on WINDOWS: a URL's .pathname as a path, npx/npm spawned by name, import() of a bare path (in build)
npm run check:types # every TypeScript file under src/ type-checks, strict — Vite strips types and checks nothing (in build)
npm run type-check # the same as check:types, under the name the owner asked for
npm run lint # ESLint, every rule an error: unused variables, `any`, rules-of-hooks + hook dependency arrays; ZERO findings, no baseline file, every disable names its rule and a reason (in build)
npm run check:same-code -- old.jsx lib/useCrewDays.js meRankDate,meAgreeDates # is each function that moved the same code, formatting and comments aside? (not in the build; run it on every move out of App)
npm run measure:app-seams -- --where showToast # where one of App's names is declared and read (line:column, render time or later); --seed pushBusy,pushAsk --shared showToast,save,uid measures how cleanly that state could leave App for a hook (ARCHITECTURE.md)
npm run measure:guard-reach -- --out before.json # ...then --out after.json --compare before.json: did moving code make a guard go BLIND? (hand-run around every extraction)

# ── Static code guards — notes: docs/guards/static-code.md ──
npm run check:refs # identifiers referenced but never bound (runs in build + CI)
npm run check:jsx-comments # a comment in JSX children position renders to the USER (in build)
npm run check:no-emoji # the app draws NO emoji — an ActionIcon or the words alone (owner, 2026-10-25); the one exception is the REACTIONS table (owner, 2026-11-05) (in build)
npm run check:page-title-dot # every page and popup names itself top left with the orange knot: the phone top bar beside Back, the website heading, each popup title (owner, 2026-12-25) (in build)
npm run check:no-left-stripes # no box wears a thick coloured line down its LEFT side — a knot, a corner glow or a tinted panel instead (owner, 2026-11-25) (in build)
npm run check:no-purple-text # the app draws NO purple text: C has no purple token, and the few purple MAP marks are an allow-list (owner, 2026-11-25) (in build)
npm run check:design-scales # every inline style picks its text size, corner and spacing from ONE scale (lib/scale.js); recorded exceptions may fall, never rise (owner note, 2026-12-25) (in build)
npm run check:no-nul  # no source file git would treat as BINARY, so diffs stay readable (in build)
npm run check:double-submit # a button tapped twice writes ONCE: every non-idempotent insert exported from lib/db.js is wrapped by lib/inflight.js `once` (in build)
npm run check:save-helper # one way to save (lib/save.js): a failed write undoes the change and says so in one wording; the crew, friend and chat writes in ClimbMatch.jsx go through it; Edit profile says it is saving, then that it saved (in build)
npm run check:one-home # a rule stated in one place stays there: the distance between two points (lib/geo.js), the unit factors (lib/unitFactors.js), which ticks are a completed climb (lib/ticks.js), month names (lib/months.js), how a day is written (core dayText), who is signed in (lib/sessionUid.js), seasons, scale names (in build)
npm run check:db-import-cycles # no file of the data layer (lib/db.js, lib/db-*.js) imports another in a circle, and none imports "./db.js"; then its self-test
npm run check:no-secrets # no Supabase service key, service_role JWT, or literal anon key / project URL in source (in build)
npm run check:safe-href # no link can run script: every dynamic href goes through safeHref(), and both builds carry the CSP (in build)
npm run check:script-roots # no script reads the app files of somebody ELSE's worktree (in build)
npm run check:dup-attrs # a declaration written TWICE: the later wins, the earlier is dead (in build)
npm run check:field-outline # every text field (input, textarea, select) is outlined in C.field, never C.border — its outline is what shows where it is, so it needs 3:1 (in build)
npm run check:no-module-scope-core-reads # a component core imports BACK must not read core at module scope — the bundle throws before React mounts (in build)
npm run check:bottom-panels # a fixed panel at the bottom must RESERVE the space it covers (in build)
npm run check:back-button # the phone's Back button steps back inside the app (lib/backButton.js), and NO sideways swipe changes the page — removed 2026-11-18 (in build)
npm run check:page-trail # closing a popup returns to the page it was opened from, never the tab underneath — lib/pageTrail.js (in build)
npm run check:map-kit    # what every map shares: a box read asks for the box it is cached under, full screen clears the notch, tooltip text is escaped, a failed Leaflet load is tried again, a 3D pin is never moved or faded (in build)
npm run check:fix-filter # the "you are here" dot on every map (lib/fixFilter.js): which readings count, the dot smooths jitter standing still but keeps up walking, a coarse first fix frames its ring instead of zooming in (in build)
npm run check:dead-props # props passed or declared but never read, or required by a .tsx component and left out by its .jsx caller (runs in build + CI)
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
npm run check:planted-bugs # a planted bug is taken out of the source however its suite ends, a hard kill included (in build)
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
npm run check:pinned-dismiss # a popup's ✕ / ← Back stays on screen, and tappable, scrolled to the end, and DOES something when pressed; and a popup OPENS at its top unless it edits one field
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
npm run check:no-sample-content # no sample climber, crew or message in the app, and App state starts empty (in build)
npm run check:seed-only-surfaces # a component reachable ONLY on the seed path renders for nobody (in build)
npm run check:real-profile-rows # no row prints a level/trust a real profile lacks (in build)

# ── Social, crews and groups — notes: docs/guards/social-and-crews.md ──
npm run check:mutual-friends # a mutual friend is real, named as they asked, and counted as the list that renders (in build)
npm run check:crew  # guards the crew "Ready" calculation (in build)
npm run check:target-ask # "Did you climb it?" asks only about a target day the ACCOUNT holds, that has passed, with nothing logged since (lib/targetAsk.js); App goes through it, behind its three reads (in build)
npm run check:notif-targets # every kind of notification App builds has somewhere to go, and the bell, Home and the rail open it through one function (in build)
npm run check:notifications-steady # the notification list does not come and go by itself: two devices' read/archived state merges, newest first, and every read behind the list is asked again while the app is open (in build)
npm run check:partner-areas # crag partners are found by AREA both ways up the tree, and a crag-route objective is a tick list, not a match signal (in build)
npm run check:crew-place # a crew has ONE place, a route or an area, and every surface that names it resolves it through crewPlace() (in build)
npm run check:rank-breakdown # the climbs behind a Ranks number ADD UP to it: leaderboard() and rank_breakdown() count the same way, and the sheet's sentences state the SQL's constants (in build)
npm run check:skill-guides # every profile skill opens a card, and each card is whole: what, when, 3-5 points, keeping it current, with a new partner, 2-3 links, a course kind (in build; `-- --live` also fetches every link)

# ── The route page — notes: docs/guards/route-page.md ──
npm run check:bare # renders a route with NO enrichment — the shape 99.5% of them have
npm run check:access-checked-line # the road/access CHECKED DATE reaches a screen (in build)
npm run check:gear-fit # RACK is what you CARRY for this discipline; bolts, anchors and how it protects are GEAR & SAFETY; text that says nothing is not printed (in build)
npm run audit:gear-fit # how many stored rack lines per discipline are wall facts, notes or filler (nightly snapshot: network only, no DB; report-only)
npm run check:no-rack-class-1-3 # RULE: a Class 1-3 route (headline grade, any discipline) or a hike has NO RACK card; its own rack items go to GEAR & ESSENTIALS; and NO ROPE (ROPEWORK, harness, rope fields) unless it crosses a glacier (in build)
npm run check:trailhead-directions # ONE way to drive there, coordinates with it, labels that match (in build)
npm run check:trailhead-direction-shape # ...and those directions END AT THE TRAILHEAD, not a hike narrative (in build; --live daily)
npm run check:stored-facts-shown # Location on mountain routes, the when-to-go note, the rope note and a region's own facts reach the page (in build)
npm run check:approach-section # ONE approach section showing ONLY the picked way in; every way in is in the picker; the main one carries the paragraph (in build)
npm run check:area-name-embed # an areas() embed missing `name` prints "undefined" at a climber (in build)
npm run check:area-surfaces # a climber can DISCUSS an area and NAVIGATE to a crag (in build)
npm run check:area-edit-fields # the seven editable AREA fields are ONE list — constraint, applier, editor and page agree (in build)
npm run check:area-page-honest # the area page prints only STORED facts, its chart headline is the sum of its bars, and it drives there ONCE (in build)
npm run check:area-pages # the website's ready-made area pages: a described area gets its own title, description, address and breadcrumbs; thin and filler-only places get none; the sitemap matches (in build)
npm run check:crag-guide # PRINT GUIDE on a crag or wall: stored facts only, walls A to Z and climbs left to right, in your units, escaped; a failed tick read or a cut guide is SAID; the window opens before the reads (in build)
npm run check:route-sheet # SAVE AS PDF on a climb: every section of the route page reaches the sheet, escaped, in your units; no reporter named, only PUBLIC reports printed; a failed read is SAID; the window opens before the reads (in build)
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
npm run audit:log-camp-choices # does the log form's "Where did you camp?" offer every route's camps, once each? (service key, DB gate)

# ── Planner estimates, gain and rappels — notes: docs/guards/planner-and-rappels.md ──
npm run check:logged-times # a climber’s logged time reaches the planner (in build)
npm run check:pitch-discount # the climbing-time discount is bounded, and the planner SAYS it applied (in build)
npm run check:rappel-single-rope # the headline rappel count is the single-rope one (in build)
npm run check:gain-floor-stated # a gain the route's own PINS contradict is stated (in build)
npm run check:impossible-leg # ...and no leg prints a distance its own two pins make impossible (in build)
npm run check:itinerary-shape # a trip plan is day by day or NOTHING, never prose (lib/itineraryShape.js), and every pipeline loader and trip-plan apply script still refuses prose (in build)
npm run audit:itinerary-shape # does every LIVE trip plan follow that rule? fails on prose; reports gap days (service key)
npm run audit:itinerary-gain-loss # do a trip plan's per-DAY gain and loss close (out-and-back climbs what it drops), keep a sane pace, and agree with the route? read-only, service key
npm run check:return-leg      # the walk is split at the summit, a route's stored legs win, a stored descent prints as stored, and each red warning names the DAY it lands on (in build)
npm run check:trip-figures-match # trip profile, the leg cards and Full trip time print the SAME time, distance, gain and drop on every profile kind (in build)
npm run check:trip-profile # every route walked to a summit draws TRIP PROFILE, empty or not, and its legs split the route's own figures (in build)
npm run check:leg-loss-regain # the leg cards print the downhill on the way up (Loss) and the uphill on the way back (Regain) from PUBLISHED figures only (0449), never measured; a loop's whole-outing gain is not printed as a leg; the two legs share one set of columns and the DESCENT strip repeats the leg (in build)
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
npm run check:unsent-logs # a climb logged with no signal is kept on the device and sent once; Remove track reaches the account; the form's date and number limits match the database; logbooks read past 1000 rows
npm run check:crowds-solitude # the log form's Crowds answers reach the Solitude rating: every answer has a score, 3 answers replace the stored rating, private reports count, conditions-only reports are not climbs (in build)
npm run check:report-leads # the log form's 2026-12-25 fixes hold (glacier chips, short ropes, a section opens at its top, a saved log opens on its date, Your party holds the people, every Completed row has an Edit) and lib/reportLeads.js raises a Review-desk lead only where the page is blank, never from a private report's words (in build)
npm run check:challenge-rows # tick-list rows say something true, the tick matches the row, and no row's text overlaps at 390 or 320; every row is tappable, and a peak, a climb on its page and a Fifty Classics row open when tappedpx
npm run check:route-tags # real list prose still reaches a list key, and each key renders (in build)
npm run check:list-summit-audit # a peak list ticks only from a route that reaches the SUMMIT; every list peak was audited (in build)
npm run check:contrib-shapes # what the contribute form SUBMITS is the shape its readers READ (in build)
npm run check:consensus-clustering # three climbers who agree must be COUNTED as agreeing (in build)
npm run check:edit-removes # an edit that takes something OFF the page (waypoints, pins, rows, a field) is re-checked at APPROVAL against the page now; only the owner approves one (in build)
npm run check:edit-rows # an edit to a waypoint, pitch, rappel, camp, way in or hazard list sends back everything it did not change (in build)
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
npm run check:catalog-duplicates # can a duplicate route land again (triggers live on INSERT+UPDATE), and has one, under one name or two?
npm run check:area-duplicates # is any PLACE filed twice? (same-name areas < 3 km, vs a READ list; daily)
npm run check:area-sort-labels # no area is named with the source's sort label ("a1. The Uberfall"); daily
npm run check:generic-area-names # no area is named only by discipline ("Bouldering", "CO Ice & Mixed") or by the source's placeholder ("New Sub-Area 1"); daily
npm run check:function-columns # does every column a stored FUNCTION writes still exist?
npm run check:function-drift # is the LIVE function the one the migrations describe?
npm run check:column-drift # ...and is the LIVE TABLE? (a column git has never seen)
npm run check:migration-claims # do two OPEN PRs claim the same migration number?
npm run check:sql -- fix.sql # would this hand-written SQL actually match anything? (run before handing it over)
npm run check:merge-or-delete # merging or deleting a climb or area never takes a climber's row with it, and no new script does it by hand (in build)
npm run check:data-job # the shared data-job helper previews by default, saves its undo file first, re-reads and compares; no pin dropped unsaid (in build)
npm run check:data-team # the data team's rules hold: who may touch what, the thresholds, the evidence and copy checks, fill-only publishing (in build)
npm run data-team -- status # where each data-team batch is (the commands are in docs/codebase/data-team.md)
npm run check:merge-survival # did a merge silently DELETE what a parent added?
npm run audit:silent-reverts # ...and did a SQUASH, which leaves no merge commit?
npm run check:schema # lib/db.js never reads a table or column the database lacks (in build)
npm run check:list-row-columns # the Climbs list's THIN ROW carries every column its readers read, and nothing they don't (in build)
npm run check:migrations # two migrations must never share a number (in build)
npm run check:migration-replay # does supabase/migrations rebuild an EMPTY database, as a Supabase preview does? (--compare-live: into the LIVE schema)
npm run check:profile-privacy # PGlite replay, then profiles read as anon/authenticated: hidden name/photos and private columns refused, every app select list still allowed; and signed out, climb_logs.partners is refused while every other climb_logs column is granted, and every invoker function a guest can call that reads climb_logs still runs (CI on a PR touching a migration or lib/db.js; 0434/0501/0540)
npm run check:trip-reports # PGlite replay, then RELIABILITY (0519) driven as each climber: one report counts, hidden until the climber files or 7 days pass, "I was there" takes it out, called off marks nobody, leaving stays reportable (hand-run)
npm run check:private-data # PGlite replay, then: can somebody see, change or take what is not theirs? the journeys of a group, a crew, an email invite and a friendship, with everyone in between (invited, asked, left, blocked), then EVERY table as a stranger and as a guest (read, change, delete, forge). A new table is tested without being listed. Runs in GitHub on every pull request that touches supabase/ (private-data.yml); ~1-2 min
npm run check:vouch-rules # PGlite replay, then VOUCHES (0640) driven as each climber: a vouch rests on a shared climb (your log naming them, or a crew trip you were both on), says at least one thing, can be hidden by its receiver, is silenced by a block or a ban, is read signed-in only, and the counts count only what shows (hand-run)
npm run check:crew-trip-day # PGlite replay, then crews driven through ticks, orders, picks and locks: the STORED day (what trip reports read) is the day the card says is Locked in, after every write (hand-run, 0560)
npm run check:rls   # policies bind the right column; definer fns pin pg_temp; every table has RLS; every write policy asks WHO is calling; every view is read-only to the app's keys; a restricted account can write nothing another climber sees, through a table or a function, unless it is listed with a reason (in build)
npm run check:hook-signature # does the screen-content hook signature (0429) agree between pgcrypto in the trigger and the edge function, and refuse stale/forged calls? (in build)
npm run check:push-rules # PGlite replay, then PHONE NOTIFICATIONS (0562) driven as each climber: every event pushes whom it should, a block either way, a muted switch and the allow-list each silence it, a crew chat buzzes once until opened, no climber can read the queue or push anyone (CI on a PR touching a migration)
npm run check:push-crypto # the push sender encrypts to RFC 8291's own example byte for byte, round-trips, signs a valid VAPID JWT, and refuses any address that is not a push service (in build)
```
