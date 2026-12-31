# Route quality control

How climber edits to route pages are held, checked, locked and flagged. Decided by the owner on
2026-10-15: route data is safety data, so accuracy comes before speed. 0325 (the same day) let an
empty field fill at once and two agreeing climbers change one; the owner withdrew it on 2026-10-28
(0382), so every edit waits for the owner again.

## 1. What it does today

- **The desk has a System map (owner, 2026-12-26; `review.html#system`, admin only).** Every part of the app on one chart in three columns (screens; app code and jobs; database and outside services) with the steps from code to live above it, and a line wherever one part needs another. A part where a problem STARTED is red, a part that only needs a broken part is amber (*Affected*), and tapping any part traces everything it needs and everything that needs it; the side panel lists both, what is tested about it and what devices reported in the last day. Above the chart: how many parts are working, each open problem with the steps of its fix (*Noticed, Cause found, Fix written, Reviewed, Checks, Live, Confirmed fixed*), **Approve and apply** on a fix that waits for the owner, **Read the fix**, **Take back** on one settled in the last day, **Pause the team**, and the manager's daily summary. The parts and lines are read off the code when the desk is built (`virtual:system-map`); the colours come from `lib/system-health.mjs` over what the agent team's manager wrote (`useSystemHealth`, refetched every minute). With no report from the manager in 20 minutes, or none ever, the page says so above everything and draws the parts untested: never a healthy chart from a failed or stale read. Opening a part also shows **How it works**: that part's page (`docs/system/<part id>.md`, written from the code, eight sections from what it does to where its code is), one section open at a time, fetched when the part is opened; while it loads the panel says so, and a failed load says so with *Try again*. Everything about the map, the tests and the team: [docs/codebase/system-map.md](../codebase/system-map.md).

- **Every field edit is held for review — on routes and, since 0319, on areas.** An area edit (About, Walk in, Walk-in time, Drive & park, Rock, Faces, Season; `lib/areaFields.js`) is a `contributions` row with `area_id` and no `route_id`; the same queue, approve/reject functions, notices and strikes apply. An approved AREA value is written to its `areas` column by `apply_approved_area_field` (there is no client overlay for area pages), and area rows get no confidence lock; since 0642 an approved ROUTE value is written to its `routes` column too (below), and the route page's overlay stays on top.
- **The desk prints an area value as the app does (2026-12-16).** `areaValueLabel(field, value)` in `lib/areaFields.js` runs the field's own `fmt`: a held Season reads *Apr–May* (it read *4, 5*), elevation *6,500 ft*, walk-in time *45 min*, a parking pin its coordinates and name. `review/ReviewDesk.jsx` (`rowVal`) and `review/DeskSections.jsx` (`showFor`) use it for display only; the Edit value box and what an approval writes keep the stored shape.
- **One sheet for every pencil on a route page (owner, 2026-12-16).** A climb's page shows facts that belong to its crag, wall or peak (season, facing, rock, the walk in, parking, elevation, the About text). Their pencils used to open the area page's editor: another title (*Suggest an edit*), a flat list of nine boxes, and none of the climb's fields. Now:
  - `SuggestFix` takes `area` (from `areaOfRoute(route)` in `lib/areaFields.js`, only when `cragAreaEditable(route)`) and `onSubmitArea`, and draws **`AreaFactsGroup`** (`lib/AreaSuggestFix.jsx`) after the climb's groups: heading *The crag: <name>* (or wall / peak), one line saying an edit shows on every climb there, then `AreaFieldRows` — the same folding rows as the climb's (label, value on file or *Not set yet*, chevron; opened: your waiting edit with **Take back**, the hint, *On the app now*, the input). A jump chip (*The crag*) sits with the group chips.
  - `RouteDetail.jsx`'s `areaFactEdit(k)` is `openFix("area_"+k)`; the rows carry `id="sf-section-area_<column>"`, so the sheet opens and scrolls there like any field. `seasonEdit`, the ASPECT & SUN pencil, the crag-wide `+ Season / Aspect / Rock` chips, the parking card and the crag map's pencil all go through it.
  - What is typed is validated by `areaEditsFrom()` (`lib/areaFields.js`, the one copy both sheets use) and sent as AREA edits (`area_id`, no `route_id`) through App's `submitAreaEdits`, in the same Submit as the climb's edits; the count on the button and the thanks screen include them, and a refused area send keeps the form open and names the crag.
  - The area page's own sheet (`AreaSuggestFix`) draws the same `AreaFactsGroup` in the same frame, title, footer and thanks screen, so the two cannot drift apart again.
  - **A refused crag value cannot hide, and a partly refused send is not re-sent (review, 2026-12-16).** A row whose value `areaEditsFrom` refuses stays open and reads *Needs fixing* (a problem holds the whole sheet's Submit, and a folded row showed nothing). App's `submitAreaEdits` answers `true` when every row was written, else `{ok:false, sent:[fields]}`: the written fields leave the form in both sheets, so a retry sends only what was refused. `scripts/oneoff/verify-area-edits-from.mjs` (43 checks, no database) holds the validation.
  - **Take back for area edits**: `withdrawAreaEdit` in `ClimbMatch.jsx` → `withdrawMyFieldEdit` (0611's function takes any of the caller's own waiting field rows).
  - **The row a pencil opens at is always listed.** `GROUPED` keeps a field that `fieldScope` drops when it is the sheet's `scrollTo`: the page draws some sections on data alone (a camp panel on any peak, a stored ways-in list or seasonal-hazard rows on a crag, the rack prompt on a Class 4 scramble, a ropework box), and those pencils opened the sheet at the top with no row for what was tapped. The rappel TABLE's pencil opens `rappelDetail`, not the one-line `rap` beside it.
  - **Does it reach the Review desk?** Yes, both kinds: each is a `contributions` row of kind `field`, status `pending`; `useFieldContributions` (`lib/db-moderation.js`) reads route and area rows in one query and `review/ReviewDesk.jsx` labels an area row *· area*. Approving writes the `routes` or `areas` column.
- **An edit sends back what it did not change (2026-12-25, `lib/editRows.js`, `check:edit-rows`).** An approved list
  replaces the column, so each row editor carries the stored keys it has no box for (a rappel's pull note, a way in's
  objective hazards, a camp's pin), waypoints open with their directions, and an untouched length, height or distance
  is sent as the exact stored number. Chip fields (hazards, objective hazards) open with what is on file picked, so a
  tap adds to the list; taking one off is a removal and asks why. Hazards, objective hazards, other names, variations
  (one per line), essentials, watch-outs and pro tips are sent as LISTS, so a comma inside an item no longer splits it
  and the database's removal check can count them. A pin with no coordinate is sent without `lat`/`lng`.
- **What counts as an edit** is `differs()` in `SuggestFix.tsx`: what would be sent is not what is on file. A pitch
  moved and moved back, or a chip that says what the page says, is not one. `fieldProblem()` names what would have been
  dropped or refused (a camp or way in with no name, half a coordinate, an Other-details line with no label, a permit
  link without https://) and holds Submit. Closing with something typed asks *Discard your edits?*.
- **Every route edit is held for the owner (0382).** A climber's edit on the route page's "Add or fix
  info" sheet is written to `contributions` (kind `field`) with status `pending` and shows nowhere
  until the owner approves it — an empty field and a second climber sending the same value make no
  difference. The sheet says "Sent for review — you’ll be told when it’s checked" and shows the
  climber's own pending value as "Awaiting review". Other climbers' pending suggestions are not
  shown on the page (there is no Agree button); they are the owner's to weigh. 0325 (2026-10-15 →
  2026-10-28) approved an empty-field edit or a two-climber match at insert; rows it approved then
  (review note *Added to an empty field* / *Agreed by 2 climbers*) stay live.
- **A climber can take back or replace their own waiting edit (0611, owner 2026-12-09).** In the edit sheet the
  *You suggested …* box carries **Take back** (`onWithdraw` → `withdrawEdit` in `ClimbMatch.jsx` →
  `withdrawMyFieldEdit` → the `withdraw_my_field_edit(id)` function): it deletes that one row, only while it is the
  caller's own, kind `field` and still `pending`. It is not a strike and sends no notice; a decided edit (approved or
  turned down) cannot be taken back, and the function says so. **Sending a new value for the same field replaces the
  waiting one**: trigger `trg_contribution_replaces_own_waiting` (AFTER INSERT) removes the same climber's other
  pending rows for that field of that route or area, so the desk holds one waiting row per climber per field. The
  sheet had said "Sending another value replaces it" since 0351 while both rows stayed in the queue. Other climbers'
  rows are never touched, so the desk's clustering of independent agreement is unchanged, and a climber still cannot
  DELETE a field row from the table directly. `scripts/oneoff/verify-0611-own-waiting-edit-pglite.mjs` (19 checks).
- **The sender sees that an edit is waiting, on the page (0611).** The page's VALUE does not change before review.
  A heading that names the field wears **Your edit is waiting** (`WaitingMark` in `lib/confidence.jsx`, rendered by
  `SL` and `CardHead` from `ConfidenceCtx.waiting`, which `_confCtxW` in `ClimbMatch.jsx` fills from the route's
  `_pendingEdits`); tapping it opens the edit sheet at that field. Most facts have no heading and an empty section
  is not drawn, so `RouteDetail.jsx` also prints one line above the facts card (*Your edit to this climb is waiting
  for review* / *N of your edits…*, `data-edits-waiting`) with a button that opens the sheet at the first of them.
  Nobody else sees either.
- **A locked field takes a held correction, with a reason (0641, owner 2026-12-09).** High used to mean "refuses
  every edit; flag it instead", and a flag carries a note but no value. The research ledger locks more fields with
  every batch, so a growing share of the catalog could only be flagged. Now:
  - `guard_field_contribution` accepts an edit to a high field when `contributions.reason` holds 10+ characters, and
    marks the row `challenges_lock` (the database's to set; a value sent by the client is overwritten). It is pending
    and private like every edit. Without a reason: *This detail is locked. Say why it is wrong (at least 10
    characters) to send a correction.*
  - **Name, discipline and rock style stay flag-only** (`ID_LOCKED` in `SuggestFix.tsx`, the same three in the
    guard): a rename or a re-filing changes the row itself, and discipline was locked on purpose (0406).
  - **Only the owner approves one.** `guard_contribution_status` refuses the approval (42501) from a reviewer and
    from the autopilot's account, as it does a removal. Either may turn one down.
  - **"The owner" means an admin who is not the autopilot's account**, and the rule is held where the change
    happens, not door by door (three independent reviews on 2026-12-09 each found another door; the autopilot's
    account is an ADMIN, and it renamed a locked route twice before this held):
    - *Approving.* `approve_field_contribution` (re-created in 0641) asks the lock once per call: a field that is
      locked now, or any marked row in the call, is the owner's. So an edit sent while the field was open and
      locked since is the owner's too. The row passed as `p_id` is stamped last, so the value the reviewer picked
      is the one every reader takes.
    - *Filing.* The autopilot's account is held to the climber's rule when it files an edit (it files one to fix
      a flag): refused on name, discipline and rock style, marked on any other locked field. **A flag on a locked
      detail is therefore left for the owner**, where the AI used to fix it when two sources agreed.
    - *Moving a lock.* `set_route_field_confidence` refuses the autopilot's account.
    - *Taking back.* A take-back puts the old value back, so it answers to the lock: what the owner approved,
      and any edit to a field locked now by something other than that approval's own lock (a hand lock, the
      research ledger, the computed rule), only the owner takes back.
    - *Deleting.* The DELETE policy on `contributions` reads `is_owner()` where it read `is_admin()`.
    - *Pins and track.* A trigger refuses the autopilot's account a change to `routes.waypoints` or `routes.gpx`
      (two admin functions write them directly), and DROPS any signed-in non-owner's write to the waypoints of a
      route whose waypoints are locked. That closes the base check-in (0547): three climbers checking in at one
      spot moved a locked Base pin through `apply_route_base_consensus`, and by repeating it walked the pin
      900 m. The check-in itself still lands, and since 0672 a confirmed spot more than 25 m from a locked pin is
      HELD for the owner on the desk's *Base check-ins* section instead of being dropped.
    - *Identity, and the owner's standing approval.* A non-owner never takes back an approved name, discipline or
      rock style, nor any approval on a field where an approval of the owner's still stands.
    - *When it was sent.* `created_at` is the database's for a climber's row; the replace rule and the daily cap
      read it.
    - *Who the autopilot is (0652).* `_is_review_bot` recognises the account by its ID (`review_bot_accounts`,
      seeded from the email and added to by `scripts/review-bot-setup.mjs`) as well as by its email, so it is still
      "not the owner" if its sign-in email is ever changed.
  - **The daily cap counts sends (0652).** Taking an edit back and replacing a waiting one both delete the row, so
    counting rows let one field be re-sent without limit. `contribution_sends` keeps one line per accepted field edit
    for two days (written by `guard_field_contribution`, no API access) and the cap reads the larger of the two
    counts. `scripts/oneoff/verify-0652-bot-by-id-and-send-cap-pglite.mjs` (12 checks).
  - **An approved edit outlives its author's account (owner, 2026-12-10).** `supabase/functions/delete-account/index.ts`
    used to delete every `contributions` row of the account, approved ones included, so for a field the page only
    overlays (waypoints, the rappel table, pitches, the rack, road, access) the approved value vanished from the
    page while the lock and the ledger still pointed at it. It now keeps approved `field` rows with `contributor`
    and `reason` set to null and deletes the rest (waiting and turned-down edits, photos, pairings, sun votes,
    proposals). The *Delete your account* page had said so since 2026-11-26 ("stays in the catalog without your
    name"); the Privacy Policy, the two confirmation texts and the data sheet now say it too, and `POLICY_VERSION`
    is `2026-12-10`. `verify-0643` section 15 runs the function's two statements. **The function is an edge
    function: it changes in production only when it is deployed** (`supabase functions deploy delete-account`).
  - **Turning one down is not a strike unless the reviewer says so.** `reject_field_contribution`'s `p_strike` now
    defaults to unset: an ordinary edit still strikes, a marked one does not. On the desk the tick is inverted for
    these rows (*Reckless — count it as a strike*), the row says *This corrects a locked detail*, and it is left out
    of *Approve all the AI confirmed*. The climber's notice says *This is not a strike* whenever none was counted.
  - **The edit sheet opens locked rows** (`_isLocked`, `_locked`): a note says the detail is locked, the field's
    normal input takes the value, the *Why* box at the bottom becomes required, and **Flag it** opens the flag sheet
    for a climber with no value to give. The pencil on a locked field opens the sheet at that row (`openFix`); only
    the three identity fields still go straight to the flag sheet.
  - **The autopilot** (`decide()`): for a marked edit it acts in one case, two sources supporting the page exactly
    as it is (turned down, no strike). Everything else is *Needs you*. `review-queue-export.mjs` carries
    `challenges_lock`, and reads without it while the column does not exist yet.
  - **An approval overturns the research record (0642 + 0643).** 0642 writes the approved value into its `routes`
    column; 0643 then rewrites the ledger's row for that column (value, method `owner`, still locked, the old value
    and its sources kept as history), or marks a locked row `disputed` when the field is overlay-only. Taking the
    approval back restores the row and the column. The mechanics are in
    [research-ledger.md](../codebase/research-ledger.md); `scripts/oneoff/verify-0643-ledger-overturn-pglite.mjs`
    (46 checks). 0641, 0642 and 0643 go live together.
  - `scripts/oneoff/verify-0641-locked-field-challenge-pglite.mjs` (57 checks); the autopilot's `--selftest` (35).
- **A removal always waits for the owner (0351, owner note 2026-10-22: "people shouldn't be able to
  delete waypoints when editing").** An edit *removes something* when the page holds a value and the
  edit is empty, or both are lists and the edit has fewer rows, or fewer rows with a map pin
  (`_edit_removes`, against `route_field_page_value`: the latest approved edit, else the column).
  Like every edit it stays `pending`; it also carries `review_note` `REMOVAL_NOTE` (stamped by
  `contribution_consensus`, which since 0382 does nothing else; the constant is in `lib/db.js`). The edit sheet (`SuggestFix`, `editRemoves` / `REMOVABLE_LISTS` — waypoints,
  pitches, rappel stations, camps, ways in, climbing sections, hazards) says so before sending and
  **requires a reason** (≥10 characters), sent as `contributions.reason`; the toast and the climber's
  own waiting line say a removal waits for ClimbMatch. The owner's queue marks the
  card *Removes something from the page* in red above the struck-through rows and shows each
  climber's *Why*. A reckless removal the owner turns down is a strike like any other (3 →
  restricted, 5 → banned). Modelled on theCrag (no delete of a referenced route; merge instead),
  Mountain Project (deletions go to the regional admin) and OpenStreetMap's OSMCha (mass deletions
  flagged for review).
