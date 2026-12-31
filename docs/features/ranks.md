# Ranks — the Leaderboards tab

`tab==="ranks"` in `ClimbMatch.jsx`: a `ScreenHero` titled *Leaderboards* (no `?` button since 2026-11-25; how Ranks scores is in
Help & FAQ › **Ranks**), the partner-confirmation queue (`LogTagConfirmations`), then
`lib/Leaderboards.jsx`, loaded lazily.

## 1. What it does today
- **What it is for** (owner grilling, 2026-12-02): a reason to log and get climbs confirmed, a fair standing, and a way to
  find partners. **It opens on Near me · All · Days 1yr** (signed in; until the climber picks a scope it is derived from their own zip, read first with `useMyZip`: Near me with one,
  Overall without, the board waiting meanwhile, so no Near-me board of one flashes by). The board state lives in App (`rankBoard`, default `"days"`).
- **An empty board draws a ridge** (2026-12-16): a board nobody is on (Friends, Near me, or no one scored) draws `EmptyDrawing` *ridge* over its unchanged sentence, and Top climbs with none in scope a *peak*; *This board couldn’t be read* keeps no drawing.
- **The page top wears Home’s look, with NO figures** (owner picked look B of the Ranks more-branding mock-up, 2026-12-26; the figures came off the same day, owner’s note: “remove the numbers at the top of ranks page ie #1”): on a phone the contour band (`HOME_GLOW`) sits behind the scope switch. The *#4 · of 8 climbers*, your number and the gap to the next place (`PageFigures`) are gone, and so is the *You’re #N of M* row they had replaced: your place is your own row in the table (tinted, pinned under the list when it is further down) and the ridge. Hidden and unranked climbers still get their sentence under the dropdowns. The climbs-to-confirm line is handed in as `notice` and sits under the band.
- **Scope** switch: Overall · Near me (home zip + radius) · Friends · By area —
  four words with an orange underline (`VIEW_TAB`, the Logbook’s switch: the type follows the screen width, the row never scrolls). Four boxes until 2026-12-26.
- **The ridge** (`RankRidge`, owner 2026-12-16, mock-up approved): above the table of every climber board, the first
  three ranked rows stand on the summits of one drawn ridge (second, first, third, as a podium stands), each with its
  name and the number the table prints. Summit height follows the RANK, so climbers who tie stand level; with one or two
  ranked rows it draws one or two summits. When you are ranked below the third row your place is an orange knot on the
  slope, *You, #N*, higher the nearer the top you are; it fades in once when the scope, type or board changes
  (`cm-fadein`, off under reduced motion) and never moves by itself. No knot when you are hidden from leaderboards,
  unranked, or already on a summit (that summit's ring is orange and reads *You*). It restates the table and adds no
  number of its own, so it is `aria-hidden`; it is not drawn on Top climbs (its rows are routes), while the board loads,
  or when the board could not be read. A summit's label wraps and is never cut (mobile audit, 2026-12-24: a long name ended in "…"
  on a phone), and its second line is the number and its unit alone (*3 days*, *1 day*; not *days out*, which read as "out of", owner 2026-12-24); the period is in the
  table's heading right under the ridge (*days · 12mo*).
- **By area is chosen the way a climb is found** (`RankAreaPicker`, owner 2026-11-18: "ranks by area on phone needs
  a better ui like how we would find a climb"). Over the board, a *Ranking in* card names the area (plain text with
  `aria-current`, its trail without the country under it) beside a 44px **Change** button. Change opens the
  **Choose-an-area page** in place of the board (the scope row and the table are not drawn while it is open;
  `pickId` in `Leaderboards`), laid out as the Climbs tab is: a header card with the area’s name, the path above it
  as links (*All countries › United States*) and one **See rankings for <area>** button; under it the countries or
  states as two-column cards with their climb counts, A to Z (the look of `StatePicker`’s phone cards), and below a
  state the Climbs area page’s own sub-area list (`AreaChildrenList`: every child that holds climbs, A to Z, the same
  Sort, one line a row: name, total climbs, an open arrow). Walking the page ranks nothing; See rankings does, and
  so does a search hit (`GroupPlaceSearch` → `useCatalogAreaSearch`, signed in only). There is no *Your areas*
  chip row (the climber’s partner listings): the owner had it removed, 2026-11-25. **Back to rankings** leaves it unchanged; on a phone the top bar
  draws that Back (`data-cm-step-back`). Each step starts at the top with the area’s name in focus. *All countries*
  ranks nothing, so it has no See rankings. A failed children read says so rather than drawing an area with nothing
  inside; a wall with nothing inside says that, and keeps its path. With no database it walks the seed tree, with no search.
  A failed path read names the area *Couldn’t load this area’s name*, not "this area".
  `scripts/oneoff/probe-ranks-area-picker.mjs` drives all of it signed in at 390px and runs axe on the state cards, the
  area rows and the search results, which no browser walk reaches (30/30). The picker keeps one slot in
  `Leaderboards`' tree, open or closed, so it stays mounted: opening puts focus on the area's name, leaving hands it back to
  Change, and while a path loads the header reads *Loading…*, never the root's name.
- **TOP CONTRIBUTORS card** (area page, and the route page’s Overview in its compact form): the top three by contribution points for that area and everything inside it, and a "Show top N" button expands the board to the top ten (ranks past third show their number instead of a medal; one rpc read of 10, three shown until expanded). A row opens that climber’s profile (your own row opens yours) on both pages; a contributor whose profile cannot be read is drawn as *Climber* with their points, as plain text. Checked against the raw rows with real accounts on 2026-11-19 (27 areas × 5 viewers).
- **A row is not a button holding buttons** (fixed 2026-11-18, owner "fix it"; axe `nested-interactive`, WCAG 4.1.2,
  found by that probe): the row is a plain container, and rank + avatar + name are ONE real `<button>` that opens the
  profile and carries the row's `lbRowName` name ("#1, …", which probes find rows by). The points button (*How X got
  N pts*, drawn as plain text) sits BESIDE it, so each is reached and announced on its own. Where a row has no points
  button (no database, Contributions) the number stays inside the profile button, so the whole row still opens
  the profile. `scripts/oneoff/probe-ranks-row-a11y.mjs` drives it signed in and as a guest, with axe (13/13).
