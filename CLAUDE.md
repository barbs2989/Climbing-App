# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.
It is loaded into every session, so it holds only what nearly every task needs: the everyday commands,
the architecture, and the working rules. The detail lives in `docs/`:

| Read this | Before you… |
|---|---|
| [CURRENT_STATE.md](CURRENT_STATE.md) → `docs/features/*.md` | work on any area of the app: what it does now, its files, tables and connections. **A PR that changes how an area works updates that area's doc in the same PR**, and adds a line to CURRENT_STATE.md's recent changes |
| [docs/guards/README.md](docs/guards/README.md) | change, remove, reason about, or add any `check:` / `audit:` script (one notes file per area) |
| [docs/codebase/supabase-scripts.md](docs/codebase/supabase-scripts.md) | write a script that reads or writes Supabase, or run a DB guard from a worktree |
| [docs/codebase/hand-written-sql.md](docs/codebase/hand-written-sql.md) | hand the user SQL to paste into the Supabase SQL Editor |
| [docs/codebase/route-identity.md](docs/codebase/route-identity.md) | resolve, dedupe, import or write to route rows by id |
| [docs/codebase/section-rules.md](docs/codebase/section-rules.md) | research a route, write into any route or area column, or audit what is stored: what each section and field holds, what moves out, what is never allowed, and the audit roadmap |
| [docs/codebase/enrichment-prose.md](docs/codebase/enrichment-prose.md) | write researched text into any existing `routes` column |
| [docs/codebase/scraping.md](docs/codebase/scraping.md) | fetch a web page from a script or research agent (Firecrawl fallback, its key and limits) |
| [docs/codebase/research-ledger.md](docs/codebase/research-ledger.md) | research or verify route facts, or touch `route_field_evidence` / the lock rules (skills: `.claude/skills/route-research/`) |
| [docs/codebase/data-team.md](docs/codebase/data-team.md) | run a data-team batch (`npm run data-team`), change a role in `.claude/agents/data-*.md`, or change what the team may write or lock |
| [docs/codebase/seo.md](docs/codebase/seo.md) | touch the website's ready-made area pages (`scripts/build-area-pages.mjs`), the sitemap, a page title or description, or write catalog text "for SEO" |
| [docs/codebase/deploy-and-icons.md](docs/codebase/deploy-and-icons.md) | touch `public/`, the manifest, the icons, or the Pages base path |
| [docs/codebase/algorithms.md](docs/codebase/algorithms.md) | change the partner match score (`compat()`) |
| [docs/codebase/maintainability.md](docs/codebase/maintainability.md) | debug something that broke on a climber's phone (`npm run errors:read`), look after the LIVE app (`npm run ops:status`, the post-launch runbook), or ask where code lives and why it is shaped the way it is |
| [docs/codebase/system-map.md](docs/codebase/system-map.md) | add a table, a `lib/db-*.js` file, a background function, a schedule, a workflow or an outside host (`check:system-map` fails until it is on a part AND that part's page, `docs/system/<part id>.md`, names it), change how a part of the app works (its page, shown on the chart as *How it works*, changes in the same PR), or touch the Review desk's System map, the agent team's manager (`scripts/system-watch.mjs`) or its briefs |
| [docs/refactor-progress.md](docs/refactor-progress.md) | extract a component into `src/components/`, or touch one that already lives there (conventions, the per-PR procedure, and where the last session stopped) |
| [docs/BACKEND.md](docs/BACKEND.md) | work on the schema or the catalog pipeline (its "still simulated" lists run stale — re-derive from `lib/db.js`) |

## Commands

```bash
npm install        # install deps (React 18 + Vite)
npm run dev        # local dev server with HMR
npm run build      # production build to dist/ — runs every guard in build:guards first (concurrently), then vite
npm run preview    # serve the built dist/ locally
npm run lint       # ESLint, every rule an error; run before finalizing anything
npm run type-check # strict TypeScript over src/; run before finalizing anything
npm run errors:read # what crashed on climbers' phones, mapped back to file:line (service key, DB gate)
npm run ops:status # is anything on main red, and since WHEN? (gh only)
npm run clean:worktrees # list worktrees + branches whose PR merged; -- --apply removes them
npm run check:sql -- fix.sql # would this hand-written SQL match anything? (run before handing it over)
npm run check:migration-replay # does supabase/migrations rebuild an EMPTY database? (run before pushing a migration)
```

**Every other `check:` / `audit:` command is in [docs/guards/COMMANDS.md](docs/guards/COMMANDS.md)**, grouped
by area: run `grep -n "<topic>" docs/guards/COMMANDS.md` to find the guards over what you are changing.

Standing rules those guards enforce, worth knowing before you write the code:

- The app draws NO emoji (an `ActionIcon` or words; the REACTIONS table is the one exception), NO purple
  text, and NO thick coloured line down a box's left side. Text fields are outlined in `C.field`, never `C.border`.
- No screen prints a source, or text about sources or "auto-generated". No toast calls the app a preview or a demo.
- Units and dates go through the climber's own preferences, never the device default.
- A failed read must never look like an empty account, and no success message before a write that can fail unseen.
- Rappels describe ONE rope only. A Class 1-3 route or a hike has no RACK card, and no rope unless it crosses a glacier.
- Mountaineering is only a walk-up and a scramble is never roped: a 5.x grade makes it alpine.
- A time, distance, gain or drop for one stretch of a route has ONE source (`planTimes()`, the route's own figures),
  and every section prints it: no card times or measures its own second total (`check:trip-figures-match`).
- A pitch-by-pitch list goes in the route breakdown (`pitch_detail`), never in a description or the beta text.

There is no unit test suite; `check:types` type-checks `src/` (strict TypeScript), `lint` runs
ESLint (`eslint.config.js`), and the other `check:` scripts stand in for the rest. They target the failure mode this codebase
actually ships: not a build error, but a screen that renders wrong or not at all.

**Per-guard notes live in `docs/guards/`**, one file per area, indexed by
[docs/guards/README.md](docs/guards/README.md) — deliberately NOT loaded every session. Before
changing, removing, or reasoning about any `check:` / `audit:` script, or before building a new
one, run `grep -rn "check:NAME" docs/guards/` and read its entry: each records why the guard exists,
what it structurally cannot see, the measured non-findings not to re-derive, and the traps met
building it. The rules they encode still apply. **New guard entries go in the matching
`docs/guards/<area>.md`, and the one-line command in `docs/guards/COMMANDS.md`** — not here.

Pushing to `main` (or `master`) triggers `.github/workflows/deploy.yml`, which builds and publishes `dist/` to GitHub Pages at https://barbs2989.github.io/Climbing-App/. `vite.config.js` sets `base: "/Climbing-App/"` to match the repo name — this must stay in sync with the repo name or asset links break on Pages.
Anything under `public/` has two traps — Vite does not rewrite paths *inside* `public/` files, and
the maskable icon is a separate, full-bleed file — so read
[docs/codebase/deploy-and-icons.md](docs/codebase/deploy-and-icons.md) before touching it.

## Architecture

This is **ClimbMatch**, a mobile-first social app for finding climbing partners, planning objectives, and sharing route conditions. The code is in three places: three dense JSX files at the root — `ClimbMatch.jsx` (the `App` component), `ClimbMatchCore.jsx` (constants, helpers, the larger panels) and `RouteDetail.jsx` (the route page); `src/components/`, where the screens, sheets and smaller pieces now live (about 310 files); and `lib/`, which holds the database layer, the maps and the calculations.

- `index.html` → loads `main.jsx` → renders `<App/>` from `ClimbMatch.jsx`.
- **`ClimbMatch.jsx` holds the `App` component**: all the shared state, and the switch that picks a screen. It imports bands 1-2 (constants, pure helpers, the larger panels) from `ClimbMatchCore.jsx`. Module globals that `App` reassigns (`UNITS`, `DLOCALE`, `RESPONSE_RATES`, toast/celebration timers) are written through `__set_*` shims exported by core, because ESM import bindings are read-only. Both files keep the deliberately dense, single-line-per-declaration style (many `const`s and components packed onto one physical line). Expect very long lines; use `grep -n` with the symbol name rather than scrolling.

### A real Supabase backend exists, and nearly everything goes through it

A `USE_DB` flag (`lib/supabase.js`, on when `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`/`VITE_USE_DB=true` are all set) gates a real DB path: `lib/db.js` (the one import path; its code is split by domain into `lib/db-*.js` since 2026-11-25 — `grep -n "function NAME" lib/db-*.js`) (`useAreaRoutes`, `submitContribution`, `dbRouteToCamel`) and `lib/DbAreaBrowser.jsx` back the Climbs tab's area browser + route list from Supabase's `areas`/`routes` tables, which hold about 317,000 climbs across 61 US states and Canadian provinces (2026-12). `lib/auth.js`/`lib/AuthModal.jsx` provide real login. See `docs/BACKEND.md` for the schema and the pipeline — but note that its "still simulated" lists were **over a month stale** when corrected on 2026-09-02, so re-derive what is DB-backed from `lib/db.js` rather than reading it off that page.

Crews, messages, connections, vouches, climb logs and profiles are DB-backed too, through `lib/db-*.js`. The module-level seed arrays in `ClimbMatchCore.jsx` (`ROUTES`, `MOUNTAINS`) are only the fallback for a build with no database; there are no sample climbers, crews or groups (`check:no-sample-content`). A feature that works only on seed data is a bug.

`ME`, and the globals `UNITS` and `DLOCALE`, are **mutated directly** (not via `setState`) inside `App` — e.g. `ME.objectiveIds = liveWishlist` near the top of the component. Be aware that some state lives on these mutable module globals rather than purely in hooks.

> **Do not write to `ME` directly.** Profile/user state is owned by React hooks (`myAvail`, `profile`, and the `editDraft`/`saveEdit` flow) — always update it through those setters (`setMyAvail`, `setProfile`, etc.). `wishlist` has no setter: it is worked out from the Objectives list in `userLists`, and `toggleWish` changes it. The existing `ME.* = ...` assignments there are a legacy sync hack that copies state back onto the global each render so the rest of the code can read `ME`; they are not a pattern to extend. Mutating `ME` directly is invisible to React, won't trigger a re-render, and creates a second source of truth that silently drifts from the hooks.

### The single `App` component

`export default function App()` (in `ClimbMatch.jsx`) holds **hundreds of `useState` hooks** and every screen — where each kind of state lives, and why there is no global store, is in [ARCHITECTURE.md](ARCHITECTURE.md). Navigation is driven by a single `tab` state string. Main tabs:

- `today` — home dashboard (greeting, *Your next climb* (`NextClimbCard`: your soonest crew or target day; with no plan it sits below Find), a setup checklist, *Notifications* (one dropdown, the bell's list: what waits on you, then the rest; called *Alerts* until 2026-11-11), *Jump back in* tiles, recent condition reports, recent friend activity). **Not suggestions** — the only suggestion surface is `DbSuggestedClimbs` (*More climbs in this area*), which takes an `area` and renders inside the Climbs area browser.
- `routes` — explore climbs by area, and (when `selRoute` is set) the route detail screen. Route detail has its own sub-`tab` state: `overview`, `planner`, `forecast`, `conditions`, `safety`, `partners`, `photos`.
  - **`forecast` is labelled "Conditions"** and is on EVERY route, aid included: the crag conditions score on sport/trad/top-rope/bouldering, and FLAGS plus a start time (no stars) on alpine/mountaineering/scrambling/ice/mixed, then the forecast, aspect & sun, season and (on a crag) rock.
  - **`conditions` is labelled "Reports"**: what climbers reported (the consensus, hazards voted on, road reports, Been here lately?) and the trip / send report list. It was merged into Conditions on 2026-12-02 and is its own tab again since 2026-12-16 (owner: the reports sat too far down Conditions).
  - **`partners` is labelled "Find"** (owner, 2026-11-23): signed in, Crews › Find's own search set to this climb (`PlaceFind`, 2026-12-02): open crews, climbers, Start a crew here, See more in Crews. A guest sees Current crews and the climbers listed. The Crews tab's Find view (`discover`) carries the same word, so a walk reaches the Crews one through `scripts/lib/menu-screens.mjs` and the route one inside the route's own tab bar (`[data-cm-route-tabs]`).
  - **Seven, and Ranks is NOT one of them** — that is a top-level NAV tab. This bullet used to say so, omitting Partners,
    which is the same wrong list `check:screen-lists` records as costing `check:token-boxes` a whole walk. The guard was
    fixed then and this sentence was not, so a reader starting here would reintroduce it; section 4 of that guard now
    reads this bullet and fails on a foreign or missing id. Keep the list on ONE line — the check reads that line, and
    prose naming the absent id would fail on its own explanation.
- `discover` — **the Crews tab's FIND view** since 2026-12-02 (owner: the crew, a plan, is the unit; a partner is how you fill one). Partners left the bar: NAV marks `discover` `bar:false, view:"crew"` (label "Find"), the bar's Crews button stays lit on it (`_navOn`), and a `CrewsViewSwitch` (*Mine · Find*) heads both screens. Tapping Crews opens Mine once you have a crew or a request waits on you, else Find, and a failed crews read opens Mine, never Find (`_crewsTarget`). Inside is ONE search (2026-12-02, PR 2): the place picked under *Search by* lists **open crews** first (`lib/CrewFinder.jsx` in its embedded mode, `embed`), then **climbers** (`lib/PartnerSearch.jsx`, which hosts it), then *Start a crew here*. `partnersMode` survives only as a hand-off: `"crews"` scrolls the open crews into view once and is reset to `"partners"`. The guide directory (*Hire a guide*, guide applications and the guide dashboard) was removed on 2026-11-14 (owner: "I don't want that anymore").
- `crew` — the Crews tab's MINE view: your crews and direct/crew messaging (`crewView`); a line under the switch says how many requests wait on you and opens Requests. Friends and Requests are `crewView`s opened from the Menu's tiles; the tab's own view is crews only.
- `groups` — the Groups screen: Your groups · Events · Discover (`groupsTab`; three since the 2026-12-02 redesign, Your posts and Saved posts open from Your groups). **Not on the bottom bar**: NAV marks it `bar:false`, and it opens from the Menu's Groups tile. A group opens as the `openGroupId` overlay over it.
- `logbook` — your objectives, completed climbs, trip reports.
- `me` — profile, verification, vouches. The bottom bar's **right-most tab** (back since 2026-10-24; it left the bar in #2074), and the **Menu** (the three-line button at the top right, `menuOpen`) still leads here too, from its "You" card. The Menu also holds what used to be the footer strip (How ClimbMatch works, Feedback, Rate app, Settings, Privacy, About us), shortcut tiles and sign in/out. Browser walks reach Profile and Menu rows through `scripts/lib/menu-screens.mjs`.

`openRoute(x)` is the standard way to navigate into a route (sets `routeFrom`, `selRoute`, and `tab="routes"`).

### File layout

Read it in four bands:

1. **`ClimbMatchCore.jsx`, top: constants + pure helpers.** The `C` object is the shared dark-theme color palette used everywhere via inline styles (there are no CSS files or Tailwind). Domain helpers live here: `catOf`/`tripOf` (discipline categorization), `compat` (partner compatibility scoring), `scarfHrs`/`techHrs` (time estimates), `sunReadout`/`aspectDirs` (sun/shade by wall aspect and time of day), `buildConsensus` (aggregates trip reports into a conditions consensus), `gpxDownload`, `passesFilters`, `fuzzyMatch`.
2. **`ClimbMatchCore.jsx`, bottom: presentational components** — `OverviewMap` and the other larger panels. Most of the small ones and the route map (`GPXMap`) have moved to band 4; `ls src/components` lists them.
3. **`ClimbMatch.jsx`: `App`** — all stateful screen logic (state, data reads, handlers) and the render switch, gated by `tab===...` and `selRoute`. Since PR61–63 each screen and overlay body is its own component in `src/components/` (`TodayTab`, `CrewListView`, `SettingsPrivacySheet`…), handed App's values as props of the same name.
4. **`src/components/<Name>.tsx`: single-job components being extracted from the three files above** (since 2026-10; first: `RiskBadge`). Strict TypeScript, one `export default function` each, props declared as an `interface`. The guards still see each one as its parent file's code — every move is registered in `MOVED` in `scripts/lib/guard-sources.mjs`, or the text-reading guards go blind to it. What a climb, area, crew, logged climb or climber looks like is in `src/types/app.ts`: `Pick` the fields a component reads, never retype them. Conventions and the per-PR procedure: [docs/refactor-progress.md](docs/refactor-progress.md). A JS function's destructured params are inferred as REQUIRED props; type the seam with a JSDoc `@param` on the JS side (as `Pill` has), not with casts in the component.

### Domain concepts to know

- **Trust & safety** is a first-class theme: vouches, the ✓ (a verified email), `RISK_LEVELS`, and float plans on crews. **There is NO trust score** — removed 2026-10-21 (owner); never show, compute, sort or weight by one.
- **Crews** are trip parties around a `routeId` with members, proposed `dates`/`dayAcks`, and a "Ready" state computed by `datesAgreed`/`agreedDate` (everyone confirmed + a day everyone acked).
- **Conditions consensus** is derived, not stored: `buildConsensus(route.activity)` counts a crew's report as 1 and any other as 0.72, keeps recent reports (`RECENT_DAYS`, `isRecent`) apart from all-time ones, and extracts top condition tags, hazards (`HAZARD_TAGS`), and best months.

### Key algorithms (the computational core)

Four functions do the real work; everything else is UI around them. The code is the source of truth for the exact constants/formulas — these are just pointers.

- `compat(a, b)` — partner compatibility score (20–99) from shared disciplines, grade closeness (every profile ladder: sport, trad, alpine, ice, mixed, aid, boulder), where you climb (shared objectives OR listed areas, one term), verification of BOTH sides, pace (`hikingSpeedFtHr`), and availability overlap. Every term is BOUNDED and the total is RESCALED onto that range; it does not clamp. It is SYMMETRIC (`compat(a,b) === compat(b,a)`), and a term either side left blank scores half (2026-11-23 audit).
  Its design history — why the terms are bounded and rescaled rather than clamped, and how the
  design was measured — is in [docs/codebase/algorithms.md](docs/codebase/algorithms.md).
- `buildConsensus(activity)` — distills a route's trip reports into a conditions summary: a crew's report weighs 1 and any other 0.72, whoever wrote it. It separates all-time from recent tags, and surfaces hazards from recent reports.
- `datesAgreed(c)` / `agreedDate(c)` — a crew reaches "Ready" only when every confirmed member (including ME = id `0`) has acked the same proposed day (`dayAcks`).
- `scarfHrs(...)` + `techHrs(...)` — planner time estimates: Naismith-style approach time (fitness tier + pack weight) plus pitch-by-pitch climbing time (exponential slowdown by grade).

## Working in this codebase

- **Before finalizing ANY feature or fix, run `npm run lint` and `npm run type-check`** (owner's standing
  rule, 2026-10-15). Any finding about unused variables, implicit or explicit `any`, or a hook's dependency
  array is fixed in the code before the work is presented or merged — never silenced with a new
  `eslint-disable`, a cast to `any`, or `--suppress-all`. An omission from a dependency array that is
  genuinely intended gets a `// eslint-disable-line react-hooks/exhaustive-deps -- <why>` naming the reason
  (lint fails a directive with no rule or no ` -- `). The legacy backlog is cleared (2026-10-28): there is no
  `eslint-suppressions.json`, and lint fails if one reappears.
- When adding a feature, follow the existing pattern: read and write through `lib/db.js`, add `useState` in `App`, and add a `tab===...`/sub-view branch in the render tree. Match the dense, inline-style formatting of surrounding code.
- Styling is always inline `style={{...}}` referencing the `C` palette — do not introduce CSS files or a styling library.
- A message pops up at the top (`showToast`, `save()`'s `done`) ONLY when the screen cannot tell the climber on
  its own: a failure, a half-done save, something sent elsewhere, a copy or download, an unseen consequence, an
  Undo. Never to repeat a switch, a button or a row that already shows the change (owner, 2026-12-26; the two
  lists are in docs/features/app-shell-and-layout.md).
- A list says which of its four states it is in (loading, could not load, nothing here, the list) through
  `src/components/ListState.tsx`; an on/off switch is `src/components/Switch.tsx`; a pop-up's full-screen layer is
  `src/components/PopupFrame.tsx`. Never write one out again.
- To persist anything, use the existing `lib/db.js`/`lib/supabase.js` patterns (e.g. `submitContribution`) rather than writing new ad-hoc persistence, and make the call from `save({ apply, send, done, undo, couldnt })` in `App` (`saveChange` in `lib/save.js` elsewhere), which undoes it and says so when it fails.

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
- **After any change to the database structure, run `npm run gen:schema` and commit `SUPABASE_SCHEMA.sql` and `SUPABASE_FUNCTIONS.sql`.** Both are generated from the live catalog; `npm run gen:schema -- --check` says when they have drifted. To see what a function or trigger does today, read `SUPABASE_FUNCTIONS.sql`, not the migrations. → [supabase-scripts.md](docs/codebase/supabase-scripts.md)
- **Run `npm run check:sql -- fix.sql` before handing over any SQL.** The SQL Editor reports
  success for an UPDATE or DELETE that matched zero rows; a wrong id has already destroyed the only
  copy of a route. → [hand-written-sql.md](docs/codebase/hand-written-sql.md)
- **A new data job uses the shared tools, never its own copy of the careful part.** Changing columns:
  `runDataJob` in `scripts/lib/data-job.mjs` (previews unless `--apply`, undo file in `records/undo/`, re-read and
  compared). Merging or deleting a climb or area: `scripts/pipeline/merge-or-delete.mjs`, which asks the database what
  points at the row. → [supabase-scripts.md](docs/codebase/supabase-scripts.md)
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