- **...and a removal is re-checked when it is APPROVED, against the page as it is then (0553,
  2026-11-26).** 0351 asks once, at send time, so an edit sent as an addition (3 waypoints onto a page of 2)
  becomes a silent removal if the page gains rows before it is approved (approving it then replaces 4 with 3).
  The desk's red banner (`review/ReviewDesk.jsx`) and the autopilot's export (`scripts/review-queue-export.mjs`,
  so `decide()` leaves it to the owner) re-ask `editRemoves` (`lib/editRemoves.js`, the JS copy of
  `_edit_removes`) against the page now, and `guard_contribution_status` refuses the approval (42501) unless
  the approver is an admin who is not `review-bot@climbmatch.app` (`_is_review_bot`) — so neither a
  0530 reviewer nor the autopilot can approve a removal; the owner still can. `check:edit-removes` holds
  the cases and the wiring.
- **Approved edits reach the page**, as the owner applied them (`applied_value` when the owner
  adjusted the value, else `value`), through the same client-side overlay the page always used.
  An approved field becomes **high confidence**. A `grade` approval also writes `routes.grade`
  (rewritten `apply_agreed_grade`; since 0642 on alpine — YDS, Class, WI, M, aid — and mountaineering —
  Class, or a snow step such as *Mod. Snow*, whose text alone is written — as well as the crag disciplines).
- **An approved route edit is WRITTEN into its routes column (0642)**, as an approved area edit always was
  (`apply_approved_area_field`). Until 0642 only the grade was: every other approval lived in the page's
  overlay alone, so the area lists and their thin row, the Route finder, search, the summit briefing and a
  state downloaded for offline use kept the old value. `apply_approved_route_field`, fired by
  `trg_contribution_applies_approved_route_field`, writes the latest approved value through
  `_route_field_to_column` (the overlay's own conversions: length feet → `length_m`, gain and loss metres →
  `gain_ft` / `loss_ft`, distance km, comma lists → `hazards` / `obj_haz` / `alt_names`, one-per-line lists →
  `what_to_bring` / `watch_out` / `pro_tips`, "Label: value" lines → `extra_facts`) and `_write_route_column`
  (one typed write; a value the column refuses — a CHECK, the duplicate-name trigger — is skipped with a
  warning, the approval stands and the overlay still shows it). `_route_field_column` is the list of fields
  written: the text facts and prose (name, FA/FFA/FWA, rock, aspect, season, protection, aid / rock / ice /
  alpine grade, commitment, crux, face, rope type and note, ascender, landing, start, location, anchor, fixed
  gear, rock quality, wet, rappels and their note, trip shape, permits, comms, approach, descent, description,
  beta, when to go, sun, glacier travel, snow in season, off the snow from), the numbers (pitches, angle, pads,
  bolts, alpine draws, high point, length, gain, loss, distance) and the lists above.
  **Left overlay-only, on purpose:** `grade` (its own applier), `discipline` / `rockStyle` (locked, 0406, and
  they drive the disciplines list and the grade scale), the counted rack (`rack`, `gear`, `rackItems`,
  `draws`, `screws` — the sheet sends rows inside `rack` and counts the overlay merges into `rack_items`),
  `ropeLen` (a pick-two of labels, not one integer), `variations` (the column holds objects with detail; the
  sheet edits names), `style` (no form offers it), `road` / `access` (partial objects the overlay merges),
  the structured objects (`timing`, `approachLogistics`, `climate`, `seasonalHazards`, `crowds`,
  `partnerRequirements`, `seasonalGuidance`, `emergency`), the structured lists (`waypoints`, `pitchDetail`,
  `rappelDetail`, `bivy`, `approachVariants`, `climbingRoute` — the client normalises them and the research
  ledger pins them), `itinerary` (day by day or nothing, checked in JS), `gpxPts` (a recorded track with its
  `elev_pts`), and `condWindow` / `permitUrl` / `topo` (no column). The overlay still applies on top; it
  replaces rather than adds, so a written value is not applied twice. Approving or taking back refreshes the
  stored-row readers (`routeColumnReaders`) and announces the area lists to the owner's other tabs.
  **Approvals made before 0642 were not backfilled** (a bulk production write waits for the owner): they stay
  overlay-only until `apply_approved_route_field(route, field)` is run for each. `enrich-approach-rappel-bivy.mjs`
  refuses to change a column holding an approved climber fix.
  Verified in PGlite by `scripts/oneoff/verify-0642-approved-route-edits-pglite.mjs`.
