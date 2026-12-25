# How ClimbMatch works — a founder's tour

Written for someone who does not read code. No jargon without a plain-English translation.
For the engineer's version see `ARCHITECTURE.md`; for what each screen does today see `CURRENT_STATE.md`.

## 1. The one-paragraph version

ClimbMatch is a website that behaves like a phone app. A climber opens one web address, and
their browser downloads the whole app once (the "front end"). Everything the app *shows* is
built from that download. Everything the app *remembers* (accounts, climbs, routes, crews,
messages, photos) is kept in an online database service called **Supabase** (the "back end").
The app asks Supabase questions ("what routes are in this area?") and sends it changes ("I
logged this climb"). Nothing sits in between except a few small helper programs.

Think of a restaurant. The **dining room** is what the guest sees: the files that control
look and feel. The **kitchen pantry** is Supabase: where the ingredients (data) are stored.
The **waiter** is a set of data files that carry orders back and forth. The **building
inspector** is a large set of automatic checks that stop a broken dish leaving the kitchen.

## 2. What happens when a climber opens the app

1. They visit https://barbs2989.github.io/Climbing-App/. That address is served by **GitHub
   Pages**, a free host that simply hands out the app's files. There is no server of ours
   running code per visit.
2. `index.html` loads first. It shows a branded loading screen straight away so the climber
   never stares at white.
3. `main.jsx` starts the app. It switches on three things: the data cache (see section 5),
   the sign-in memory, and the error catcher (`AppErrorBoundary.jsx`) that shows a friendly
   "this screen hit a bug" instead of a blank page.
4. `ClimbMatch.jsx` (the "App") takes over. It decides: is this person signed in? Have they
   finished onboarding? Then it shows the Login screen, onboarding, or the Home tab.
5. As the climber taps around, the App swaps screens. There are no page loads; one big
   "which tab am I on" setting decides what to draw. Heavier screens download only when first
   opened (`lib/lazyScreens.js`), which keeps the first load quick.
6. When a screen needs data, it asks the database through `lib/db.js`, shows what comes back,
   and keeps a copy so the next visit is instant.

## 3. Files that control the VISUAL DESIGN

There are no separate style sheets on purpose. Every colour, size and spacing is written next
to the thing it styles, and all colours come from one shared palette so the app stays
consistent.

- `ClimbMatchCore.jsx` — the **palette** (the shared dark-theme colours, called `C`), the
  small building blocks used everywhere (badges, buttons, avatars, bars, chips) and the
  plain-English rules for climbing maths. If you want to know "why is this blue", start here.
- `src/components/` — about 245 single-purpose screens and pieces, one file each
  (`AreaPage.tsx`, `AlertsSection.tsx`, `BadgeGrid.tsx` ...). This is where most of what you
  see lives now. It is being grown steadily by moving pieces out of the big files.
- `RouteDetail.jsx` — the **route page** (the screen for a single climb: overview, planner,
  conditions, safety, partners, photos).
- `EnrichmentPanels.jsx` — the rich information boxes on a route page (approach, descent,
  hazards, gear).
- `lib/*.jsx` — more screens and pop-ups: the sign-in window (`AuthModal.jsx`), onboarding,
  the area browser, calendar, maps (`mapKit.jsx`), and so on. `lib/popupChrome.js` and
  `lib/buttonStyles.js` make every pop-up's close button and every button look the same.
- `lib/wideLayout.js` and `lib/DesktopShell.jsx` — the layout rules: one narrow phone-shaped
  column, also centred on a desktop.
- `index.html` and `public/` — the loading splash, the app icon and the home-screen install
  settings (`manifest.webmanifest`). `public/sw.js` lets it work partly offline.

## 4. Files that handle the DATA

- **Supabase** (online, not a file in this folder) is the real store. Its structure is
  described by `SUPABASE_SCHEMA.sql`, a snapshot of every table, and `SUPABASE_FUNCTIONS.sql`,
  a snapshot of every database function and trigger. The main ones: `areas`
  (places), `routes` (climbs, thousands of them), `contributions` (corrections and photos
  climbers submit), plus profiles, crews, messages, logs and groups.
- `supabase/migrations/` — about 400 numbered change-orders ("add this column", "add this
  rule"). Each one has been applied to the database in order. Think of it as the building's
  renovation history. `supabase/functions/` holds the few small programs that run on
  Supabase's side (approve a GPS track, delete an account, send safety alerts).
- `lib/supabase.js` — the **front door** to the database: the address and the public key. It
  also holds the master switch (`USE_DB`). With it off, the app falls back to built-in sample
  data.
- `lib/auth.js` and `src/AuthContext.tsx` — who is signed in.
- `lib/db.js` — the **waiter**, 7,000 lines. Every question and every change the app sends to
  the database is written here, one named function each (for example "get this climber's
  crews", "submit a correction"). Screens never talk to Supabase directly; they call these.
- The rest of `lib/*.js` (without the x) is **know-how, not storage**: grade conversion
  (`grade.js`), the conditions score (`conditionsScore.js`), weather and forecasts
  (`forecast.js`), wildfire (`fire.js`), avalanche (`avalanche.js`), units (`uLen.js`), GPS
  tracks (`gpxParser.js`) and offline downloads (`offline.js`).
- `ClimbMatchCore.jsx` also holds the partner-match score, the conditions summary, and the
  planner time estimates. These are plain calculations on data.
- The very large `.json` files at the top level are research notes from building the route
  catalogue, not something the live app reads.

## 5. How the two halves talk to each other

```
 Climber taps something
          |
   a screen (src/components, RouteDetail.jsx, lib/*.jsx)
          |  "I need this climber's crews"
   a function in lib/db.js
          |  over the internet, using the key from lib/supabase.js
   Supabase database (tables + safety rules)
          |  answer comes back
   a copy is kept in the app's memory (the data cache)
          |
   every screen that needs it redraws
```

Three details worth knowing:

- **The data cache** (a library called react-query, started in `main.jsx`) is the app's
  short-term memory. When something is written ("I logged a climb"), the cache is told
  "that list is stale", and every screen showing it refreshes by itself. This is why one tap
  can update several places.
- **Safety rules live in the database itself** ("row level security"). Even if someone
  tampered with the app, Supabase refuses to show them another climber's private data. The
  app only holds a public key, and a check (`check:no-secrets`) fails the build if a private
  one ever sneaks into the code.
- **Session memory.** Short-lived things (which tab is open, a half-typed form) live in the
  App's own memory and vanish on refresh. Things that matter live in the database.

## 6. The "App" itself and the two giant files

- `ClimbMatch.jsx` is the **conductor**. It holds the "which screen" setting and hands each
  screen what it needs.
- `ClimbMatchCore.jsx` is the **toolbox**: palette, helpers, shared pieces.
- These two used to hold everything; the team is steadily moving pieces into
  `src/components/` so each file does one job. Progress is tracked in
  `docs/refactor-progress.md`.

The main areas a climber sees: **Home** (today), **Climbs** (browse areas and routes, then the
route page), **Find partners / crews / guides**, **Crews & messages**, **Groups**, **Logbook**
(your ticks and trip reports), and **Me** (profile, vouches, verification). Safety is a theme
throughout: vouches, verified emails, float plans, and hazard and conditions summaries.

## 7. How a change reaches users

1. A change is made on a separate branch and proposed as a pull request.
2. GitHub automatically runs the **build check** (`.github/workflows/build-check.yml`), which
   builds the app and runs around 135 automatic guards (`scripts/`): no secrets in the code,
   no screen that claims something untrue, no control a screen reader cannot name, and so on.
   The guards are documented in `docs/guards/`.
3. Only if it passes does it merge into `main`.
4. Merging triggers `.github/workflows/deploy.yml`, which publishes the new version to GitHub
   Pages. Database changes ride along: the Supabase GitHub link applies any new files in
   `supabase/migrations/` on merge.
5. Other scheduled checks run daily and catch drift (the live site stopped matching `main`,
   duplicate places appearing in the catalogue).

## 8. Where to look for what

- "Why does this screen look like this?" Find its component in `src/components/`, or the
  route page in `RouteDetail.jsx`; the colours are in `ClimbMatchCore.jsx`.
- "Where does this number come from?" Find the matching function in `lib/db.js`, then the
  table in `SUPABASE_SCHEMA.sql`.
- "What does the app do today?" `CURRENT_STATE.md`, then `docs/features/`.
- "Is it safe to change?" `docs/guards/README.md`.

## 9. Honest caveats

- Some features still keep their data only in the browser session (they reset on refresh);
  `CLAUDE.md` lists which. Real accounts and the route catalogue are real database data.
- The two giant files are hard to read even for engineers. That is the known cost of how the
  app grew, and the refactor is the plan to pay it down.
- There is no unit-test suite; the guards and type checks stand in for it.