- **Climbing type** (All, Sport, Trad, Top rope, Bouldering, Alpine, Mountaineering, Scrambling, Ice, Mixed, Aid)
  and **Ranking**, grouped Performance · Lists · This month · Community (no Reliability group: Belay and Vouched boards are gone). Which boards a type offers is the `ids`
  list in `Leaderboards`: Send points on every graded type (not Mountaineering/Scrambling, whose class grades weigh
  nothing), Onsight points on sport/trad/bouldering, Peaks on the three peak types. **Logged and Total sends were removed**
  (owner, 2026-12-02: Logged counted attempts and was the easiest to pad, Days already rewards getting out; Total sends
  repeated Sends 1yr over all time).
- **Row height**: ~42px on the website (1024px+, tighter line heights), 56px on a phone (competitor review batch A, item 8, owner 2026-11-04; Mountain Project's tables run ~40px).
- **The table**: a header row (`#` · Climber · the board's unit), one row per climber with the rank, avatar, name,
  location and, signed in, **your match % with that climber** ("Seattle · 82% match", owner 2026-12-02; it replaced
  "N of M backed"), and the value in a fixed right-hand column. The % is Find partners' own (`realMatchPct`, the same
  reads: `usePartnerRowsByIds`, `useMatchObjectivesOfUsers`, `usePartnerAreasOfUsers`, `useReliabilityOf`), read
  once per scope; a row whose reads have not landed, or with too little shared info, prints no %, and neither does a climber who is not listed for partners (`discoverable` off: Find partners hides them, owner 2026-12-02). There is no ⚑ Report column (owner
  2026-11-18: the board should look as clean signed in as signed out); you report a climber from their profile.
  Rows alternate shading; yours is tinted with a blue edge. Only climbers with a score above 0 on that board are
  ranked; equal scores share a rank (1, 2, 2, 4). The list shows 15 at a time up to the **top 100**, and your own
  row is pinned under it whenever the visible part does not include you. Nothing above the table states your place (the figures and the *You're #N of M* row are gone, 2026-12-26), except
  *You're not ranked on this board yet* when nothing you logged counts toward it.
- **Send points and Onsight points count only BACKED climbs** (0568, owner 2026-12-02): one a tagged partner confirmed,
  or one with a recorded GPS track of the climb, each in full (×1). A self-logged climb, or one backed only by a photo,
  scores nothing there (any new photo passes 0208's first-use test, so it proves a picture, not the climb). Every
  other board counts every logged climb. The *Backed climbs only* switch is gone. With nothing backed, your row on
  those two boards reads *Have a partner confirm a climb, or record it with GPS, to place here.*
- **The climbs behind a number (0357)**: on every board counted from logs (not Contributions
  or Top climbs), a real row's value is a button, drawn as plain text like the guest board's numbers, that opens `RankBreakdown`, *How N points add up*: a sentence on
  how that board scores, then one line per counted climb — name, grade, date, tick, area, its backing tier
  (Partner confirmed ×1 · GPS recorded ×1 · Photo only, not counted here · Self-logged, not counted here) on the points boards, and what it added. On Send points the sends that scored nothing (photo only, or self-logged) are listed under **Not counted here**, below the Total, so a climber sees which climbs did not count and why. Send
  points lists each route's best log; Days lists days with their climbs; Peaks lists summits. It reads
  `rank_breakdown(p_user, p_area_id)`, which repeats `leaderboard()`'s counting for one climber, so the lines
  add up to the row (checked on live data: 8 = 8). The sheet follows the board's type and scope area. Since 0599 the sheet is sent ONLY the logs the viewer may read under climb_logs' own select policy; a private
  log never leaves the server. **Since 0601 the server also sends ONE summary row** (`hidden`, every log column null) whose
  `summary` holds, per Climbing-type key and per board, the board's `total` (counted as `leaderboard()` counts it, rounded
  where it rounds), `vis` (what the sent lines add) and `priv` (whether private logs add anything) -- one snapshot, exact
  numerics. The sheet's title and Total are `total`; when `priv`, one line says what private climbs add, `total - vis`:
  "Climbs they keep private add the rest" with a value on Send points, Onsight and Vert, "N more days / climbs they keep
  private" on the count boards ("you keep private" on your own sheet). Nothing is worked out on the phone any more: the
  freshness, rounding and float handling #4291-#4297 added for a phone-side subtraction are gone with it. A server before
  0601 sends no summary, and then the sheet draws no private line. **Each opening is its own query** (`useRankBreakdown`: an id for the opening -- made by the
  sheet itself, one per target, so no caller can leave it out -- is part of the key; the query is REMOVED when the sheet
  closes, so a stalled read is not kept; `gcTime` 0; no refetch on mount, focus or reconnect; the app's own retry policy;
  a read ends within lib/supabase.js's 25 s request deadline, so a stall ends in the error with Try again; owner 2026-12-09 after four review rounds kept finding
  cache bugs): the sheet shows this opening's one read -- "Loading climbs…", its rows, or "Couldn’t load the climbs behind
  this number" with a Try again -- and never rows another read fetched, so a climb made private a moment ago cannot come
  back from a cache, a stalled read on one opening cannot hold the next one on "Loading", and nothing refetches behind the
  sheet's back. When the server's total differs from the number the row showed at the tap, the board is asked to re-read,
  once per opening, so the row behind the sheet catches up; if that re-read fails the board keeps its rows, says "Couldn’t
  refresh the rankings; showing earlier results" (climber boards and Top climbs alike), and the sheet says the row may be
  behind (a live prop, `boardBehind`). `scripts/oneoff/probe-ranks-sheet-states.mjs` drives all of this in Chrome against
  the real component and the app's own React Query defaults, with the server stubbed to succeed, fail or hang. Modelled on 8a.nu's
  scorecard (the ascents a score is summed from) and theCrag's CPR timeline (the ascent list under a column).
- **Top climbs**: routes, not climbers, from `leaderboard_top_climbs`.
- **Crag regular, under By area, on a crag only** (competitor review batch C, item 22, 2026-11-05 — Strava's Local Legend,
  which is per segment, the smallest place it has): when the area picked is a **crag or a wall** (`CRAG_REGULAR_TYPES`, read
  from the last step of `useAreaPath`, which carries `area_type` since 2026-12-25), one row below the *Ranking in* card names
  the climber with the most logged DAYS there in the last 90 (two at least, visible logs, no conditions reports, the same
  people the boards rank, ties by logs then last day) with the count; the row opens their profile. On a country, state,
  region, range, canyon or peak nothing is read or drawn (owner 2026-12-25: By area opens on the United States and named a
  "crag regular" of the whole country). `useCragRegular` → `crag_regular` (0404), signed-in only; nothing is drawn when nobody
  has two days there, and a failed read draws nothing rather than a wrong name. Ranks is the row's only home: it left the
  area page's PARTNERS HERE card on 2026-12-17.
- **A guest is asked to sign in** (2026-12-30): every read here waits for a signed-in climber, so signed out the tab is
  *Sign in to see the rankings* with a Sign in button (`guest` in `Leaderboards`, `onSignIn` from App) in place of the
  scope switch, the menus and the board, never *Nobody has scored on this board yet*. With `USE_DB` off the board is the
  seed example set plus you, never mixed with real climbers.

## 2. How it works — the scoring (audited 2026-10-15, 0323)
Every number for a real climber comes from `leaderboard()` on the server; the client only picks a column and sorts.
**Logging a climb refreshes the board without a reload**: the Logbook's own numbers come from the `logs` state, and the server boards (`leaderboard`, `leaderboard-top-climbs`, `rank_breakdown`) are named in `logReaders` (`lib/db-logs.js`), so every create, edit and delete of a log re-reads them once the write has landed. The `version` signature in `Leaderboards` alone was not enough: it changes before the write commits and ignores edits that change scoring (summit flag, photo, track).
- **Who comes back (0379, 0568)**: the server values every board the tab offers (every
  Climbing type × every Ranking) and returns each climber who places in the TOP 100 of any of them, plus you — so each
  board's top 100 is exact however many climbers a scope holds. Your row carries `stats.standing`,
  `{"all|<type>|<board>": [your rank or null, climbers ranked]}` (one set since 0568); the app reads it for your
  pinned row's number and *The top 100 of N*, and falls back to counting the rows when it is absent. Checked with
  `scripts/oneoff/probe-ranks-0379.sql` (130 test climbers: exactly the 100 that belong come back; the caller reads #121 of 131).
- **Which logs count**: `rankable_logs()` (0203/0208/0269/0504) — catalog routes only, no future dates, one log per route per
  day, 30 a day, a climb a tagged partner denied is dropped; each log is tiered confirmed (1.0) / evidence (0.75) /
  self (0.5) — those weights are leaderboard()'s no longer: since 0568 a log scores points (w = 1) when it is
  confirmed, or 'evidence' whose own track passes `log_track_backs_climb` (`gps`), else w = 0. **Confirmed** = a tagged partner said they were there; ONE partner is enough (0504, owner 2026-11-23 — 0208 to 0504 needed two different partners). That partner must be an accepted friend, unblocked, with a confirmed email (no account-age wait since 0507, owner 2026-11-23), and any one partner backs at most 12 of your climbs a calendar year. A **Conditions** tick (a scouting report) is not a climb and counts on no board. A log the team took down (`moderation` not `visible`) counts nowhere, and neither does any log of a banned climber or one inside a suspension (`private.is_active_user`, 0565); a suspended climber’s logs count again when it ends. Before 0565 a banned climber kept their board place and their breakdown.
- **Sent** = any tick except Attempt, Turned around, Fell, Hung, Project (case-insensitive).
- **Send points**: per DIFFERENT sent route, its best log scores `(8 + g² × 0.35) × w` (w = 1 backed, 0 not; 0568), where g is the route's
  grade on ONE scale (`rank_grade()` / `rankGrade()`: 5.10a = 10, a letter = 0.25; V, WI and M converted; class,
  snow and aid grades 0). A Top-rope or Follow tick scores one letter lower (`styleGrade`).
- **Onsight points**: an Onsight/Flash that is your FIRST log on the route and is backed, `(10 + g² × 0.3) × w`; sport, trad
  (also as rock) and bouldering only.
- **Sends 1yr**: different routes sent in the type in 12 months (every climb, backed or not; all-time sends stay in `stats` but rank on no board).
- **Peaks**: different summit areas with a Summit tick, or a log marked *Also reached the summit* (`climb_logs.summited`, 0373), on a mountaineering, alpine or scrambling route. `leaderboard()` and `rank_breakdown()` both read `tick_type = 'summit' OR summited`.
- **Vert 1yr**: for SENT logs in the last 365 days, the route's `gain_ft`, else its length (`length_m`).
- **Days 1yr**: different dates with a counted log. (`logged`, counted logs with attempts, stays in `stats` for the discipline eligibility test; its board is gone.)
- **This month** (0663, 2026-12-16; theCrag audit item 5, theCrag's monthly competitions): three boards in their own
  *This month* group of the Ranking menu, signed in only (the no-database board offers none): **Days this month**
  (different dates with a counted log), **Sends this month** (different routes sent) and **Vert this month** (the Vert
  height of the climbs sent), each from the 1st of the calendar month at midnight PACIFIC time (0664: `current_date` is UTC, which turned the
  month at 4pm Pacific on the last day and emptied the board for a US evening; Pacific is the last of the lower 48 to
  reach the 1st). A climber with nothing this month reads "Log a climb this month to place here". Like Days and Vert they count every counted log, backed or not (a confirmation often
  lands days later, so a backed-only month board would read low at each month's start); Send points stay all-time.
  `leaderboard()` carries `daysMo`, `vertMo`, `sendsMo` in `stats.all` and in every `by.<type>` and ranks the three
  boards in its `metric` CTE; `rank_breakdown()` marks each line `this_mo` and its summary holds the three boards, so
  *How N adds up* lists the month's climbs (`itemsFor`) and adds up to the row. `check:rank-breakdown` holds both
  functions to one `this_mo` rule and the sheet to "since the 1st of this month". Help & FAQ › Ranks has a line on them.
- **Classic climbs**: different classic routes sent.
- **Per type**: on any type but All, Days, Vert, Classics and Peaks read `stats.all.by.<type>`
  (sport and trad also roll up as `rock`), so the Bouldering board's Days are bouldering days.
- **No Vouched board** (removed 2026-12-09, owner: a board made a vouch something to collect, and it was the one board ranking what other people said about a climber; the Belay board went 2026-11-05 with belay catches). `Leaderboards` no longer lists it, and since 0650 `leaderboard()` no longer ranks it; the `vouches` figure a row still carries counts only vouches that show (0640).
- **Contributions** points from `contribution_points()` (0333) — all server-side.
- **Contribution points (0333)**: ONE ledger, `contribution_points()`, feeds this board, every area's and route's
  TOP CONTRIBUTORS (`area_top_contributors`, rendered by `TopContributors` in `src/components/TopContributors.tsx`) and the profile's
  ★ Top Contributor badge (`user_top_contributor_areas`). Only live work scores: an approved new climb 10, a photo of
  a route 5 (once per route), a topo 5 (once per area, while moderation leaves it visible), a line drawn on a topo 2
  (once per route), an approved new area 2 (0360), an approved correction or area detail 2 (once per place and field), a base check-in 2 (0672: once per route, only while its spot is confirmed and is the route's Base pin), a sun vote, start location
  or pairing 1 (once per route; a pairing per pair). Pending and rejected work scores 0. Each item sits in its area,
  and a board sums the points of its area and EVERY place inside it (`path <@`), so a route edit counts on the crag,
  the area, the state and the country. On Ranks By area only that area's points count, and a climber who
  contributed there without logging a climb there is listed. Since 0338 a trip report (2, once per route per month) counts too, only when shared with Everyone. A logged climb with no write-up, conditions or beta earned 1 point per route from 0338 until **0559** (owner, 2026-12-02), and now earns nothing here: these points thank climbers for adding information, and a bare log already counts on the climbing boards.
  Weights follow Mountain Project (area 15 · route 10 · photo 5 · comment 1); once-per-place follows theCrag's karma.
- **Who is on an area’s TOP CONTRIBUTORS card (0486)**: `area_top_contributors` leaves out the climbers `leaderboard()` leaves out. A climber who turned *Show me on leaderboards* off is on nobody’s card (their own included: the card has no "you are hidden" line) and holds no Top Contributor badge; a signed-in reader is not shown a contributor they blocked or who blocked them. Signed out, blocks change nothing, as with profile reads (0095). Since 0565 a banned or suspended climber is on no card, so holds no badge. Before 0486 the card ranked everyone in the ledger: a hidden climber stayed on it by name, and a blocked reader saw a nameless *Climber* row.
- **Ties on the card and the badge (0495)**: climbers level on points share a place, as on Ranks (1, 1, 3). Everyone level with the leader gets the ★ Top Contributor pill and the gold medal, and each holds the profile badge for that area (`user_top_contributor_areas` ranks with `rank()` over points). Before 0495 the account id decided which of two equals got them.
- **The ★ Top Contributor needs 10 points (0558)**: on top of first place and a second contributor on the board, the pill on the card and the profile badge need at least 10 points (`TOP_CONTRIBUTOR_MIN_POINTS` in `src/components/TopContributors.tsx`, `n >= 10` in `user_top_contributor_areas`; keep them equal). The card is there to thank climbers who improve the area and to show who knows it (owner, 2026-12-02), and 2 points against 1 said neither. Below the floor the leader keeps the gold medal and the points; only the pill and badge wait.
- **Test accounts stay off the boards**: the two CI walk accounts (`scripts/oneoff/create-ci-test-accounts.mjs`) are written with `show_on_ranks = false`, and the script reads it back; until 2026-11-23 the owner account sat at #2 of the real Send points board.
- The demo board mirrors the same rules in `meStats` for your own row.

## 3. Files
| File | Key symbols |
|---|---|
| `lib/Leaderboards.jsx` | `Leaderboards`, `meStats`, `rowToPP`, `byOf`, `rankAt`, `lbRow`, `DISCS` |
| `src/components/RankRidge.tsx` | `RankRidge` (the drawn ridge over the table; reads only the rows it is handed) |
| `lib/RankBreakdown.jsx` | `RankBreakdown`, `itemsFor` |
| `lib/rankGrade.js` | `rankGrade`, `styleGrade` |
| `lib/Help.jsx` | `Help` (its `topic` prop opens one section) |
| `lib/db.js` | `useLeaderboard`, `useTopClimbs`, `useRankBreakdown` |
| `ClimbMatchCore.jsx` | `HELP_FEATS` (the Ranks section holds the scoring text), `tickTypesFor`, `NONCOMPLETION_TICKS`, `lbRowName` |
| `supabase/migrations` | 0194, 0203, 0208, 0235, 0323, 0333, 0338, 0357 (`rank_breakdown`), 0373, 0379 (top 100 per board), 0486 (the area card honours the leaderboard switch and blocks), 0495 (ties share first), 0568 (points count backed climbs only; no backed set; Logged and Total sends gone), 0596 (a mixed route, day or summit counted once, by sharing a key), 0597 (the same without a shared key, with a `route_dup` flag), 0599 (the sheet is sent only the logs the viewer may read), 0601 (a summary row: every board's total and what the visible lines add, so the private line comes from the server) |
| `lib/db-partners.js` | `usePartnerRowsByIds` (the partner columns the row's match % scores) |

## 4. Data
`climb_logs`, `climb_log_confirmations`, `routes` (`grade_system`, `grade_num`, `gain_ft`, `length_m`, `classic`,
`discipline`), `areas` (`path` for By area), `profiles.show_on_ranks` (0177), `profile_zips`/`zip_centroids`,
`connections`, `blocked_users`, `vouches`, `contributions`.

## 5. Connections
- **Logbook**: the log form's tick types (`tickTypesFor`) decide what a board can see, and each discipline offers only its own words (2026-10-25 audit). Since 2026-12-25 (owner note: *what others do we need to add per discipline?*): **Boulder** Onsight, Flash, Send, Repeat, Project. **Sport and trad** Onsight, Flash, Redpoint, Pinkpoint, Lead, Swapped leads, Follow, Top-rope, Solo, Hung, Fell, Attempt. **Ice and mixed** Summit, Turned around, Onsight, Flash, Redpoint, Lead, Swapped leads, Follow, Top-rope, Solo, Hung, Fell. **Alpine** the same without Flash, Redpoint and Top-rope. **Aid** Lead, Swapped leads, Follow, Top-rope, Hung, Fell, Attempt. **Top rope** Top-rope, Hung, Attempt. **Walk-ups and scrambles** Summit, Attempt, Turned around. *Swapped leads* shows on a crag climb only from 2 pitches, on a mountain climb unless it is 1 pitch. *Solo* means no rope; a rope solo is a Lead. Both score as a Lead does: a send is any tick outside the not-sent words, so no SQL changed. A summit and a style on one climb: pick the style, then tap *Also reached the summit*. The client reads both through `summitedLog()` in `ClimbMatchCore.jsx`.
- **Profile**: tapping a row opens `FullProfile`; friend and message actions live there, not on the row.
- **Moderation**: a row opens the climber's profile, whose *Report* opens the report sheet (`setReportUser`).
- **No Trusted board**: it went with the trust score (2026-10-21). 0335 dropped `leaderboard()`'s `trust` column with `compute_trust_score`.

## 6. Guards
`check:grade-parser` holds `lib/rankGrade.js` equal to `rank_grade()` in the newest migration that defines it.
Hand-run probes: `scripts/oneoff/probe-ranks-anti-padding.sql`, `probe-ranks-anti-collusion.sql`,
`probe-ranks-0323.sql`, `probe-ranks-0379.sql`; `scripts/oneoff/probe-ranks-renders.mjs`;
`scripts/oneoff/probe-ranks-0568.mjs` (replays the migrations offline; a partner-confirmed, a GPS, a photo-only and a
self-logged climb: only the first two score points, every board else counts all four, and `rank_breakdown` adds up: 20/20);
`scripts/oneoff/probe-ranks-live-0568.mjs` (LIVE, a throwaway signed-in account through the API: no self-logged or photo-only
log scores, and Send points, Onsight points and Days equal their `rank_breakdown`, for every climber the overall board returns
to a fresh account, those who keep some logs private included (since 0596 a mixed route or day is one key));
`scripts/oneoff/probe-ranks-sheet-states.mjs` (NO database: the real breakdown sheet and React Query in Chrome, the server
stubbed: across openings, failures, hangs and refocus it shows only this opening's read; it FAILS on #4339's sheet (old rows
after a failed reopen) and on the one-key sheet before it (a reopen joins a stalled read and loads forever));
`scripts/oneoff/probe-ranks-live-ui-0568.mjs` (LIVE site in Chrome, signed in: no Backed switch, no Logged or Total sends,
opens on Days, rows print a match %, and the #1 Send points sheet scores only partner/GPS lines that ADD UP to the row's
number — the sheet's printed Total is the row's number copied, so it is not what is compared; no axe, since the production
CSP refuses an injected script);
`scripts/oneoff/probe-top-contributors-0486.mjs` (replays the migrations offline, then reads the area card, the badge and Ranks By area as each role with a climber hidden and with a block: 36/36).

## 7. Last significant change
- **The ridge (2026-12-16)**: the top three on a drawn ridge above the table, your own place a knot on the slope.
- **Ranks audit (0323)**: one grade scale across V/WI/M, top-rope/follow a letter lower, conditions reports out,
  vert = finished climbs and crag height, per-type stats, Top rope/Mixed/Aid boards, zero scores unranked, tied
  ranks, a table layout with ⚑ in its own column, the scoring text moved into Help › Ranks behind the header's `?`.

- **The climbs behind a number (0357)**: a row's value opens the counted climbs and what each scored.
- **True top 100 (0379)**: the 500-climber cap is gone; every board is ranked on the server, and your standing comes with your row.

## 8. Known gaps
- `rank_breakdown()` copies `leaderboard()`'s counting rather than sharing it (a shared per-log helper would add a
  function call per log to the board query every Ranks open runs); a change to the scoring must change both.
  **`check:rank-breakdown` holds them equal** (2026-11-26): it reads the latest definition of each from
  `supabase/migrations/`, extracts 14 scoring rules from both and fails on any difference; it also fails when
  `RankBreakdown`'s sentences (HOW, TIER) state a constant the SQL no longer uses, and when the boards and types in
  0379's `metric` CTE are not `B`'s and `DISCS`' in `lib/Leaderboards.jsx`. `--selftest` proves each rule can fail.
- (The leftover `catches` board this list used to name was already gone from 0434's `leaderboard()`; 0568 leaves no
  server-only board, and `check:rank-breakdown` allows none.)
- The per-board VALUE mapping (`scored`'s CASE against each `B[...].val`) is not compared, only the board ids;
  the browser probes and the live 8 = 8 check cover the values.
- Grade conversions between systems are approximate by nature (theCrag and 8a.nu publish their own tables).
- **Onsight: an open Onsight tick can score nothing on the sheet** when an EARLIER private log of the same route exists,
  because an onsight counts only as your first log on a climb (`nth_on_route` over all your logs, the board's own rule).
  That tells a viewer an earlier log of that climb exists. Left as is on purpose (review of #4282): the board's NUMBER
  already reflects it, so the sheet reveals nothing the board and the climber's open logs did not.
- **0601's summary is not held by a static guard.** `check:rank-breakdown` compares the per-LOG scoring of the two functions;
  the summary's per-board aggregation (route best, distinct days and summits, Vert on recent sends, Onsight on All) copies
  `leaderboard()`'s and is held only by `probe-ranks-0568.mjs` section 9 and the live `probe-ranks-live-0568.mjs`. A change to
  `leaderboard()`'s aggregation must change 0601's too. 0601 also still declares an unused `salt`; drop it at the next rewrite.
- **0599 left dead branches** in `rank_breakdown()`: since `where c.visible`, the salted-key and masking `case` arms and
  the `hidden` column (always false) cannot run. Harmless; remove them the next time the function is rewritten, and do NOT
  relax the WHERE to bring hidden rows back -- 0596 and 0597 showed every hidden row can be tied to an open one.
- **FIXED in 0599/0601 — "How N points add up" over-counted for a climber who keeps SOME logs private** (found by the
  2026-12-09 probe review; there since `rank_breakdown` shipped in 0357, which salted hidden route and day keys per call). A hidden log's route and day keys are salted once per call, so it never
  grouped with a visible log of the same route or day: a route logged both openly and privately was listed twice (its own
  line, and inside "N more climbs they keep private"), Days showed one date twice, and Sends 1yr / Classics counted it twice.
  The board's NUMBER was always right. 0596 fixed the count by giving every log of a mixed route, day or summit ONE key;
  its review found that this LINKED private logs to open ones (the Days sheet printed "Nov 20 · Open Slab · and 1 kept
  private") and let an unbacked private log carry an open log's points. **0597 (owner, 2026-12-09: "never link private
  logs") replaced it**: a private log never shares a key with an open one. Open logs score as if alone; a private log of a
  route with an open send scores only what it adds over the open best (so an unbacked one scores 0) and is flagged
  `route_dup`, which Sends 1yr and Classic climbs skip; a private log on a date or at a summit an open log already counts
  comes back with no day_key / peak_key, which Days and Peaks skip. The lines add up exactly, and a viewer can infer only
  that some private log duplicates some open route or day -- never which, nor when. **0597's review found that still
  wasn't true** (the route_dup flag beside a hidden row's height, discipline and tier could be matched to the one open climb)
  **and that its all-time, all-discipline "already counted" tests made Sends 1yr, Peaks 1yr and a per-type Days sheet add up
  to LESS than the board. 0599 (2026-12-09) ends the approach: rank_breakdown() sends only the logs the viewer may read,
  and the private line is the row's number minus the visible lines** -- exact on every board and Climbing type by
  construction, and telling a viewer nothing the board's number did not. `probe-ranks-0568.mjs` section 9 holds it (no
  private row sent; each private line equals what the private logs really add: Send points 27.7, Sends 1yr 1 for an old
  open send and a recent private one, Peaks 1yr 1, Ice Days 1 for a mixed-discipline day, Days 3).
- A Peaks count is per summit AREA; two faces of one peak filed as two areas count twice. **Measured 2026-12-02, and left
  alone by the owner:** no mechanical rule tells the two apart from real separate summits — coordinates within 200 m merge
  distinct towers (454 pairs; East and West Partner Peak share one point), the nearest peak-typed ancestor merges real
  summits (Mount Index's North Peak, Dorado Needle), and all 146 same-name pairs are different mountains 2–1,100 km apart.
  Live, 2 climbers had 9 summit logs and none was double-counted. Only a curated link (an `areas.summit_of`) would be right.