- **Every field has a confidence level** — high / medium / low — computed from the route row
  (`route_field_level`) unless the owner set it by hand (`route_field_confidence`). **High = locked**:
  until 0641 the database refused every edit to it; since 0641 it takes a held correction with a reason (above),
  except name, discipline and rock style, which are flag-only.
  **A research lock needs something to lock (0665, owner 2026-12-17):** a mirrored ledger row (0437) on an
  EMPTY field reads Low and stays editable, and a lock from ONE source (`research: single-source`) reads
  Medium rather than High · locked. Only the owner's hand-set levels beat emptiness.
  Identity fields, crag-discipline grades and guidebook-verified fields start high; empty fields,
  inferred gear and auto-written prose start low; everything else medium. **Discipline is high once
  it is on file** (0406, owner 2026-11-05: "locked and not allowed to be edited; they can only flag it
  for review") — `discipline` and `rockStyle` answer high on every route that holds one, so no climber
  edit to them is accepted; an EMPTY discipline takes the ordinary empty → low branch and can be
  filled in ("when there's no information they should be able to edit it"), and the owner's
  approval of that edit locks it. The owner's hand-set level still wins. Until 0406 discipline stayed
  medium on scrambling / mountaineering / alpine / trad routes (the owner's stated ambiguity).
- **Rejection is a strike.** The owner rejects with a reason (≥10 characters); the climber is
  told the reason. Strikes drive `contribution_standing`: 1 → warned, 3 → restricted for 90 days
  (no field edits; flags still allowed), 5 → banned from contributing (no edits, no flags). A
  restricted or banned climber can appeal (`file_appeal` kind `contributing`); a reversal resets
  the standing. Flags by other climbers never count as strikes.
- **Flags.** A climber can file "this looks wrong" on a section without the right value
  (`route_flags`, one open flag per reporter per target, ≤5 a day). An open flag drops a
  medium field to low until the owner marks it fixed or dismissed; it never lowers a high field.
  **A flag is for the whole section it sits on** (0704, owner note 2026-12-30: the flag in TECHNICAL STATS filed
  *Flag Grade*). One flag on each facts card's heading (TECHNICAL STATS, ROUTE FACTS, PROBLEM FACTS, THE OUTING,
  THE CLIMB) and each crag facts section (WHERE IT STARTS, GEAR & SAFETY, ROCK & DRYING) covers everything the card
  prints, and the sheet lists it: *This flag covers the whole section: Composite grade, Total ascent, Rock…*. The
  grade keeps its level chip and has no flag of its own. A heading over several details (RAPPELS, RACK, ACCESS &
  REGULATIONS, KNOWN HAZARDS…; `SECTION_FIELDS` in `lib/confidence.jsx`) covers them all too. The row stores
  `section` (the heading) and `fields` (the details); each covered field that is medium reads low while it is open.
  The Review desk and the nightly checker show the section's name and every value in it. A section flag is never
  fixed by the AI alone, because no one value fixes a section: it waits for the owner.
  **The flag is in ONE PLACE on every heading** (owner note 2026-12-30: "Flag location needs to be consistent"): the
  last thing on the heading's row, flush with its right edge, after Edit, level with the title. It used to follow the
  title or the level, so on one page it sat anywhere from 79 to 319 px from the edge, and before Edit on the crag
  facts sections. `HeadFlag` draws it; `SL` and `CardHead` place it, and take the heading's Edit as `action`. A
  `SectionFlag` goes last inside `action`. The level stays beside the title. ASPECT & SUN, SEASON and WHAT IT TAKES
  had an Edit and no flag, because their headings did not match `HEAD_KEYS`; they have one now.
  **Flag is available on EVERY level and on every mapped section** (owner note 2026-12-17: "only a locked
  one can be flagged — is that true?" It was not; the help text implied it). A section with no level yet
  still gets a bare Flag, and the chip tooltips and legend say so.
- **Rate limit.** 20 field edits a day per account, 5 for accounts under 7 days old.
- **A waiting or turned-down edit is private (0530, owner 2026-11-24 after the quality-control audit).** `contributions`
  is readable only where it is live (status approved, or a photo, pairing or sun vote, which are live when sent), by
  its sender, or by a reviewer. Until 0530 the policy was `using (true)`: anyone, signed out included, could read every
  pending and rejected edit through the API, with who sent it, their reason and the owner's turn-down reason.
- **A value is checked when it is sent (0530, `_field_value_problem`, run by `guard_field_contribution`)**, so the
  climber hears at once and the owner never sees junk. Numbers, in the units the edit sheet sends (`CANON`: feet for
  length and high point, metres for gain and loss, km): high point -300 to 20,400 ft, length 1 to 15,000 ft, gain and
  loss 0 to 6,500 m, distance 0 to 300 km, angle 0 to 180°, pitches 1 to 200, and caps on draws, screws, bolts, pads
  and walk-in minutes. A grade must be under 30 characters and shaped like a grade (every picker grade passes, and so
  does every grade the live catalog held on 2026-11-24 except five sentence-length ones). A pin must be a real
  coordinate within 40 km of the route (or the area, for a parking pin). Route text may not carry a link or an email
  address (contact fields such as Permits, Access, Emergency, the road and trailhead keep them; Permit link must
  start https://). Every field edit and every proposed climb or area is run past the screening word list that
  comments and posts get (`screening_match`, 0265). A refusal is the sentence the climber sees.
- **A flag note needs 5 characters** in the database too (0530); it was only the form's rule.
- **An approval can be taken back (0530, `withdraw_approval`).** The row becomes rejected with *Approval taken back:
  <reason>*, no strike; the page falls back to the previous approved edit or the column; the *Approved by ClimbMatch*
  lock is dropped when nothing approved is left; the climber gets a `contribution_withdrawn` notice. A grade and an
  area value are written to their table, so each approval now records the page's earlier value in
  `contributions.prior_value` (trigger `trg_contribution_prior_value`); undoing one restores it. An approval made
  before 0530 has no recorded value, and undoing a grade or area one says to use Edit value instead.
  A field written to its routes column (0642) also records the COLUMN's own earlier value in
  `contributions.prior_column` (carried forward from the previous approval when the column held that
  approval's write). Taking an approval back re-writes the latest edit still approved, or, with none left,
  puts `prior_column` back — only while the column still holds what this approval wrote, so a later write by
  anyone else is not undone. An approval from before 0642 never wrote the column, so nothing is put back.
- **Reviewers (0530).** `profiles.is_reviewer`, granted only by an admin (`set_reviewer`; `prevent_self_admin` now
  guards both flags), and `can_review(uid)`. A reviewer opens the Review desk (Edits and History only), approves,
  turns down and takes back FIELD edits and resolves flags. Standing, bans, locks, appeals, wall orders, proposals
  and the worklist stay admin-only.
- **Notices.** Approvals, rejections (with the reason), warnings, standing changes and flag
  outcomes land in `user_notices` and appear in the bell panel; dismissing one marks it read.
- **Your contributions** (Menu → Profile) shows each edit as Awaiting review / Added — live /
  Not applied with the owner's reason.

- **The owner's Review desk** (`review.html` → `review/ReviewDesk.jsx`, owner decision 2026-11-14): its
  OWN page, not linked from the app, admin only. One table holds every held field edit AND every open flag:
  type, route, field, the page's current value, what the climber says, the nightly AI checker's verdict
  (`review_ai_verdicts`, 0436: agree / disagree / partly / unsure at 2-source / 1-source / none) and the
  value it thinks is right; filter by type, verdict, state and field, sort by any column, and click a row
  for the full values, the AI's reasoning and quoted sources. Edits: Approve, Use AI value, Edit value,
  Turn down (reason ≥10 chars, strike unless "honest mistake"), Keep page value &amp; lock. Flags: Use AI
  value / Enter value (files the value as the owner's own edit — admins pass the lock, 0308 — approves
  it, and marks the flag fixed), Fixed it, No change needed, with a note to the reporter. "Approve all the
  AI confirmed (2-source)" approves, after a confirm, every edit the AI agreed with at 2-source that does
  not remove anything. Identical edits still cluster through `sameEditValue`. Every action is the same
  is_admin()-checked RPC the old Menu queues called; the AI only advises.
  A **suggested wall order** (kind `wall_order`, 0485) is a third row type, *Order*: the wall as listed now beside the climber's
  left-to-right line; *Use this order* / *Keep current order* call `resolveWallOrder`; the optional note is a reason, sent only when the current order is kept. The AI
  checker does not look at these, and they are not counted as "not yet checked". The first tab's count is held edits + open flags +
  suggested wall orders (`useAdminQueueCounts().edits`), so one waiting is seen from any section; none of it badges the app's Menu.
  See `docs/features/maps-and-area-browser.md`.
  **Two more sections** sit beside that table, switched by tabs at the top (owner, 2026-11-23, off the Menu):
  *Trails & GPS tracks* (`GpsSubmissionQueue`, 0397; `review.html#trails`) and *Accessibility reports*
  (`AccessibilityReportQueue`, 0343/0354; `review.html#access`). *Data requests* (`DataRequestQueue`, 0685; `review.html#datarequests`) sits beside it. Each is the same component the Menu tile
  used to open, so the review calls are unchanged; each tab shows its waiting count from `useAdminQueueCounts`,
  which no longer counts these two into the Menu button's badge. "Open" on a track opens the route in the app in a new tab.
  *Wrong place claims* (`AreaPlacementQueue`, 0372; `review.html#placements`) and *Feedback & ratings* (`AppFeedbackQueue`, 0365;
  `review.html#feedback`, counted by open notes) followed on 2026-11-25, the last of the Menu's admin Review tiles: the app's Menu
  has no Review section, no review sheet and no count on its button any more (owner: "remove since we created the admin page").
- **Area warnings on the desk (0662, `review.html#warnings`, admin only)**: a climber's time-limited access or hazard warning
  on an area is LIVE from the moment it is sent (owner, 2026-12-09), so the *Area warnings* section (`AreaWarningQueue` in
  `lib/RouteProposals.jsx`) is a review, not a gate: each card shows the area, the kind, the text, the dates and who raised it
  (the desk is the one place that does), with *Keep* (`approved`) and *Take down* (`rejected`, gone from every page at once)
  through `resolve_area_warning`; the climber is told either way. Counted in `useAdminQueueCounts().warnings`. Warnings are
  NOT in the nightly AI export (`scripts/review-queue-export.mjs` reads `field`, `new_route` and `new_area` only) or the
  autopilot: whether the AI should judge them is left to the owner.
- **Safety desk: saved replies, a spot-check of the AI, and j / k (owner 2026-12-26)**: *Suspend…* and *Ban…* offer
  saved replies (`SAFETY_REPLIES` in `lib/safetyRules.js`) that fill what the person is shown; the box stays
  editable, and no reply names or quotes the reporter. *Closed* says, for each report the AI had read, whether it
  had suggested the same or otherwise (`Suggested`, `aiDiffers`: "acted" = closed as actioned; the AI "would have
  acted" when it suggested removing or hiding content or touching the account, a rough match), counts the matches,
  and can show only where it differed. j and k step through the report cards, as in the edits table. No new table.
  The reporter still sees only that it was reviewed.
- **The AI suggests on a safety report; it never decides (0693, owner 2026-12-26)**: each open report in
  *Waiting* carries an *AI suggestion — you decide* box (`Suggestion` in `review/SafetySection.jsx`,
  `useSafetySuggestions`): a summary, the rule it thinks applies, what it would do with the content and the account,
  and why; a red line when it reads the report as urgent. `scripts/review-autopilot.mjs` writes one row per report to
  `safety_ai_suggestions` (admin read, service-key write) at the start of each hourly run (`--safety-limit`, default
  10; `--no-safety`). The model is given NO tools (no web, no files) and only what the report holds: the kind of
  thing, the reason, the reporter's note and the server's copy of the reported TEXT — no names, ids or images
  (`scripts/lib/safety-ai.mjs` `safetyPrompt`). A report that may concern a child or sexual content is NEVER sent
  (`neverSend`; the desk's written rule), and its card says it is the owner's alone. Nothing reads the table to act:
  content and accounts change only through the desk's own buttons. The written rules moved to `lib/safetyRules.js`,
  one copy for the desk's *How to decide* and the prompt. The Privacy Policy discloses it (`POLICY_VERSION`
  2026-12-26, so every account is asked once to accept). An unreported message is never read by anyone or anything
  but the prohibited-terms check.
  Tried on 22 made-up reports of every kind before it went live (`scripts/oneoff/try-safety-suggestions.mjs`, real
  model, no database). The first run sent a report saying "she is 15": an AGE under 18, however written, now holds
  a report back, as do son / daughter / girl / boy and school words, while a grade or a measure does not. It also
  taught the prompt that *urgent* means a person in the report may come to harm soon (not bad advice), that *hide*
  is for content that could hurt someone while a fact is checked (else *keep*), that a profile cannot be hidden,
  and that an unverifiable claim gets the reversible step first. A person who may harm themselves is a person in
  crisis: call emergency services, no suspension or ban (now a written rule too).
  Then a wider set of 65 (`scripts/oneoff/safety-examples.json`, run with `--file`): 56 inside what a careful
  moderator would accept on the first pass, and the real misses fixed (several reports about one climber make a
  repeat likely; something in person that is already over is asked about, not suspended). The written rules
  (`lib/safetyRules.js`) grew from what comparable apps publish: how to weigh a report, following and turning up,
  told-to-stop as the harassment test, honest advertising apart from scams, verify before banning for
  impersonation, things that happened in person, closed areas and stolen gear. `neverSend` matches whole words.
  **App Store (Apple 5.1.2(i): disclose sharing with a third-party AI and get explicit permission)**: the Privacy
  Policy names the service and its provider; the notice that asks an existing account to accept the new version
  says what changed (`POLICY_CHANGE_NOTE` in `lib/policy.js`, `PolicyUpdateNotice`); and the report sheet says an
  AI service may read the report's text before it is sent (`lib/ReportContentSheet.jsx`).
- **Safety reports on the desk (2026-11-26, `review.html#safety`, `review/SafetySection.jsx`, admin only)**: the owner
  asked for reports to be "pushed to my admin dashboard". The in-app queues #2727 removed come back here, not in the app:
  *Waiting* (`useSafetyReports`: `user_reports` open/reviewing, severe reasons first then oldest, red from 20 h, the
  server's copy of what was reported, images blurred until opened, how many reports name the person and their standing),
  *Reported photos* (`usePhotoReports`, `content_reports`), *Appeals* (`useSafetyAppeals`, every kind but `contributing`,
  which stays in *Appeals*), *Closed*, and *How to decide* (the written enforcement rules, NCMEC procedure included).
  Buttons: `moderateContent` (remove / hide / keep), `reviewUserReport`, `setAccountStanding` (suspend 1-365 days / ban,
  optionally removing everything they posted / reinstate), `takeDownReportedPhoto`, `dismissPhotoReport`, `decideAppeal`.
  A suspended or banned account can add nothing new and edit nothing that other climbers see (0264, 0675); it can still
  read, report, delete its own things (a comment with replies is emptied, not deleted, and 0696 lets that one edit
  through), hand over a crew or group and keep its private settings. The functions the app
  calls refuse it too (0676). `check:rls` holds every table and function to that.
  `useAdminQueueCounts` counts them as `safety` (+ `safetyOldestAt`). **0551** puts a `safety_report` notice in every
  admin's bell for each new report, reported photo or appeal; its link `{desk}` opens `review.html#<desk>` (`goSpecial`).
  The audit and store checklist: [docs/APP-STORE-READINESS-AUDIT.md](../APP-STORE-READINESS-AUDIT.md).
- **The nightly AI checker**: `scripts/review-queue-export.mjs` (service key, read-only) lists items with
  no verdict or whose content changed since (`item_hash`); `.claude/workflows/review-flags-nightly.js`
  researches each (open web only; no AllTrails/Gaia/CalTopo/Strava/Wikiloc/Peakbagger/Mountain Project)
  and a separate skeptic re-opens every cited source; `scripts/review-verdicts-write.mjs` validates
  (2-source = two different sites, or one .gov/.us/.gc.ca page) and upserts. Writes NOTHING if any row
  is malformed.
- **The review autopilot** (owner 2026-11-25: "ai will automatically check that feedback and accept and decline …
  if you can't find the information online, flag it on the admin page and I will review it myself"; migration 0534):
  `scripts/review-autopilot.mjs` researches what is due (the same export, then `claude -p` twice per item, a
  researcher and a skeptic, with only WebSearch/WebFetch allowed and the verdict JSON schema), stores the verdicts
  through `review-verdicts-write.mjs`, and then ACTS on every verdict two independent sources settle, signed in as
  the AI reviewer account (`review-bot@climbmatch.app`, "ClimbMatch AI review", made once by
  `scripts/review-bot-setup.mjs`, hidden from partner search). It calls the same RPCs as the desk's buttons, so
  each decision is a History row with *Take back*. The rules are `decide()` in `scripts/lib/review-ai.mjs`
  (`--selftest` proves all 26 branches plus the source ledger):
    - an edit two sources confirm is approved (with the sources' exact value when it differs); an edit they
      contradict is turned down, NEVER as a strike, or, when the page is also wrong, approved with their value;
    - a flag is fixed with the sources' value (filed as the AI reviewer's own edit, approved, flag marked fixed)
      or closed as "no change needed" when the sources match the page;
    - a proposed climb or area the sources confirm is approved unless `catalog_find_route` / `catalog_find_area`
      returns a possible duplicate. One the AI cannot confirm is NEVER turned down by it (a climb missing from the
      web is not evidence it does not exist; small crags are often unpublished): it goes to the owner;
    - a value the AI would write is checked first: no links, a grade must parse (`gradeNumFor`), coordinates on
      the map; a failure goes to the owner;
    - a verdict is acted on only while it matches the item's CURRENT content, page value included (`item_hash`
      covers the climber's value, the clustered ids and the page value); a new verdict clears the old decision,
      and a timeout or server error is retried next run rather than recorded;
    - EVERYTHING ELSE stays for the owner with `review_ai_verdicts.auto_action = 'needs_owner'` and a sentence in
      `auto_note`: one source or none ("The AI could not find this online"), unsure, an edit that removes
      something, a possible duplicate, partly-right proposals, a value whose shape does not fit the field, a flag
      about the whole route, or a database refusal. The desk shows these as an amber **Needs you** chip, a
      *N need you* button that filters to them, the filter option *Needs you*, and *Left for you: …* in the row;
      proposal cards say *Needs you: …*.
  Wall orders, wrong-place claims, trails, accessibility reports and app feedback are not web-checkable facts
  (a line on a map, an area move, a bug report) and stay with the owner. The climber's note is DATA in the prompt;
  the model returns a verdict and nothing else, and only `decide()` turns that into an action.
  **The desk opens on a workflow** (owner, 2026-12-26: "I want to make a good workflow"). For an admin the first
  tab is *Needs you* (`DeskHome` in `review/ReviewDesk.jsx`): the queues in the order to work them, each a numbered
  step with what is waiting and one button into it, already filtered. Safety first (with how long the oldest has
  waited), then *Manual research*, *The AI could not settle these*, *Confirmed by two sources*, the remaining edits,
  proposals, and the other queues; a *Start* button opens the first. What the AI is still working on (not checked
  yet, in line for deeper research) is shown apart as nothing to do yet, and queues with nothing waiting are listed
  as *Clear*. A failed count says so and never reads as nothing waiting. In the edits table each row now shows the
  AI's phase (*Deeper research next*, *Manual research*, *Needs you*) and links the first two sources it found, and
  the AI filter gained *Manual research*, *Deeper research next* and *Confirmed by two sources, ready to approve*.
  A reviewer who is not an admin still opens on the edits table. Rendered by
  `scripts/oneoff/probe-review-desk-home.mjs` (needs both builds in one folder).
  **One source goes to a second phase, not to the owner** (owner, 2026-12-26: "if there's only 1 source, don't
  remove it. Add it to another phase where deeper research is conducted"). A 1-source verdict decides nothing and
  is not marked *Needs you*: `decide()` answers `deeper` (recorded nowhere) and the desk shows *Deeper research
  next*. Each run's phase 2 takes up to 5 such items, oldest check first (`--deep-limit`, `--no-deep`), asks a
  stronger model (`--deep-model`, default opus) to find a second independent source in a wider list of places
  (`deepPrompt`: land-manager pages and PDFs, publishers and clubs, regional sites and trip reports, place-name
  records, other spellings, neighbouring climbs), and has the skeptic re-open what it cites. Two sources: decided
  like any other. Still one: the FIRST verdict is kept, its `model` stamped `deep` (`isDeep`), and only then does it
  reach the third phase, MANUAL research: *Needs you*, with "Still only one source after deeper research. This one
  needs manual research…" (owner, same day). A deep pass that returned no answer is tried again next run. An item
  marked *Needs you* on one source before this existed is taken back out and given its deeper pass. Nothing found
  at all (`none` / unsure) still goes straight to the owner.
  **Schedule:** `scripts/review-autopilot.plist` (launchd, hourly) runs `scripts/review-autopilot-cron.sh` from
  `origin/main`, in its own worktree `~/dev/climbmatch-review-autopilot`; it takes a dbslot and spaces writes a
  second apart. Without the AI reviewer account it still marks *Needs you* and acts on nothing.
- **Contributor standing** moved off the Menu on 2026-11-24, to the bottom of the Review desk's *Climbers* section
  (`ContributorStandingQueue` in `lib/RouteQualityQueues.jsx`): reset, warn, restrict 90 days, ban, each with a reason.
- **The data team and its dashboard (2026-12-26, `review/DataTeamSection.jsx`, `review.html#datateam`, admin only)**:
  a team of agents researches and fills blank route and area fields and re-checks live ones
  ([data-team.md](../codebase/data-team.md): the roles, the steps, what a fact is worth, the copy check). The desk
  section is its activity log and has no buttons: the week's totals (batches finished, facts found, how many held
  up when checked, fields published, locked, left blank, needing the owner), where each batch of
  the last three days is waiting, the publishers the confirmed facts rest on with each one's share, the research
  log's totals (*Already looked at*), the newest 40 finished steps, the newest lessons, and *Needs you*: values
  where publishers disagree with each other or with the page, and live texts the live editor found contradicting
  their page. The team never changes a stored fact, so the owner settles those on the climb itself. It reads `data_team_activity` (0695) through `useDataTeamActivity`
  (`lib/db-admin.js`); a missing table says so in words, and a failed read never reads as "nothing done".
- **The Review desk's other sections (2026-11-24, `review/DeskSections.jsx`)**: a health strip (oldest waiting item,
  median time to decide over 30 days, when the AI check last ran, app errors in the last 24 h (climbers' devices only; a development build's reports are left out), whether the live site
  serves the newest `main` via GitHub's public API; a part that cannot be read says so, never zero). *History*: every
  `moderation_actions` row, filterable, with *Take back…* on an approval still live. *Climbers*: everyone who has
  sent an edit, flag, climb or area, with counts, approval rate and standing; a drawer lists everything one climber
  sent, and an admin can make them a reviewer. *Appeals*: kind `contributing` appeals, Reverse or Keep
  (`decide_appeal`). *Locks*: the hand-set levels in `route_field_confidence`, searchable, with Unlock (back to the
  computed level). *Worklist*: `review_worklist`, the data audits' findings, Done / Ignore / Reopen, filled by
  `node scripts/review-worklist-load.mjs` (built-in impossible-numbers finder, plus `audit:expiring-closures` (its
  expired tier only: the other 965 WA candidates on 2026-11-24 may age but are not wrong today),
  `audit:prose-length` and `audit:partner-grade`; a re-run closes what it no longer finds and reopens what comes back).
  *From trip reports* (`review/ReportLeadsSection.jsx`, `review.html#reportleads`, owner 2026-12-25): what climbers
  reported that the climb's page does not hold at all, worked out in the owner's browser by `lib/reportLeads.js` from
  the newest 1,000 PUBLIC reports (`usePublicReportsForLeads`; a private report is never read): a camp the camp list
  lacks, rappels from 2+ parties where the page has no rappel text, a logged day-by-day plan where the page has none,
  gear notes where the page has no gear, a hazard chip from 2+ parties where the page lists none, a full write-up where
  the page has no approach or descent. Two partners logging one day are one party. A lead carries no sentence a
  climber wrote and writes nothing: the owner opens the climb and edits the page. It clears itself once the page has
  the fact. Done / Ignore, with an optional note, are remembered in `review_worklist` (audit `trip-reports`)
  through the admin-only `file_worklist_item` (0692), so a lead the owner settled stays settled.
  Inside an expanded edit: a word-level diff of the page's text against the climber's, and every edit the field has
  ever had. Keys on the table: j / k next and previous, a approve, r turn down, Escape close.
- **The climber's standing on the edit sheet** (`ContributionStandingNotice` in `lib/SafetyNotices.jsx`):
  warned / restricted-until / banned with the reason and an Appeal button (kind `contributing`).

- **The level on the page** (`lib/confidence.jsx`): App provides `ConfidenceCtx` ({levels, routeId,
  onFlag}) around `RouteDetail`; the shared heading components `SL` (core) and `CardHead` (`src/components/CardHead.tsx`) map their
  text to a form key through `headKey` / `HEAD_KEYS` and render `ConfChip` (High / Med. /
  Low) beside the title and `HeadFlag` (the ⚑ button) at the right end of the row — headings, plus the grade's own chip, level only, beside *Composite Grade* in
  `TechStats`, whose cards carry `SectionFlag` on the heading). No legend line explains the levels (owner removed it 2026-11-11). The
  page carries the chips alone. Every pencil on the page goes through `openFix` in `RouteDetail.jsx`: a HIGH
  field's pencil opens the flag sheet instead of the editor. **A pencil that covers several fields is
  not one field's pencil** (owner, 2026-11-11): the ROUTE FACTS / TECHNICAL STATS card pencil
  (`factsPencilKey`) and each crag facts section's pencil (`CragFactSection`) open at the field
  `firstEditable` (`lib/firstEditable.js`) picks — an empty (low) field first, then a medium one — and
  reach the flag sheet only when every field they cover is locked. Before this the card pencil was
  `openFix("grade")`, and a crag route's grade is always HIGH (0406), so the card opened the flag sheet
  on every crag route while its Location and Pitches read "Not on file yet". For the same reason
  "ROUTE FACTS" and "TECHNICAL STATS" are not in `HEAD_KEYS`: the card heading wore the grade's
  "High · locked". `check:facts-pencil-open` holds both. In `SuggestFix` each field row shows its
  chip (no ⚑ Flag button there, owner 2026-10-15) and a HIGH row cannot be opened. The sheet's
  **Discipline card** is the one exception: since 2026-11-05, on a route with a discipline on file it
  is not a chip picker but the route's own discipline, a High · locked chip and a *Flag it* button
  (through `openFlag`, field `discipline`) — discipline has no pencil or heading chip on the page, so
  without that button a climber could not flag it at all. Only a route with NO discipline keeps the
  chip picker (`discLocked` false), and only then does the sheet send a `discipline` / `rockStyle` edit. `discLocked` follows the page’s confidence level (so the owner’s hand-set level unlocks the card like any field), falls back to "a discipline is on file" when no level has loaded, and is never set for an admin — the database lets admins through the lock, and an admin is the only one who can correct a filed discipline. A climber’s pending discipline suggestion shows as *Awaiting review* with the picker hidden.
- **Trad vs alpine** (owner, 0197: "Trad only applies to climbs at a crag"; 2026-11-11: "yes crag for trad is just a short
  approach"). Trad means a crag day: about an hour or less on foot, and the party comes back to the base, however tall
  the wall (valley and canyon walls, desert towers, roadside formations high on a mountain). Alpine means a mountain
  setting plus a summit or ridge-crest finish, a long backcountry approach, or snow or glacier travel. A commitment grade
  or a long route alone is not alpine. Migration 0413 (#3242) moved 306 trad routes to alpine under this rule; the
  sourced rule is in `research-data/trad-alpine-2026-11-11/RULE.md`, each call with its reason in `decisions.json` beside it.
  A second pass (0418) read all 78,452 trad routes for approach and descent signals (camp, bivy, glacier, a
  multi-hour or multi-mile walk) and moved 84 more (`pass2-decisions.json` beside it); only ~1% of trad routes
  carry approach text, so a backcountry route with none is still not caught.
  A third pass (2026-12-17, `audits/alpine-vs-trad/README.md`) researched 1,269 areas in BOTH directions (the alpine side had never been judged) and re-filed 703 routes, 379 of them alpine to trad; rows the research could not settle keep their label.
  Discipline is locked against climber edits (0406), so a re-filing is an owner migration.
- **The flag sheet** (`lib/FlagRouteInfo.jsx`, `FlagRouteSheet`, mounted by App beside the appeal
  sheet): a note of 5–1000 characters on one section, one field or the whole route → `fileRouteFlag`; refusals show
  the database's sentence.

- **Pitches and rappels** (`SuggestFix`): each ROUTE BREAKDOWN row has its own "✎ Edit this pitch",
  which opens the sheet scrolled to that pitch (`focusPitch`) with its *Pitch N* header just under the
  pinned title bar, showing THAT pitch only (owner 2026-11-18: every pitch at once made the box too
  large); *Show all N pitches* brings back the rest and *+ Add pitch*, keeping the edited pitch where it
  was on screen. A pitch's belay, gear and notes are text boxes sized to their whole text (a one-line
  input cut them mid-word), but stay one line of data: Enter does nothing and a pasted line break
  becomes a space. The pitch is HELD under the title bar while the sheet settles (re-landed on every size
  change for 1.5s, or until the climber scrolls or touches it), measured from the card's title bar whichever
  element scrolls (the card on desktop, the inner pane on the production phone sheet), with scroll
  anchoring off. Each field row's value preview is capped at two lines. Pitches can be moved up and down;
  clustering compares every pitch key (grade, gear, length, note, anchor, bolts, crux). The rappel
  table has an editor at last — `rappelDetail`, type `rappels`: one row per station with length (in
  the climber's units, stored in metres), anchor, how to find the station, hazards one per line and
  notes; rows are prefilled from `rappel_detail`, can be added, removed and reordered, and the queue
  shows them row by row.

- **Everything a climber can see, a climber can correct** (`check:editable-coverage`): seven
  columns that rendered with no editor — alternative names, variations, first free and first winter
  ascent, high point, sun, pro tips — have edit-sheet entries and `contribution_fields` rows (0317);
  every other column is either editable or declared with a reason. The log form offers "⚑ Something
  on this route page is wrong?", which opens the flag sheet through `openFlag` (`lib/reportBus.js`).

- **Adding a climb vs logging one** (reviewed 2026-10-24). They write different things, on purpose:
  - *Add a climb* (`lib/AddRoute.jsx`) proposes the climb's FACTS — grade, pitches, gear, approach,
    descent, history — as one `contributions` row of kind `new_route`. Nothing reaches a page until the
    owner approves it in the proposal queue; `approve_new_route` then writes every field the form asks into
    a new `routes` row (`check:add-route-fields`, `check:approve-route-columns`), keeping the proposal
    verbatim in `provenance`. *Add an area* is the same with kind `new_area` (0360).
  - *Log a climb* (`LogAscent`) records one VISIT as a `climb_logs` row, live at once. It never
    changes the climb's facts: it feeds the Reports tab, the conditions consensus, crowds, camps, the rating
    fallback and *Recently climbed* (the full map is in [logbook-crews-home.md](logbook-crews-home.md)). Its
    bridges to the facts are the *still missing …* alert (`missingFacts`) that opens the contribute form, the
    ⚑ flag link, *Add topo photo* and the sun vote.
  - A climb can only be logged once it exists, so a proposal cannot carry its proposer's ascent (Mountain
    Project's ticks also need a published route). Instead, **since 0367 the proposer is told**: approving or
    rejecting a `new_route` / `new_area` row fires `trg_contribution_result`, which sends a bell notice
    (*Your climb is live: …* — *Climbed it? Log it from its page.*, or the owner's reason) and records the
    new row's id in `contributions.result_id`. Route edits have notified their author since 0309; added
    climbs and areas told nobody. *Your contributions* (`Contributions`, `src/components/Contributions.tsx`) now shows them as *Route
    added* / *Area added* with their status, and an approved one opens its page (not the edit sheet). Model:
    MTB Project, Mountain Project's sister site, tells the submitter on the site and by email on approval.
  - Notice links open: a notice's `route` is now the id, as every other notification carries it (it was a
    route object that `routeById` never matched, so *Your route edit is live* opened nothing), and one not
    loaded yet opens thin through `openableRoute`; an area link opens through `openAreaById`.
  - The success screen no longer says a proposal is "visible to other climbers": no screen shows a pending
    proposal to anyone but the owner.
  - **Proposals answer to the edit rules (0505, owner 2026-11-23: "How are we doing quality control on people
    that add a climb or area/crag?")**. Until then three field-edit rules stopped at `kind = 'field'`:
    - *Standing.* `guard_field_contribution` refuses a `new_route` / `new_area` row from a contributor
      `can_contribute_fields` says no to (restricted or banned): "Adding climbs and areas is paused on your
      account." The restrictive policy *contribution standing allows field edits* covers both kinds as a backstop.
      Add a climb and Add an area show `MyContributionStandingNotice` (`lib/SafetyNotices.jsx`) at the top, with
      the Appeal button.
    - *Daily cap.* 5 proposals a day, climbs and areas counted together, 2 for an account under 7 days old.
    - *Strikes.* `reject_new_route(id, note, strike default true)` needs an admin and a reason of 10+ characters
      (the climber is shown it), refuses any kind but the two proposal kinds, logs to `moderation_actions`, and
      calls `_add_contribution_strike` unless the owner ticks *Honest mistake: no strike* (`RejectBox` in
      `lib/RouteProposals.jsx`, shared by both queues). The 2-argument form was dropped, so old callers get the
      default and strike.
    - *Duplicates.* Each proposal card lists what it may duplicate (`PossibleDuplicates`, `useProposalDuplicates`
      in `lib/db.js`): a climb through `catalog_find_route(name, area)`, an area through `catalog_find_area`
      across its parent's state (the path's second label), nearest first. Approval still refuses a same-named
      copy nearby (0216); this shows the ones it cannot see: other spellings, or farther away.
    - *Review desk and AI.* `review.html#proposals` (*Proposed climbs & areas*) renders the same two queues
      with the nightly checker's verdict on each card (`AiNote`). `scripts/review-queue-export.mjs` exports
      pending proposals as `item_kind 'contribution'`, `field` `new_route` / `new_area`, and
      `review-flags-nightly` asks whether the climb or area exists where it is filed and whether its facts are
      right (`ai_value` = only the corrected keys). The Menu's proposal tiles still work.
    - Proved by `scripts/oneoff/verify-0505-proposals-share-the-edit-rules-pglite.mjs` (PGlite replay, 17 checks).
    - **End-to-end QA, 2026-11-23** (owner: "do tests … by creating test accounts and do all the actions"): two
      real test accounts and every desk action clicked on review.html (approve an area and a climb, the duplicate
      warning on a second same-named climb, turn down with and without a strike, approve and turn down an edit,
      dismiss a flag, a restricted climber refused), 23 checks, all passing; the test data was deleted after. It
      found three faults, fixed in 0517: the strike notice said "A route edit of yours was turned down" for a
      turned-down climb and doubled the reason's full stop (`_add_contribution_strike` now names any contribution
      and drops the reason's own full stop); a restricted climber's field edit got the RLS policy's own error
      (`guard_field_contribution` now refuses it first: "Editing is paused on your account…"); and the proposal
      card printed Approach twice. `scripts/oneoff/verify-0517-strike-notices-pglite.mjs` holds them. Two PENDING
      proposals with the same name now flag each other too (owner, "fix the gap"): `waitingTwins` in
      `lib/RouteProposals.jsx` matches names the way the search box does (`searchCanon` + `searchBare`, so
      "Mt Baker" is "Mount Baker"), a climb within the same area and an area anywhere in the queue, and each card
      shows *Also waiting for review: N more with this name* with who sent it and when, above the catalog check.
    - *Signed out = sign in first.* Add a climb used to offer *Submit anonymously*, which 0165's "authed can
      contribute" policy always refused. Its button now reads *Sign in to submit* and opens the sign-in sheet
      (`onLogin`), as Add an area's `submitAreaProposal` already did.

- **Add-a-climb asks for the same seven** (`lib/AddRoute.jsx`, 0327): first free / first winter
  ascent, other names, variations, sun and pro tips in group 8, the high point in the numeric row
  (in the climber's units, stored in feet like gain); `approve_new_route` writes all seven, and
  the owner's proposal queue (`lib/RouteProposals.jsx`) shows them. `check:add-route-fields` and
  `check:approve-route-columns` hold the form, the applier and the queue's keys together.

- **Add-a-climb asks, per discipline, what the edit sheet takes** (`lib/AddRoute.jsx`, 0352,
  2026-10-22): the walk-in **Approach** (a sentence) on every type; **Location on the wall**, **Anchor**,
  **Rock quality** and **Wet / seepage** on crags and aid; **Bolts** on sport; **Fixed gear** on trad
  and aid; **Rope length** (50–80 m chips, stored as metres) on roped types; the split **Hardest rock /
  Hardest ice / Alpine grade** dropdowns and the **Steepest angle** off crags; and the facts the edit
  sheet already offered that type (rock, style, crux grade, distance/gain/loss on ice and mixed,
  pitches on alpine…). `FIELDS` now carries per-crag-type extras (`trad`/`sport`/`toprope`) on top of
  `rock`, and `sf()` reads both. The gear steppers (quickdraws, ice screws, cams, nuts) and the ticked
  items now become **rack rows** (`rackItems`, `{item, qty, sizes?}`, written to `rack_items` by `approve_new_route` since 0384; the ticked items stay text lines) — they used to land only in the `gear` object, which no screen reads
  — and a non-rack item (helmet, crampons) goes to Route-specific essentials; crag types are offered
  only rack items, since a crag page has no GEAR & ESSENTIALS card. The crux box asks **Where the crux
  is** (#3482): `routes.crux` holds a place ("the bulge halfway up") and prints as the first line of the BETA section on Overview (2026-12-25; it was a Crux facts row until then); the
  difficulty is the grade. (It asked for a crux *grade* from 2026-10-22 until then.)
  `check:add-route-fields` §3b evaluates the edit sheet's rule (`lib/fieldScope.js`, which replaced its inline `DROP` on 2026-11-18) per type and fails on any fact the add
  form does not ask, unless `NOT_AT_CREATION` / `NOT_FOR` names it with a reason (the multi-part
  builders — waypoints, approach variants, rappel table, rescue card… — are added on the live route).

- **Add-a-climb audit, discipline fit and OTHER DETAILS** (owner 2026-11-18, 0461). Each discipline is asked only what
  it carries, measured against 1,000 live routes per discipline and Mountain Project / theCrag / OpenBeta:
  - **Grades** (`ADDR_GRADES` in `ClimbMatchCore.jsx`, shared with the edit sheet): alpine is YDS (`ADDR_ALPINE`: Class 3–4,
    5.0 up), mountaineering a class or a snow grade (`ADDR_MTN`: Class 1–4, Easy / Mod. / Steep Snow); the old alpine list offered
    neither. **Commitment** is the I–VI grade (`ADDR_COMMIT`) that `routes.commitment` holds and Tech Stats prints; it was
    "Half day" / "Full day". The alpine-grade dropdown keeps the IFAS letters only, since I–VI is asked as Commitment.
  - **Scope** (`lib/fieldScope.js`, so the edit sheet agrees): first free ascent only on trad, aid, alpine and mixed; hardest
    rock on aid (as *Hardest free climbing*) and not on a scramble; a walk-up's hardest rock is a class (`ADDR_CLS`) in both
    forms; no hardest ice, rack, ropework or rappels on a scramble. Each is kept where a route already stores one
    (`scopeCtx().has`).
  - **One pitch where no pitch count is asked** (top-rope, bouldering, scrambling): top-rope was shown Descent, Rappels and
    Pitch by pitch. Top-rope gear is anchor gear (static rope, slings, lockers, cordelette), never quickdraws. No rack once
    the picked grade is Class 1–3 (`isNoRackClass`). Rock type adds andesite and conglomerate chips and the edit sheet's full
    list (`ROCK_OPTIONS`) behind *Other rock type*.
  - **Only what the discipline shows is sent**: switching discipline used to keep hidden values, so a gain typed under
    Alpine was filed on a Sport climb. `_prop` nulls every form field `sf()` does not show.
  - **A typed new crag is not a destination**: it used to file the climb against the parent area (or none), which
    `approve_new_route` refuses. It now offers *Propose "X" in <area>*, which opens Add an area (`onProposeArea` →
    `addAreaParent.draftName`) under the picked area, or the one above a picked crag.
  - **Honest copy**: no photo upload on the DB path (a proposal only counted them); *I've climbed this* says the reviewer
    sees it, not that it logs the climb. Pitch lengths are typed in the climber's units; section numbers skip hidden sections.
  - **Anything else? → OTHER DETAILS** (`routes.extra_facts`, 0461): label/value rows for a fact no field holds, on every
    discipline (`FIELD_SCOPE.extraFacts`). `approve_new_route` writes them (trimmed, 20 rows, 60/300 characters, the
    column's CHECK `extra_facts_ok`); Tech Stats prints ONE *Other details* row with a line each (never a row per label, so
    a label cannot collide with a built-in row); the edit sheet edits them as "Label: value" lines (`CONV.extraFacts`).

- **Add-a-climb finds the area by searching the whole catalog** (`DbAreaPicker` in
  `ClimbMatchCore.jsx`, `useCatalogAreaSearch` in `lib/db.js`): the first box searches every
  area in every state and province, with no country or state needed first. It uses the Climbs tab's
  spelling rules, so "jack mtn" finds Jack Mountain. Each hit names its type, its climb count and
  its full trail ("Washington › Northwest Region › … › North Cascades Core"). The country → state
  → area tree stays below it for browsing. The *Not in the catalog?* box lists existing areas
  matching what is typed into it ("Already in the catalog? Tap it…") before treating it as a new
  crag, and picking an existing area clears it. Opened from an area page, the form no longer
  prefills that box with the area's own name, which used to file the area as a *new* crag. Each
  field carries one line of context, shared with the route page's edit sheet through
  `lib/fieldHints.js`.

Deferred by the owner (2026-10-15): CAPTCHA on sign-up.

## 2. How it works

1. **Submit.** `SuggestFix` (`src/components/SuggestFix.tsx`) calls `onContribute` in `ClimbMatch.jsx`, which
   calls `submitContribution` (`lib/db.js`). The row is forced `pending` by `trg_contribution_status`
   (0127). `contributions_guard_field_edit` (0308) refuses a high field, the 21st edit of the day,
   and the restrictive policy "contribution standing allows field edits" refuses a restricted or
   banned contributor. A refusal's sentence is shown as the toast; the local "Awaiting review"
   entry is withdrawn.
   Opening a field in `SuggestFix` shows **On the app now**: the field's full stored text
   (`curRefStr`, fed by the `FULL` map), line breaks kept and list fields one item per line, in a
   box that scrolls past ~260px. The row's collapsed summary and the contribution's `meta` line
   keep the 44-character clip in `cur`. On a text or long-text field the box carries a **Start
   from this text** button that copies that text into the empty input to edit. A copy left
   unchanged (whitespace aside) is not a suggestion: `sameAsApp` keeps it out of `isFilled`, so
   it is not sent and the field says "Same as what's on the app — change it to send a fix."
2. **Overlay.** The route memo in `ClimbMatch.jsx` groups `kind='field'` rows by field: approved
   rows are applied (latest by `reviewed_at`; `_contribFields` and `_contribAgreed` record them);
   the caller's own pending rows feed `_pendingEdits` only.
3. **Level.** `route_field_confidence_map(route_id)` returns `{field: level, …, _reasons}` over every
   `contribution_fields` key; `useRouteFieldConfidence` reads it. The insert guard asks
   `route_field_level` for the same answer.
4. **Review.** `approve_field_contribution(id, value, also)` / `reject_field_contribution(id,
   reason, also, strike)` (0309) move the row and its clustered siblings, upsert the field's level,
   log to `moderation_actions`, notify through `_notify`, and (on reject) call
   `_add_contribution_strike`. `set_contribution_standing` is the owner's override;
   `set_route_field_confidence` locks or unlocks a field by hand.
5. **Flags.** `file_route_flag` / `resolve_route_flag` (0309);
   `useOpenRouteFlags`.
6. **Notices.** `useMyNotices` is merged into `mergedNotifs` in `ClimbMatch.jsx` with
   `cat:"contributions"`; `markNoticeRead` sets `read_at`.

## 3. Files

| File | What lives there |
|---|---|
| `ClimbMatch.jsx` | `onContribute` (submit + toast), `mergedNotifs` with notices |
| `lib/routeWithEdits.js` | the approved-only merge (`_contribFields`, `_pendingEdits`) |
| `src/components/SuggestFix.tsx` | `SuggestFix`: the edit sheet, `FIELDS`, the "Awaiting review" line, the standing notice (moved out of RouteDetail.jsx, PR59) |
| `RouteDetail.jsx` | `openFix`, which opens the edit sheet |
| `review/SystemMapSection.jsx` | The desk's System map: the chart, the side panel, each problem's steps, Approve / Take back / Pause |
| `review/SystemPage.jsx` | *How it works* in the side panel: one part's page from `docs/system/`, read by `lib/mini-markdown.mjs` |
| `lib/system-health.mjs` | `healthOf`, `errorsByPart`, `stepsOf`: what the chart colours and the manager decides from, one copy |
| `lib/system-map-parts.mjs` | The map's parts (`PARTS`): what belongs to each, and which agent looks after it |
| `scripts/build-system-map.mjs` | `buildSystemMap()`, which reads the lines between the parts off the code |
| `scripts/system-watch.mjs`, `scripts/system-incident.mjs`, `scripts/system-team/` | The agent team's manager, the tool its agents report with, and their briefs and models |
| `review.html`, `review/main.jsx`, `review/ReviewDesk.jsx`, `vite.review.config.js` | The owner's standalone Review desk (its own build, written beside the app; the service worker leaves it alone) |
| `scripts/review-queue-export.mjs`, `scripts/review-verdicts-write.mjs`, `.claude/workflows/review-flags-nightly.js` | The nightly AI checker: export → research + verify → write verdicts |
| `supabase/migrations/0436_review_ai_verdicts.sql`, `scripts/oneoff/verify-0436-review-ai-verdicts-pglite.mjs` | The verdicts table (admin read, service-key write) and its RLS check |
| `lib/RouteQualityQueues.jsx` | `ContributorStandingQueue` (rendered on the Review desk's Climbers section) |
| `review/DeskSections.jsx` | `HealthStrip`, `HistorySection`, `FieldHistory`, `ClimbersSection`, `AppealsSection`, `LocksSection`, `WorklistSection`, `WordDiff` (2026-11-24), `BasePinsSection` (0547: base-of-the-climb check-in spots held > 200 m from the route's Base pin, `review.html#basepins`, Move the pin here / Keep the pin on file via the resolve_base_pin_hold RPC) |
| `supabase/migrations/0530_route_edits_private_checked_undoable.sql`, `scripts/oneoff/verify-0530-route-edits-pglite.mjs` | the read policy, `_field_value_problem`, `withdraw_approval`, `prior_value`, `can_review` / `set_reviewer`, `review_worklist`; and its offline proof |
| `scripts/review-worklist-load.mjs` | fills `review_worklist` from the data audits |
| `review/DataTeamSection.jsx`, `useDataTeamActivity` in `lib/db-admin.js`, `supabase/migrations/0695_data_team_activity.sql` | The desk's Data team section and the admin-read log table behind it |
| `scripts/data-team/`, `.claude/agents/data-*.md`, `.claude/workflows/data-team.js`, `data/research/data-team/` | The data team itself: its scripts (`cli.mjs` is `npm run data-team`), the eight roles, the agent stages, and what it remembers (research log, source scoreboard, lessons, queue) |
| `scripts/oneoff/probe-route-edit-gates.mjs` | every gate a climber meets, against the live database, with no admin needed |
| `lib/RouteProposals.jsx` | `RouteProposalQueue`, `AreaProposalQueue`, `PossibleDuplicates`, `RejectBox`, `AiNote` (proposal review, 0505), `AreaWarningQueue` (0662) |
| `supabase/migrations/0505_proposals_share_the_edit_rules.sql` | `guard_field_contribution` with the proposal branch, the standing policy over both proposal kinds, `reject_new_route` with `p_strike` |
| `lib/confidence.jsx` | `ConfidenceCtx`, `HEAD_KEYS`, `headKey`, `ConfChip` |
| `lib/FlagRouteInfo.jsx` | `FlagRouteSheet` |
| `ClimbMatchCore.jsx` | `SL` (renders the chip on a route page) |
| `src/components/DbAreaPicker.tsx` | `DbAreaPicker` (Add a climb's area step) |
| `lib/AddRoute.jsx` | `AddRoute`: the add-a-climb form, its per-field context lines (`Lab`) |
| `lib/fieldHints.js` | `HINTS`: one line of context per field, shared by the edit sheet and Add a climb |
| `lib/db.js` | `useCatalogAreaSearch`: area search over the whole catalog |
| `src/components/CardHead.tsx` | `CardHead` (the card heading; renders the chip on a route page — extracted from core, PR19) |
| `lib/SafetyNotices.jsx` | `ContributionStandingNotice`, `AppealSheet` |
| `ClimbMatchCore.jsx` | `sameEditValue` (clustering) |
| `src/components/Contributions.tsx` | `Contributions` — the "Your contributions" ledger (`ST` statuses) |
| `lib/db.js` | `submitContribution`, `useRouteContributions`, `useRouteFieldConfidence`, `setRouteFieldConfidence`, `useFieldContributions`, `approveFieldContribution`, `rejectFieldContribution`, `useMyContributionStanding`, `useContributionStandings`, `setContributionStanding`, `fileRouteFlag`, `useOpenRouteFlags`, `resolveRouteFlag`, `useMyNotices`, `markNoticeRead`, `useAdminQueueCounts`, `useContributionFields`, `useRouteRowsByIds` |
| `scripts/check-contrib-field-columns.mjs` | the guard that keeps `contribution_fields` equal to the form |
| `supabase/migrations/0307_route_quality_control_tables.sql` | `contribution_fields`, `route_field_confidence`, `contribution_standing`, `route_flags`, `user_notices`, `applied_value` |
| `supabase/migrations/0643_an_approved_edit_overturns_the_research_ledger.sql`, `scripts/oneoff/verify-0643-ledger-overturn-pglite.mjs` | `_ledger_follow_approval`, `_ledger_follow_withdrawal`, `_ledger_remirror_after_unlock` and their triggers; and the offline proof |
| `supabase/migrations/0642_approved_route_edits_reach_the_column.sql`, `scripts/oneoff/verify-0642-approved-route-edits-pglite.mjs` | `apply_approved_route_field`, `_route_field_column`, `_route_field_to_column`, `_write_route_column`, `prior_column`, `withdraw_approval` restoring the column, `apply_agreed_grade` for alpine / mountaineering; and its offline proof |
| `supabase/migrations/0641_a_locked_field_takes_a_held_challenge.sql`, `scripts/oneoff/verify-0641-locked-field-challenge-pglite.mjs` | `contributions.challenges_lock`, the guard's locked-field branch, owner-only approval, the strike default; and the offline proof |
| `supabase/migrations/0611_a_climber_takes_back_their_own_waiting_edit.sql`, `scripts/oneoff/verify-0611-own-waiting-edit-pglite.mjs` | `withdraw_my_field_edit`, `contribution_replaces_own_waiting` and its trigger; and the offline proof |
| `supabase/migrations/0553_a_removal_is_rechecked_at_approval.sql` | `_is_review_bot`, `guard_contribution_status` refusing a removal (against the page now) from a reviewer or the autopilot |
| `lib/editRemoves.js` | `editRemoves`, the JS copy of `_edit_removes` the desk and the autopilot's export use |
| `supabase/migrations/0351_a_removal_waits_for_the_owner.sql` | `contributions.reason`, `route_field_page_value`, `_edit_removes`, `contribution_consensus` with the removal exit |
| `supabase/migrations/0308_field_confidence_and_edit_guards.sql` | `route_field_level`, `route_field_confidence_map`, `can_contribute_fields`, `can_flag`, `guard_field_contribution` |
| `supabase/migrations/0406_discipline_is_locked.sql` | `_route_field_level_for` with `discipline` / `rockStyle` high once on file |
| `scripts/check-editable-coverage.mjs` | the guard that keeps every rendered column editable or explained |
| `supabase/migrations/0317_seven_more_editable_fields.sql` | the seven field rows |
| `supabase/migrations/0382_every_route_edit_waits_for_the_owner.sql` | `contribution_consensus` reduced to the removal mark, `guard_contribution_status` without the consensus exit, the insert-time grade write-back dropped |
| `supabase/migrations/0325_two_climbers_agree_or_an_empty_field.sql` | withdrawn by 0382; still defines `_edit_value_norm`, `route_field_is_empty`, `contribution_consensus` (trigger `trg_contribution_vote`), the consensus exit in `guard_contribution_status`, the grade write-back on insert |
| `supabase/migrations/0309_field_contribution_review.sql` | `approve_field_contribution`, `reject_field_contribution`, `set_contribution_standing`, `set_route_field_confidence`, `file_route_flag`, `resolve_route_flag`, `apply_agreed_grade`, `file_appeal`, `decide_appeal` |

## 4. Data

- **`contributions`** (0002 … 0307): `status` pending | approved | rejected, `review_note`,
  `reviewed_by/at`, **`applied_value`** (owner-edited value). Value cap 20000 characters.
- **`system_checks`, `system_incidents`, `system_team`** (0694): the System map's health. Admin read; the
  service key writes; the owner approves, takes back and pauses through `approve_system_incident`,
  `take_back_system_fix` and `set_system_team_paused` (`is_owner()`). `app_errors` gained `screen` and `op`.
- **`contribution_fields`**: form key → `routes` column, `is_prose`, `is_gear`, `label`. Static;
  76 rows; public read.
- **`route_field_confidence`**: overrides only (`route_id`, `field`, `level`, `reason`, `set_by`).
- **`contribution_standing`**: `status` ok | warned | restricted | banned, `strikes`, `until`,
  `reason`. Read own or admin.
- **`route_flags`**: `route_id`, `field` (null = whole route, or a section with no one field), `section` and `fields` (0704), `note`, `reporter`, `status` open |
  fixed | dismissed, resolution. Read own or admin.
- **`user_notices`**: `kind`, `title`, `body`, `link`, `read_at`. Read / mark-read / delete own;
  inserted only by definer functions.
- **`moderation_actions`**: every approve, reject, strike, lock, unlock and flag outcome; since 0530 also
  `withdraw_approval`, `grant_reviewer`, `revoke_reviewer`. A reviewer reads the contribution and flag rows.
- **`contributions.prior_value`** (0530): `{v: <page value before this approval>}`, set only by the trigger.
- **`review_worklist`** (0530): `audit`, `item_key` (unique together), route or area, title, detail, `found_at`,
  `last_seen`, status open | done | ignored, note. Admin read; written by the service key and `resolve_worklist_item`.

## 5. Connections

- **Route page** ([route-page.md](route-page.md)): the overlay and the edit sheet.
- **Moderation**: `account_standing` (0264) is the whole-account ladder; this one is
  contribution-scoped and separate. Appeals share `moderation_appeals`.
- **Home badge**: `useAdminQueueCounts` counts held edits and open flags into the admin total.

## 6. Guards

`check:contrib-field-columns` (the DB field list = the form), `check:contrib-fields`,
`check:contrib-shapes`, `check:consensus-clustering` (clusters now serve the queue),
`check:correction-readers`, `check:rls`, `check:function-columns`, `check:migration-replay`, `check:data-team`
(the data team's roles, thresholds, evidence and copy rules, fill-only publishing), `check:system-map` (everything in the
app is on the System map; the agent team's rules).

## 7. Last significant change

2026-12-30 (owner: "figure out a way to set them up automatically"): the data team runs itself. The agent team's manager
keeps two of its sessions going and merges their records (`scripts/data-team/auto.mjs`); *Pause the team* stops new ones.

2026-12-26 (0695, owner: "setup a team of agents that each has their own purpose ... for researching and filling
out data in the app automatically", with a manager, a copied-text checker, agents that review live data, and "a
dashboard of activities on the review desk"): the data team (`scripts/data-team/`, eight roles in
`.claude/agents/`) and the desk's *Data team* section. Fill-only: it never changes a stored value.

2026-12-09 (0611, owner after a design review of route-field editing): a climber takes back or replaces their own
waiting edit, with no strike; the sender sees *Your edit is waiting* on the page. 0641, the same review: a locked
field (all but name, discipline and rock style) accepts a held edit with a required reason, no strike by default,
approved by the owner alone. 0642 (the revived #4185) and 0643: an approval writes the column and overturns the
research ledger's record, and taking it back restores both. Other climbers' waiting edits stay private and the hold
itself is unchanged.

2026-11-24 (0530, owner after the quality-control audit, "do all"): waiting and turned-down edits are private; values
are checked and screened when sent; flag notes need 5 characters; approvals can be taken back; a reviewer role; the
Review desk gained History, Climbers, Appeals, Locks and Worklist, a health strip, a word diff, field history and keys.
Audit that day: 13/13 quality-control guards, 3/3 replay proofs, 14 of 17 live climber probes held (one failure was
the probe's own mistake; the other two, public pending rows and a 2-character flag note, are fixed here).

2026-11-23 (0505): proposed climbs and areas share the edit rules: standing, a daily cap, strikes on a turn-down, a duplicate list on each card, a Review desk tab and the nightly AI check.

2026-11-14: held edits and flags moved off the Menu onto the standalone Review desk (`review.html`), as one table with the nightly AI checker's verdicts (0436). The Menu keeps only Contributor standing.

0382 (2026-10-28): 0325 withdrawn at the owner's word — every route edit waits for the owner again,
the Agree button and other climbers' waiting suggestions are gone from the edit sheet, and the
toasts and help text say "checked by ClimbMatch". 0325 (2026-10-15) had let an empty field fill on
the first edit and two agreeing climbers change a filled one. Before that, steps 2–5: the owner's three queues, the climber's standing notice, the confidence chips and the flag sheet on the route page, per-pitch editing and the rappel-table editor. Step 1 shipped
the hold-for-review gate, the computed confidence rule with the server-side lock, strikes and
standing, flags, and notices (0307–0309). The page chips follow.

## 8. Known gaps / open decisions

- Field rows that were `pending` before 0307 and had been shown on pages under the old
  "empty field → live" rule are no longer shown until approved; they are in the queue.
- The queue clusters pending rows in JavaScript (`sameEditValue`); the server only checks that
  clustered ids share a route and field.
- Top contributors count only approved field edits and approved new climbs (0317, 0333); the scoring is in
  `docs/features/ranks.md` › Contribution points.
