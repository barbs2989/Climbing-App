# Social, crews and groups

Crews, groups, connections and presence: who is on a crew, how a climber is named, mutual friends, notifications that navigate, meetups, viewer counts, partner filters.

Part of the guard notes — see [README.md](README.md) for the full index.

- **`check:crew-trip-day` — THE STORED DAY IS THE CARD'S DAY (0560, 2026-12-02).** The card says *Locked in* by
  `agreedDate()`, worked out from the ticks on every render; trip reports, departures, the day lock and *Who showed
  up?* read only the stored `crews.agreed_date`. They disagreed in the commonest case (one day, everyone ticked it),
  so no crew's reports ever opened. The guard replays every migration into PGlite, drives crews through ticks,
  un-ticks, an invited climber, a member confirming and leaving, three agreed days with members' orders (0483), *Pick
  this day* and its undo, picking the settled day itself, *Lock anyway* and its removal, a day taken off the list, a
  day written by hand, and a day that has come (it settles, `crew_trip_day()` returns it, `submit_trip_report` and
  `crew_recap` accept it, an un-tick afterwards does not move it), then a seeded 300-step random walk. After every
  write it compares the stored day with `agreedDate()` **extracted from ClimbMatchCore.jsx**, not reimplemented, with
  the same `mid()` mapping the hydration uses. Hand-run (~10-40 s, no credential); declared in `check:guard-wiring`'s
  EXCLUDED. `check:crew` (in build) holds the client half: the hydration carries `date_auto`, and a settled day
  follows the crew's order while a picked one wins.
  - **Measured:** reversing the SQL tie-break (`desc`) fails it twice; with 0560 absent it refuses to run (triggers
    missing). The card's viewer is a confirmed member (A); a viewer who is NOT confirmed is still counted in the card's
    `need` (agreedDate adds `0` always) while the database counts only confirmed members — not walked, and it does not
    reach trip reports, which only confirmed members file.
  - **Cannot see:** a day the organizer locked anyway is the organizer's (`date_forced`), so the guard only checks it is
    left alone; and a stored day that has come is frozen by design, so after it the card (which re-reads the ticks) and
    the database can differ — the trip's day is the database's.
- **`check:push-rules` — WHO A PHONE NOTIFICATION REACHES, executed (0562, owner 2026-12-02).** The owner's rollout
  rule: push stays on the allow-list until a guard proves a BLOCK and the climber's own SWITCHES silence it. Replays
  every migration into PGlite, builds an admin, three example accounts and a stranger, and writes the rows each action
  writes, counting the `push_outbox` rows the triggers queue per recipient: 52 checks. In CI on any PR that touches a
  migration (build-check.yml, beside `check:profile-privacy`).
  - **What it proves:** each of the seven events pushes exactly whom it should, with the title, body, tag and tap target
    the app reads; the allow-list and `push_open`; no device, held content and the actor get nothing; a block in either
    direction (including inside a crew chat, where the database does NOT refuse the message, so `push_enqueue`'s block
    clause is the only defence); each category switch mutes only its own category; a crew chat buzzes once until
    `crew_reads` moves, an `@mention` always, and `@sammy` is not `@sam`; 60 an hour; a signed-in climber cannot read
    the queue, call the gate, write a subscription directly, read another's devices or remove one, and `push_subscribe`
    refuses an address that is not a push service (the SSRF door: `send-push` POSTs to it).
  - **A refused fixture write FAILS** unless the case expects one (the block cases). The first draft let "Requests off:
    no push" pass because the database had refused the request for a different reason (a 30-day cooldown on asking
    again): a case whose write never landed proves nothing.
  - **Measured non-findings:** removing the block clause, the switch clause, the allow-list line or the once-per-chat
    test from 0562 each fails it (2-3 named FAILs apiece, 2026-12-02).
  - **The 0598 cases (review, 2026-12-09):** restricted actor, muted DM and crew chat, one member's malformed switch
    value, and once-per-chat counting PUSHES (a blocked sender's unpushed message must not silence the next). With 0598
    moved aside, exactly those 7 fail. The future-dated-log case passes either way — the database already refuses a log
    dated in the future — so 0598's date bound is a backstop the guard cannot prove.
  - **The 0600 cases (owner, 2026-12-09):** only a SHOWN push silences a crew chat. A second message within 30 s of
    an unanswered push stays quiet; once those 30 s pass, a push never reported shown no longer counts; a shown one
    counts however old; every queued row has its own `ack` token. The section clears the recipient's earlier pushes
    and moves their last read ten minutes back, because the cases age a push by a minute and it must still fall after
    the read. With 0600 moved aside, the "never showed" case fails. The report itself (`send-push` kind `shown`,
    `public/sw.js`) is outside PGlite: `scripts/oneoff/probe-push-delivery.mjs` checks it live.
  - **The 0610 cases (review, 2026-12-09):** an unshown push holds the chat 2 minutes on and stops after 5; a push
    shown before the last read no longer counts. The old "every push has an ack" case was removed: the column is
    `not null default`, so it could not fail. With 0610 moved aside, the 2-minute case fails. A 4.5-minute case pins the
    number from below (a 3-minute grace fails it), the 6-minute one from above.
  - **The 0632 cases:** a signed-in climber writing a read mark a day ahead, or a day behind, gets the database's time.
    With 0632 moved aside both fail. The fixture's own reads are written with no signed-in caller, so they keep their times.
  - **Clock trap:** the once-per-chat rule compares `crew_reads.last_read_at` with `push_outbox.created_at`, strictly.
    A fake future clock for messages (the first fix for a Linux-only flake) broke once the outbox decided it; the fixture
    now stamps reads with `clock_timestamp()` and waits 10 ms around each step.
  - **Cannot see:** the delivery itself (`send-push`, the push services, the service worker). That half is
    `check:push-crypto` (the bytes) and a real phone.
- **`check:push-crypto` — the push sender speaks the standard (in build).** Push encryption fails SILENTLY: the push
  service answers 201 to bytes the phone then cannot decrypt and drops. So `_shared/webpush.ts` is checked against
  RFC 8291 Appendix A byte for byte (the RFC's keys, salt and plaintext must give its header and ciphertext), a fresh
  message must decrypt with the receiver's key, the VAPID JWT must verify with the public key (ES256, `aud` = the
  service's origin, `exp` within 24 h), and the endpoint allow-list must refuse http, ports, credentials and look-alike
  hosts. Pure WebCrypto under Node, no network.
  - **It loads `webpush.ts` through `scripts/lib/import-ts.mjs`, not a static import** (2026-12-16). Node before
    22.18 cannot load a `.ts` file and threw at LINK time, so on a Node 20 machine this guard and
    `check:hook-signature` failed before checking anything and `npm run build` was red for everyone not on CI.
    The loader tries the native import, and only when Node refuses the extension transpiles the file with the
    project's TypeScript into a temp `.mjs`. It handles a self-contained module only and refuses one with a
    relative import by name. Mutation-tested on Node 20: swapping SHA-256 for SHA-1 in `hooksig.ts` fails 11 checks.

- **`check:private-data` — CAN SOMEBODY REACH WHAT IS NOT THEIRS? (owner, 2026-12-26.)** Replays every migration into
  PGlite and asks 853 questions. **(1) Journeys**, and at each step the people who are not there yet or no longer:
  invited, asked to join, left, blocked, not a friend. **(2) Every table** as a climber with nothing to do with the
  row and as a guest: read it, change any one column, delete it, write one in the owner's name. The rows are made up
  from the schema (every column that references a climber is the owner; constraints dropped, triggers off while they
  are written and on again for the questions), so a NEW table is tested without being listed; one that everybody may
  read goes in `OPEN` with the reason. **Shown to work:** run on the schema of 2026-12-26 before its three fixes, it
  failed 11 questions and passed the other 840; with them, all 851. Runs in `private-data.yml` on every pull request
  that touches `supabase/`. `--with <folder>` replays extra migrations as well; `--verbose` prints every question.
  **What it cannot see:** what a security-definer or edge function gives away, files in storage, a grant made by hand
  on the live database (`check:rls`, `gen:schema -- --check`), and a state no journey here reaches. **Traps met
  building it:** `insert … returning` also asks the READ policy, which a creator or a requester does not pass yet;
  the app does not ask for the row back there, so the test must not. `profiles.resume_public` is true by default.
- **`check:vouch-rules` — A VOUCH RESTS ON A CLIMB, executed (0640, owner 2026-12-09).** Replays every migration into
  PGlite with Supabase's default grants, builds five climbers with logs and crews, and drives each rule as the climber
  who would try to break it: 60 assertions. Hand-run like `check:trip-reports` (~40 s of WASM), declared in
  `check:guard-wiring`'s EXCLUDED with its trigger.
  Being hand-run, it was not run on 0669, which re-created `view vouches` and turned nine of its assertions red until
  0677 dropped the policy: run it on ANY migration that names `vouches`.
  - **What it proves:** signed out reads nothing; a vouch is refused with no climb, off a log that does not name the
    receiver, off someone else's log, off a trip that has not happened or they were not on, and when it says nothing;
    one per pair; a reader gets the climb and its MONTH; the voucher cannot move it or touch hidden/moderation; a vouch
    never stops its own log being deleted, and with the log gone, the partner untagged, the partner's "I wasn't on
    this climb" or a take-down it leaves the function, the TABLE and the count until re-pointed; only the receiver
    hides it, and the voucher's own read does not say so; a block either way, a ban and a live suspension silence it
    and lifting each brings it back; it can be reported and taken down; and the one-time pass in the migration attaches
    an older vouch to a log or a crew trip and leaves one with no shared climb uncounted.
  - **Every state is asserted three ways** (`shown`): `vouches_about`, `partner_counts`, and a direct read of the
    TABLE, which must hand a third party nothing at all. The first version of the read policy re-applied the rules to
    the table, and an independent review (2026-12-09) found it looser than the function three ways: a viewer the
    receiver had blocked could still read it, it gave the climb's exact day and crew id where the function gives a
    month, and the voucher could select `hidden_at` and learn what they are not told. So the table is now readable by
    a vouch's voucher (minus `hidden_at` and `moderation`, by column grant) and the team only.
  - **Also from that review, each now asserted:** withdrawing a hidden or removed vouch and vouching again leaves it
    hidden or removed (`vouch_marks`); a crew trip the crew called off, or that a revealed and undisputed report says
    one of the two missed, backs no vouch (`vouch_trip_ok`); a held vouch is told to its voucher, who can appeal.
  - **A second review of those fixes found the edges, each now asserted too:** the voucher could still work out a hide
    from the RECEIVER's profile (their vouch missing there while their own list said nothing was wrong), so
    `vouches_about` and the count hand a hidden vouch to its own voucher, unmarked; a re-posted vouch got a NEW id,
    which shed pending reports and broke the team's action on the old one, so it now takes its old id back; one
    crewmate's "called off" silenced the two who went, so calling off takes one of the two or two crewmates; and a
    mark is deleted with either account.
  - **A third review found two more ways to the same two secrets:** `report_content` answered "not available" for the
    voucher's own HIDDEN vouch and "your own content" otherwise, which told them; and a voucher could send the `id`
    of a new vouch, so it could take over the reports of another pair's withdrawn one. The voucher's own vouch is now
    always found by the report function, and the id is always the database's. It also showed section 9b's called-off
    check passing with either branch deleted (both were satisfied by one fixture); each branch now has its own case.
  - **Still not asserted:** `set_account_standing`'s remove-content line for vouches (it needs an admin caller).
  - **The bug it caught while being written:** the says-something test was `not (a or b or c)` with `b` comparing a
    key the vouch did not carry. That is `not (false or NULL)`, which is NULL, which a PL/pgSQL `IF` reads as "do not
    raise", so an empty vouch was written. Every term is now coalesced.
  - **What it cannot see:** the screens. Nothing here proves the sheet lists the shared climbs, that Hide is drawn, or
    that the feed leaves the button out. (The live project and those screens are
    `scripts/oneoff/probe-vouch-rules-e2e.mjs`'s subject: two real accounts, the API the app uses, and Chrome.)
- **`check:trip-reports` — RELIABILITY'S RULES, executed (0519, owner 2026-11-23).** Replays every migration into PGlite
  with Supabase's default grants, builds four climbers and four crews (yesterday, 20 days ago, next week, and one a
  member LEFT), and drives each rule as the climber who would try to break it: 24 assertions. Hand-run like
  `check:profile-privacy` (~40 s of WASM), declared in `check:guard-wiring`'s EXCLUDED with its trigger.
  - **What it proves:** the three tables are unreadable row by row and unwritable directly, to anon and signed in
    alike; reports are refused from a stranger, about yourself, about a non-member, before the day, after day+14 and
    signed out; ONE report counts, but is hidden from its subject (and from every count) until the subject files their
    own recap for the crew or 7 days pass; "I was there" takes a report out while a note does not; changing a report
    drops its reply and hides it again; "called off" by a crewmate takes the trip off everyone's record, but the
    reported climber cannot excuse THEMSELF that way; a member who leaves stays reportable (as cancelling, never as a
    no-show) and one the organizer removed is not recorded as leaving; deleting the crew keeps its reports; two
    crewmates who disagree about one trip count once, at the more favourable outcome; vouch Reliability stars average
    numbers and numeric strings and skip a plain-text vouch.
  - **Injection measured (2026-11-23):** four rules broken one at a time in a copy of 0519 (counts reading unrevealed
    reports; removal recorded as a departure; "I was there" ignored; self-excusing "called off"): each run exits
    non-zero on the matching assertion.
  - **Trap met building it:** section 9 first read 2 trips for one climber because section 8's DELETED crew kept its
    report, which is the behaviour being proved. The section now clears that climber's reports first.
  - **Section 13 (0527, fifth review 2026-11-24):** a crew's offset comes from its place (a Sydney pin is +10; no
    coordinate is -7); invited before and accepted after the trip is not on it; leaving the evening before the crew's
    day is bailing; an organizer's removal on the crew's day is recorded; one in three calling it off does not wipe the
    others' reports, two in three does; a late joiner does not stop a solo organizer disbanding. 51 assertions. Every
    section's "today" is now the crew's local date (the fixtures have no coordinate, so UTC-7), and `backdateMembers`
    backdates `confirmed_at` too. Without 0527 the run stops at the missing column (measured).
  - **Section 12 (0526, fourth review 2026-11-24):** left before the day cannot report (called off included) and is
    reportable; joined after the day neither reports nor is reported; an organizer's removal the day before is not a
    departure; an organizer alone who leaves can still disband; a crewmate removed after the day is listed by
    `my_trip_recaps` and can report. 44 assertions; all five fail without 0526 (measured). Every call now backdates
    fixture memberships a month (`backdateMembers`), since "on the trip" needs `joined_at` before the day ended and the
    fixtures add members now to crews dated yesterday; `LATE_JOINERS` keeps the one test's late joiner late. The live
    probe backdates its real crew the same way.
  - **Section 11 (0525, third review 2026-11-24):** the organizer cannot move or clear a day that has come, and can
    before it; declining after the day is a departure and stays reportable; a removal before the day is not one; a
    departure from an earlier trip does not put a climber on the next trip's roster; switching answers and back cannot
    wipe a dispute. Section 8 now asserts an organizer's removal AFTER the day is recorded (marked removed) and the
    removed member can still report. 39 assertions. Without 0525 the run stops at section 8's new column (measured).
  - **Section 10 rewritten for 0523 (second review, 2026-11-24):** a deleted crew's reports still group by trip; leaving
    after the day is still reportable with any answer; the organizer cannot disband in the window but can before the
    day; a second trip on one crew is its own trip; withdraw and re-file meets the same *I was there*, a different
    answer does not; a note after *I was there* keeps it; the window is [day, day+14] at UTC-12. Dates are built from
    the same UTC-12 "today" the functions use, so no assertion depends on the hour the run starts. 34 assertions.
    Without 0523 the run cannot even query its reply columns (measured).
  - **Section 10 (0522, review 2026-11-24):** a deleted crew's reports still group by trip and its *called off* still
    holds; leaving after the day is no departure; a note after *I was there* keeps the dispute; the window opens a day
    early and closes a day late. Run without 0522, all four fail (measured). 31 assertions. Section 8's fixture crew
    that a member leaves is dated TODAY now: leaving on the day is a bail, leaving after it is not.
  - **What it cannot see:** time. `now()` is real, so the 7-day reveal and the 14-day window are tested by ageing
    `updated_at` and choosing agreed dates relative to `current_date`, not by waiting.

- **A PRIVATE CREW'S ROSTER IS NOT PUBLIC (0426).** `crew_members` was `using (true)` from 0036 on; it now reads
  `crew_visible_to_me(crew_id)`. Two traps, both hit while writing it:
  - a policy on `crew_members` that subqueries `crews` runs under the CALLER's RLS on `crews` (organiser/members
    only), so a non-member reads NULL for every crew. The first draft's insert policy did exactly that and refused
    every request to join, listed crews too. Both lookups are SECURITY DEFINER helpers (`crew_visible_to_me`,
    `crew_is_private`).
  - any new SECURITY DEFINER reader of `crew_members` granted to anon/authenticated must answer only a caller on that
    crew, or check `not private`; `crew_listings` and `crew_share_preview` do the latter.
  **0496 closed the listed crews too**: `crew_visible_to_me` now answers only the organiser and row-holders for every
  crew, and the bucket `topo-photos` can no longer be LISTED by anyone but a file's owner or an admin (images load
  by public URL without RLS). The verifier below covers both.
  `scripts/oneoff/verify-0426-private-crew-pglite.mjs` replays every migration into PGlite and walks organiser,
  invitee, outsider and anon through a private and a listed crew (20 expectations, no live database).

- **A NOTIFICATION THAT NAVIGATES RENDERED AS INERT, because one screen derived "where does this
  go" TWICE and the two disagreed.** `NotifPanel` had an if/else chain for the CLICK and a separate
  boolean for the AFFORDANCE:

      const tappable = n.climberId!=null || !!n.tab || !!n.route || !!n.group;

  That list omits **`recap`** and **`goto`**, both of which the click chain immediately beside it
  handled. So a recap notification **navigated on tap while rendering no `→` and
  `cursor:"default"`** — a row that works and signposts itself as inert.
  - **FOUND BY READING A CI CAPTURE, not by a scan**, which is what the technique is for. In
    `Home:Unfinished-business-9` every ACTIVITY row is followed by `→` except one — *"Did your crew
    make Schoolroom on May 24? Mark who showed"* — and that is the seed's only `recap` alert. The
    one row without an arrow is the whole finding.
  - **THERE ARE THREE DERIVATIONS OF THIS ONE FACT**, which is why the fix is a helper rather than
    a longer list: NotifPanel's affordance test, NotifPanel's click chain, and **Home's own chain**.
    `notifTarget(n)` now returns a destination or null, and NotifPanel derives **both** the
    affordance and the dispatch from it, so they cannot disagree again.
  - **HOME IS LEFT ALONE DELIBERATELY, and the reason is recorded rather than assumed.** Its rows
    are `clickable()` unconditionally, which is honest ONLY because its chain ends in a fallback
    that opens this panel — not because its list of kinds is complete. Lose that fallback and Home
    inherits exactly this defect, so the probe pins it. It also navigates the app directly rather
    than delegating through `onGo`, so it shares the DESTINATION question and not the acting on it.
  - **The spread is CONDITIONAL now** (`{...(_t?clickable(…):{})}`), so a notification with no
    destination is not announced as a control that does nothing — the inert-control class this file
    holds at **zero**. None exists today (every seeded kind has a target), so that closes it
    latently rather than fixing a live instance, and the probe says so.
  - **THE INJECTION FOUND TWO HOLES IN THE PROBE RATHER THAN IN THE APP**, which is what a suite is
    for. Its Home assertion used a bare `includes()` on a string that occurs **twice** in the file,
    so deleting Home's fallback left the other occurrence and the case reported MISSED — this
    probe's own *"matched N times, so the assertion is about an unknown site"* trap, in the one
    assertion that had not guarded against it. It counts against Home's own chain now.
  - **AND THE SUITE NOW REFUSES AN EXPECTATION THAT MATCHES THE CLEAN RUN, because I made that
    mistake FIVE times in one session.** An expectation written against the text an assertion
    prints when it PASSES reports MISSED against a probe firing correctly, and this file already
    records the same error twice before today. Making it structural caught three of the five before
    a single run was wasted. It is exact here only because the probe's wiring failures carry a
    `[wiring]` marker so a failure never reads as its own pass — the sibling suite cannot use the
    check for exactly that reason and says so instead.
  - Its hand-run probe and injection suite (2026-08) are deleted: `check:notif-targets` replaced them on 2026-12-24, and Home
    no longer keeps a chain of its own.
- **FOUR MORE MAPPINGS NAMED A CLIMBER THE WAY THEY DID NOT ASK, AND THE OBVIOUS SWEEP WOULD HAVE
  MISSED THE WORST ONE.** `PARTNER_COLS` states the contract in its own comment — *"`show_name` is on
  every list that becomes a CLIMBER OBJECT, because `pubName()` decides between the display name and
  the @handle from it — a select that omits it makes the column arrive undefined, which reads as
  false, which silently ignores the climber's own setting."* #1619 fixed the HOOK and #1681 fixed
  `_asMember` for groups. Four more mappings **had the fields and dropped or forged them**.
  - **THE SWEEP TO RUN IS "does this mapping carry the fields", NOT "does this call `pubName`".** The
    four fail in three different directions and only one of them is a missing `pubName` call:
    - **A — the crew INVITE SEARCH pool hardcoded `showName:true` and then called `pubName(c)`.** It
      goes THROUGH the protective function with a forged input, so it publishes the real name of
      every climber in the results who turned the switch off **while reading as compliant at the
      call site**. Worse than skipping `pubName`, because nothing about the code looks wrong. This
      is the one a grep for missing `pubName` calls cannot see, and it is the widest audience —
      anyone can type a name into the crew invite search.
    - **B — `crewMemberById` dropped `username` AND `showName`**, so `pubName` fell through to a
      handle **derived from the real name**: *"Robin Belay"* → `@robinbelay`, which need not be
      theirs. That object feeds the chat header, the avatar strip, the safety brief and the trip
      recap. Same defect `RealClimberRow` already records, in a third place.
    - **C — the crew JOIN-REQUEST card rendered a bare `{c.name}`** for a real profile. The requester
      is a stranger to the organiser, which is exactly when a climber would have the switch off.
    - **D — the open-crew ORGANISER chip carried `username` but not `showName`**, so a climber who
      WANTS their name shown was always reduced to a handle. Under-claiming rather than a leak — and
      the same field, the same contract, and the reason the rule must be stated as *carry the
      fields* rather than *hide the name*.
  - **THE TWO HOOKS HAVE DIFFERENT SHAPES AND THE FIX DEPENDS ON WHICH.** `useProfilesByIds` MAPS
    camelCase (`showName: !!p.show_name`, additive since #1619), so B and D read `pr.showName`;
    `useProfileSearch` returns **RAW** rows, so A reads `rp.show_name`. Get that backwards and the
    field is `undefined`, reads as false, and **the fix is INERT while every call site still looks
    correct**. The probe pins the hook's mapping for that reason, and `hook-stops-mapping` is the
    injection case that matters most — it leaves all four call sites untouched and makes three of
    the four fixes do nothing.
  - **SECTION 4 IS THE LOAD-BEARING HALF.** A "fix" that made everything a handle satisfies every
    leak assertion above and quietly deletes a feature climbers opted into, so a climber with the
    switch ON must still be shown by **both** helpers, and a row with nothing usable must still
    degrade to a label rather than to empty.
  - `scripts/oneoff/probe-a-climber-is-named-the-way-they-asked.mjs` — 16 assertions, no browser, no
    DB, `pubName`/`pubFirst` lifted from source by balancing braces. Injection-tested **8/8**
    (`scripts/oneoff/inject-named-as-they-asked-cases.mjs`), each case proving its edit landed **by
    checksum** and restoring byte-identically. **Two must stay SILENT** — a comment quoting the
    forged constant, and the snake_case read in the invite pool, which is CORRECT there.
  - The usual *"refuse an expectation that matches the clean run"* guard is deliberately NOT the
    mechanism in that suite, and it says so: this probe prints the same LABEL on its ok line and its
    FAIL line, so every expectation legitimately appears in a green run. What protects against the
    mistake instead is matching **FAIL lines only** — an expectation written against passing text
    then never matches and the case reports MISSED rather than a false catch.
- **A REQUEST TO JOIN WAS A MEMBERSHIP, AND IT READ THE FLOAT PLAN.** `0036` writes the intended
  model into its own comment — *"crews holds float_plan/meet_place/meet_time (**sensitive** … 'shared
  with your emergency contact… can call for help if you're overdue'). **Base-table read is
  organizer-or-confirmed-member ONLY, never public.**"* — and `0068_crews_readable_by_invited_members`
  widened that SELECT to **any** `crew_members` row of **any** status, so an INVITED climber could see
  the crew they were invited to. That intent is right. What it also admitted is `pending`, which is the
  climber's **own request**, and `0086` let anybody insert one for themselves on **any** crew. `0180`
  closes both halves.
  - **THE COMMENT STATING THE MODEL STAYED IN `0036` WHILE THE POLICY MOVED AWAY FROM IT.** That is
    this file's own stale-bookkeeping class landing on a security model: the sentence describing the
    rule and the rule itself lived in different files, and only one of them was edited. When you widen
    a policy, the comment that states its model is part of the change.
  - **MEASURED WITH THREE REAL ACCOUNTS, never reasoned about**
    (`scripts/oneoff/probe-a-stranger-can-read-your-float-plan.mjs`). `0095`'s header already records
    why reading the SQL is not enough — an RLS subquery runs as the **calling** role, so a policy can
    *"look present, pass review, and enforce nothing"*, and the service role bypasses RLS entirely, so
    a service-key probe reports success either way. Before `0180`: control 0 rows, self-insert
    `pending` **201**, self-insert `invited` **201**, and the crew row came back with `float_plan`,
    `meet_place` and `meet_time`. Self-insert `confirmed` was **403**, which is the only reason the
    **chat** never leaked (`crews_messages` is confirmed-or-creator).
  - **THE CHAIN NEEDED NO INVITE AND NO OPEN CREW.** `crew_members` SELECT is `using (true)`, so crew
    ids are enumerable; `0086`'s `invited_by = auth.uid()` is satisfied on a self-insert by naming
    **yourself** as your own inviter, so on that branch it constrained nothing; and its `status <>
    'confirmed'` let a stranger award themselves `invited`. So: pick any crew id, seat yourself, read
    the safety document — vehicle, parking, emergency contact, departure and hard-return times.
  - **EACH HALF ALONE IS DEFEATED BY THE OTHER, which is why `0180` changes two policies.** Narrowing
    only the SELECT leaves a stranger claiming `invited`; constraining only the INSERT leaves them
    reading as `pending`. The first draft of the fix was the SELECT alone, and **the test found the
    hole, not the reading** — the `invited` self-insert walked straight through it.
  - **The INSERT now pins the STATUS, not the inviter.** A self-insert may be `pending` and nothing
    else: being *invited* is the organiser's act, and a climber who can write it for themselves has
    invited themselves. The organiser branch is untouched.
  - **The SELECT is now `status <> 'pending'`, which is the SAME predicate the app uses** (`crewInCrew`,
    #1687) — so the database and the screen answer *"who is on this crew"* the same way, rather than
    two derivations of one rule. Keeps `0036`'s organiser and confirmed member and `0068`'s invited
    member; excludes the one status a climber can mint for themselves.
  - **A POLICY CHANGE THAT ONLY DENIES IS SATISFIED BY DENYING EVERYTHING**, so the probe's sections
    4-6 are the load-bearing half and were green **before and after**: the organiser reads their own
    crew, a confirmed member reads the crew and the chat, an **invited** member reads the crew,
    `useMyCrewInvites`' `status=eq.invited&select=*,crews(*)` embed still resolves, and the app's own
    request-to-join (`dbAddCrewMember(id, uid, "pending")`) still returns 201. A requester loses the
    crew ROW and keeps the finder, which is served by `crew_listings` — a safe column subset by
    construction, untouched here.
  - **Three harness bugs read as app findings first**, all in the probe: a `409` that was the probe's
    own leftover membership row from the previous section colliding on the unique index (each attempt
    now clears it, so a refusal is attributable); `text` where `crews_messages` stores **`body`**, which
    returns 400 and reads as a policy refusal; and section 3 initially measuring the row left by section
    2's *successful* `invited` insert rather than a pending one. *An injection that produces a different
    failure is not a catch* — the same rule, applied to a live-database probe.
  - Verified by reading the LIVE policy text back out of `pg_policies` afterwards, not by trusting the
    apply: *existence is not agreement*, the rule `check:function-drift` exists for. `check:rls` green
    (127 policies checked).
- **`check:crew` also holds what a passed day may say** (2026-12-25): `crewStage` never calls an unlogged day *Climbed*, says when every
  proposed day has passed, and does not count a pick on a passed day as an answer. It cannot see `CrewCard`; the browser half is
  `scripts/oneoff/probe-crews-review.mjs`.
- **`check:crew` also holds who may invite** (2026-12-24): `crewMayInvite` is true for a crew's organizer only, and the four places that offer an
  invite (`PartnerSearch`, `ClimberProfileSheet`, `CrewFriendsView`, App's invite dialog) each call it. It counts calls, so a fifth place
  added without it is not seen. It also asserts that a day only its organizer can make does not read *Locked in*. The name `crewCanInvite`
  belongs to `lib/crewFit.js` (does this climber fit this crew): a second function of that name was a parse error only lint reported.
- **A CLIMBER WHO HAD ONLY ASKED TO JOIN COUNTED AS A CREW MEMBER, AND HELD A SPOT.** `#1554`
  introduced the third crew status and the comment beside `allConfirmed` states the rule outright
  — *"Someone who has asked to join is not in the crew yet"* — and **enumerates the four readers it
  was applied to** (`pendCrew` and three *"Remind all N"* expressions). Three more read the roster
  whole, and the enumeration is what made them findable: *an instance fixed by hand is not a class
  closed*, with the author's own list as the evidence.
  - **The heading** read *"Crew · 2 members"* for you plus one requester — live on CI's demo
    capture, beside a roster row saying *"Asked to join"*.
  - **`size` drives capacity**, so a requester consumed a spot. **At enough requests a crew reads
    "✓ Crew full — 3/3" while nobody has been accepted**, which stops other climbers asking — the
    worst of the three, and the one that is not merely cosmetic.
  - **The amber denominator** (*"1 of 2 confirmed"*) is latent: it needs an **invited** member and
    a **requester** at once, because `allConfirmed` — already fixed — gates whether it renders at
    all. #1554 identified that sentence as a symptom and fixed it by gating rather than at the
    count, which is why it survived.
  - **Fixed through ONE list**, `inCrew`, with `allConfirmed` expressed from it, so *who is in the
    crew* has a single definition. Three filters saying the same thing is how this codebase ended
    up with four grade parsers.
  - **The requester stays VISIBLE in the roster.** Only the counting changed — the organiser has to
    see somebody to accept or decline them, so dropping the row would be worse than counting it.
    The probe asserts that directly.
  - `scripts/oneoff/probe-pending-requester-is-not-a-member.mjs` — 12 assertions. It **lifts the
    predicate out of the source** rather than retyping it (a copy agrees with itself whatever the
    app does), executes it over rosters, and asserts every reader as **source**: a merge keeping
    `inCrew` and leaving one reader on `roster` restores that reader's defect with every expression
    assertion still green. That is the shape that bit #1643's own merge an hour earlier.
  - **AND THE SAME ENUMERATION FOUND SEVEN MORE, WHICH IS THE PART WORTH READING.** #1647 named
    the three readers it fixed; reading *that* list and looking for what it did not name found
    seven others still counting a climber who had only asked to join. **The count on the heading was
    the mildest of them** — the three worst are not counts at all:
    - **`risks` LISTED a requester's risk tolerance as the crew's**, and could flip an aligned crew
      to *"Risk tolerance: … — mixed; talk through your turnaround before you commit."* in an amber
      box. A **false warning on a safety surface**, which this file records everywhere else as how a
      real warning stops being read.
    - **The backcountry safety brief compared `done` against `roster.length`**, and a requester can
      never be in `safetyDone`. So *"Whole crew has reviewed the safety plan"* was **unreachable**
      for as long as any request stood — a readiness state a non-member could hold shut
      indefinitely, with the amber *"not everyone has reviewed"* standing in its place.
    - **`pendDay` — the variable IMMEDIATELY RIGHT of the `pendCrew` #1554 did fix, on the same
      line** — named a requester as somebody the crew was waiting on to pick a day.
    The other four are counts and control gates: the collapsed card's *"Ready · N climbers"* and its
    *"N/M confirmed"* denominator, the *"Usually free for everyone"* / *"No weekly slot works for the
    whole crew yet"* banner, *"Nudge N to pick a day"*, and the `roster.length>2` gate that decides
    whether a two-person crew is offered a removal **vote** instead of *"Just the two of you — use
    Leave below instead of voting someone out."* (Since 0590, 2026-12-02, that gate counts CONFIRMED
    members, and the vote is drawn only on a confirmed row, for a voter who is in, never on the
    organizer; an invitee gets *Withdraw invite* only. `check:crew` asserts both gates from
    `lib/CrewCard.jsx`, and `crew_vote_remove` refuses a vote on anyone not confirmed.)
  - **A NON-ORGANISER SEES THE WRONG NUMBERS WITH NO WAY TO UNDERSTAND THEM.** `dbJoinReqs` only
    surfaces the Accept/Decline card on crews **I organise**, while the pending roster row and every
    one of these counts renders for **every** member. So an ordinary member read *"3/4 confirmed"*
    above a row saying *"Asked to join"* and no control anywhere explaining it.
  - **SO THE USEFUL ENUMERATION IS THE OTHER ONE, and the comment beside `inCrew` now carries it.**
    Listing what was *fixed* is what left seven behind twice over; listing what deliberately keeps
    the whole roster is a **closed set**, so a new `roster` reader that is not one of these is a
    defect. Five: the member LIST, the weekly-availability **grid rows**, name resolution in the day
    chips and inside `GearTiers`, and the itinerary numerator — which counts people who HAVE an
    itinerary rather than measuring against the crew.
  - **The grid ROWS keep the requester and the banner above them does not count them**, and that
    asymmetry is the point rather than an inconsistency: seeing when somebody is free is how you
    decide whether to accept them, while *"works for the whole crew"* is a claim about the crew.
  - **Two measured NON-findings, recorded so they are not re-derived.** `GearTiers` takes `roster`
    only for `nameOf(id)`, so resolving a name maximally is correct. And `kit` — `roster.flatMap(p
    => p.gear || [])` — is **defined and read by nothing**: dead, not wrong.
  - **A SECOND `inCrew` SHADOWS THIS ONE, and it is an id-PREDICATE rather than the array.** The
    invite-member block declares `const inCrew=id=>crew.members.some(...)`, spanning ~730243-732906.
    None of the seven sites falls inside it — **checked by brace-matching before any edit**, not
    assumed, because this file already records `clickable` being shadowed by a boolean and taking
    out a whole panel with *"clickable2 is not a function"* while `check:refs` stayed green.
  - The probe grew to **27 assertions** across five sections, and **section 5 is the load-bearing
    one**: a fix that only ever moves readers onto `inCrew` is satisfied by sweeping the deliberate
    four as well, which would hide a requester from the organiser who has to accept them.
    Injection-tested **6/6** (`scripts/oneoff/inject-roster-reader-cases.mjs`), each case proving
    its edit landed **by checksum** and restoring the file byte-identically; the over-reach case
    must fail on section 5, and a comment quoting the pre-fix expression must stay **SILENT**.
    The harness captures the clean run first and refuses any expectation that already matches it.
- **...AND THE ENUMERATION STOPPED AT THE COMPONENT WHILE THE RULE DID NOT: TEN MORE READERS, IN
  TWO FILES, OUTSIDE `CrewCard`.** Every sweep above was scoped to that component's local `roster`
  — #1554 named four readers, #1647 read that list and found three, #1664 read THAT list and found
  seven — so all fourteen fixes landed inside one component while `crew.members` is read whole in
  ten other places — four in core (the Partners chip, the invite-to-your-crew cap filter, the inbox
  preview, `isReady`) and six in `ClimbMatch.jsx`. **A closed list is only closed over the SCOPE somebody actually swept**, and
  the scope was never stated. Fixed by exporting the rule (`crewInCrew` / `crewSize` /
  `crewAskedToJoin`), the `seedIdentity()` shape this file already records: *it was inline before,
  so it existed in exactly one place and every other reader had to re-derive it — and one did not.*
  Here ten did.
  - **FOUND BY READING A FRESH `ui-screens` CAPTURE, NOT BY DIFFING ONE**, which is what the note
    on that technique says to do. Partners rendered Sam as **"✓ On crew"** for the Octopussy crew
    while the Crew tab one tap away rendered Sam as **"Asked to join"** — two screens, one crew,
    two answers, both from the same `crews` array. Nothing in the repo compares them.
  - **THE WORST IS NOT A COUNT, and it is the twin of the `risks` fix #1664 made one component
    over.** `safetyMembers` fed `analyzeAlignment`, which raises a **critical** flag —
    *"Conservative and Aggressive members in same party. Explicit conversation required before
    confirming."* — from every listed member's risk tolerance, and gates *"Team Ready to Climb"* on
    all of them having answered the questionnaire. So **a stranger's REQUEST to join could put a
    critical safety flag on your crew naming a conflict with somebody who is not on the trip, and
    hold the ready state shut for as long as the request stood.** A false warning is how a real one
    stops being read. Different screen, different variable, different FILE — which is precisely why
    a sweep scoped to `roster` could not reach it.
  - **`isReady` HAD IT TOO, so the Crew tab disagreed with itself.** The crew card's STEPS panel
    read *"✓ Crew — Everyone has confirmed they're in"* off `inCrew` while `isReady` required every
    `members` row to be `confirmed`, so the same crew badged **"Forming"** in the quick list. It has
    the widest reach of any consumer here (the Ready badge, the profile invite list, the archive
    test), which is why one line moved the most.
  - **THE SIZE WAS WRONG TWICE OVER, and writing the rule once is what removed the second half.**
    `members` carries a `climberId: 0` row on a DB-hydrated or app-created crew and **not** on three
    of the five seed crews, so `members.length` is one convention and `members.length+1` is the
    other and **each is wrong for half the data**. The invite prompt used the second: for
    `crew_seed_octo` it read *"3/3 climbers"* — a requester counted, and **you counted twice** — for
    a crew of one. The comment beside `activeCrewOthers` records fixing exactly that double-count in
    the chat header (*"a crew of two people announced three"*) and it survived here. `crewSize()`
    counts YOU once plus the others who are in, which is what every call site meant; every caller is
    a crew you are in (*"one of your crews"*, *"crews you run"*), and that is asserted.
  - **A REFUSAL WITH A FALSE REASON is worse than a wrong number.** The invite prompt answered
    *"Sam is already in your crew for this climb"* and offered **Go to crew** — and the ACTION is
    right, because accepting them is what you do there. Only the sentence was false, so only the
    sentence changed. Same shape as `check:preview-claims`: make the copy describe what is true
    rather than rewiring a control that already works.
  - **THE INVITE BUTTON STAYS SUPPRESSED FOR A REQUESTER, DELIBERATELY.** The tempting reading of
    this rule is *"they are not a member, so offer to invite them"*. Inviting somebody who has
    already asked is the wrong action; accepting them is. So the chip says **"Asked to join"** in
    amber — the crew card's own wording — and no new control was invented. **The same expression
    does two different jobs** (*is this person on the crew* versus *should I offer to invite them*),
    which is exactly why the enumeration matters more than the fix.
  - **The CLOSED list is the useful one**, and it is written beside the helper rather than as a list
    of what was fixed — the fixed list is what left readers behind three times. Five readers keep
    the whole roster on purpose: the crew card's member **LIST**, the invite sheet's own pool and the
    `addable` connections beside it (you must not be offered somebody who has already asked), the
    per-crew **profile lookups** (you need their profile to draw the roster row), and the organiser's
    **join-request** surface. Probe section 4 pins all five, and it is the load-bearing half: a rule
    that only ever removes requesters is satisfied by removing them everywhere, which would hide a
    requester from the organiser who has to accept them.
  - **TWO THINGS ARE REPORTED, NOT FIXED, because each is a DIFFERENT rule and mixing them in would
    make this change unreviewable.** The crew **chat** participant strip and header (`"You + N
    climbers"`) list everyone, and `crews_messages`' select policy — read from `0042`, not from
    prose — is `m.status = 'confirmed'` **or the creator**, so an `invited` member cannot read the
    chat either. That is a stricter rule than *non-pending* and it is a claim about privacy, so it
    wants its own change with the migration cited. And the **"Crew ready!" celebration** is a second
    derivation of readiness sitting beside `isReady` with different guards; only its pending
    blindness is fixed here, because consolidating it would change WHEN the celebration fires.
    **Consolidated 2026-12-25:** it fired over a card reading *safety check (0 of 3)*, so it now reads `crewStage`
    and marks only a change from not ready to ready; `isReady` takes `backcountry` and wants the safety checks too.
  - `scripts/oneoff/probe-a-requester-is-not-on-the-crew.mjs` — 26 assertions, no browser, no DB. It
    **lifts the three helpers from source** by balancing braces (a retyped copy would agree with
    itself whatever the app did, which is the whole question), executes the rule, and asserts all
    twelve readers as **SOURCE** beside it: a merge that keeps the helper and leaves one reader on
    `crew.members` restores that reader's defect with every execution assertion still green.
  - **The injection found a real robustness hole in the probe rather than in the app**, which is
    what a suite is for. The lift anchored on `^function` at the start of a LINE, so a comment
    written beside the helper made the probe report **ANCHOR LOST** — a probe refusing to run
    because somebody documented the thing it checks, the `check:ci-cancel` trap. It balances braces
    now, skipping string contents. Injection-tested **9/9**
    (`scripts/oneoff/inject-requester-not-on-crew-cases.mjs`), each case proving its edit landed **by
    checksum** and restoring the file byte-identically. **Two must stay SILENT**, and one case had
    to be re-aimed at the probe's FAIL text rather than the text an assertion prints when it PASSES
    — the mistake this file already records twice, made a third time and caught by the harness's own
    refusal to accept an expectation that matches the clean run.
- **THE "NEXT MEETUP" WAS THE EARLIEST ONE, NOT THE NEXT ONE — three copies of one expression, and
  the group calendar contradicted its own heading.** Both group surfaces rendered
  `(events[cl.id]||[]).slice().sort(byDate)[0]` under the label **"Next meet"**, with no test for
  whether it had happened, so a group whose meetups are all behind it advertised its **oldest** as
  upcoming. Seen on a CI `ui-screens` capture as **"Next meet Jun 27"** and **"Next meet Jun 28"**,
  rendered on **4 September**.
  - **The upcoming rule was NOT invented here.** `daysUntil(d) >= 0` is the app's own test, already
    used for crews in `upcomingClimbs` two hundred lines away. `nextMeetup(evs)` in core is that
    rule applied to events, and **today counts as upcoming** — a meet this evening has not gone.
  - **A THIRD COPY EXISTED AND THE PROBE FOUND IT, NOT THE SWEEP.** The group's
    **"Calendar · upcoming events"** listed **every** event oldest-first, so an upcoming calendar
    opened with a meetup from June. The probe asserts the pre-fix expression is gone from the file
    rather than only that the two known sites were fixed, and that assertion failed on its first
    run. *A fix keyed on the sites you found is not a fix for the expression.*
  - **FILTERING THE CALENDAR MADE THE EMPTY STATE FALSE, so the copy gained a branch in the same
    change.** *"No events scheduled yet — plan the first one"* is true of a group that has never
    held one and false of a group that has held four; `groupEventsEmptyLine(total, upcoming)`
    returns *"No upcoming events — plan the next one."* for the second. **A fix that trades one
    wrong claim for another is not a fix**, which is why both branches are asserted and asserted to
    DIFFER — a rewrite collapsing them satisfies any test that only checks one.
  - **Both helpers are pure functions in core for the reason `stateCatalogLine` is**: all three call
    sites live inside `App`, which no SSR guard stands up, so the branches are **executed** while
    the wiring is asserted as **source** beside them. That split matters here — a merge keeping the
    helpers and dropping a call site restores the defect with every branch assertion green, and
    `audit:silent-reverts` says in its own closing caveat that it cannot see a change of this shape.
  - **Not made a build gate.** The class is a date claim on ONE feature, the surfaces are gated on
    group events (client state today), and the probe needs an esbuild bundle it does not share with
    a sibling. `scripts/oneoff/probe-next-meetup-is-ahead.mjs` — 14 assertions, no browser, no
    database, dates built relative to today so it cannot rot into a fixture about 2026. Promote it
    if a second date-labelled surface joins the class.
- **THE GROUP PAGE IS TABS, AND OUTSIDERS SEE ONLY A COUNT (2026-10-14; roster rule settled 2026-10-21).** The
  `openGroupId` view was one scroll holding the hero, rules, notifications, the calendar, the
  roster, the moderation queues and the discussion. It is now a hero (name, *Private/Public group
  · N members*, Join and + Invite) over the tabs **About · Discussion · Events · Members**
  (`groupPageTab`, kept per group as `{gid, tab}`). A member lands on Discussion and anyone else
  on About, because a real group's posts are members-only (0230).
  - **Members shows the roster to the group's members and moderators, a COUNT to anyone else**
    (`_canSeeRoster` = joined || isMod; RLS enforces it since 0318, #2476). Step 3 first showed
    the roster to managers only; when it met #2476 on main the owner chose main's rule (2026-10-21).
    Member requests and the banned list stay under `isMod`. An outsider sees *"N members"* (or
    nothing, when the group row carries no count) and *"Only members can see who's in this group"*.
    The **Moderators strip** and *"N of your friends are in this group"* are gone from the page.
    `_memN` is still the one count: the hero and the roster heading read it, and it is null only
    for an outsider of a DB group with no stored count, which both readers handle.
  - **Managers' tools sit beside what they change**: Make public/private and Group settings on
    About, requests and bans on Members, the *Reported* queue at the top of Discussion.
  - **The two sheets (`reactPickerFor`, `postMenuFor`) render outside the tab switch**, because
    `scripts/lib/overlay-scaffold.mjs` opens them with only the group around them.
  - **The "Next meetup" line on the group page is gone**: Events is its own tab and lists it first.
    The Groups hub's cards still call `nextMeetup(`, so the oneoff probe's count of call sites is 2
    again.
  - **One palette**: no per-group `cl.accent` and no `groupJoinTone` (deleted, nothing else read
    it). The single accent is `C.blue`; amber/red/green section and badge colours went neutral.
    Destructive actions (Delete/Remove post) and the safety notice keep their colours.
- **A GROUP POST IS FACEBOOK'S CARD (2026-10-15).** Header: avatar, name, the day **and time**
  through `groupPostWhen` (the climber's date preference; the old card spelled English month names
  by hand, which `check:date-locale` cannot see because it reads only `toLocale*String` calls), and
  a ⋯ button. Then the text (long posts clamp with *See more*), the photo grid, a counts line
  (reaction emoji + total, *N comments*) and one row: **Like · Comment**.
  - **Like is the 👍 reaction (`solid`).** A tap toggles it; resting the mouse on it, press-and-hold
    or right-click opens **the reaction bar**, and so does the reaction count, so **no reaction needs a
    long press** (a keyboard can reach all of them). **The bar is Facebook's (2026-11-05**, owner: "Emojis
    for comment and discussion reactions should be added back … more like how Facebook does it"):
    `ReactionPicker` is a floating pill of the 21 emoji (`REACTIONS[].e`), seven to a row, **no word
    under each** (the word is the button's `aria-label`), anchored over the control that opened it,
    your pick on a blue disc, the pointer swelling the one under it; nothing dims, a tap elsewhere,
    Escape or a scroll closes it, and one the mouse opened closes when the mouse leaves. It is
    `role="group"`, not a dialog, so the overlay scaffold no longer lists `reactPickerFor`.
    `reactionTrigger` (same file) is the handler set that makes a button behave as Like does. The
    count line stacks the top three emoji on small discs (`reactionEmoji`); the button shows your
    emoji and its word once you have reacted, as Facebook's turns into *Haha*. Between 2026-10-25 and
    then the picker was a bottom sheet of line icons over words. Like carries `aria-pressed`, Comment `aria-expanded`:
    `check:selected-state` measures that row behind the `postMenuFor` overlay.
  - **Photos: 1 full width, 2 side by side, 3 as one wide over two, 4 as a square, 5+ as a square
    whose last tile is "+N"** and shows them all. There is no photo viewer yet, so "+N" must reveal
    the rest in place; a "+N" that hid them would make photos unreachable.
  - **A post holds at most 8 photos**: 0230 CHECKs `group_posts.photos` at 8, and the composer had no
    cap, so a 9th photo failed the whole post as *"Couldn't post that"*. The composer counts
    *Photos · N of 8* and refuses past it.
  - **Sort is a dropdown: Most relevant · Recent activity · New posts**, under the pinned posts
    and over the ones it orders. Most relevant = (1 + reactions + 2 × comments) ÷ (age in days +
    2)^1.5; Recent activity = the newest comment, else the post. Comments are read only for the
    OPEN group, which is the only place these sorts run.
  - **Saved left the sort.** Save/Unsave is in the ⋯ menu, and **Groups › Your groups › Saved posts** (Your activity until 2026-12-02) lists
    *Saved posts*, gated on `myPostSavesQ.isError` so a failed read is not "nothing saved".
  - **Block is in the ⋯ menu of someone else's post** (Apple 1.2: block an abusive user from the
    content). A **blocked climber's posts leave the feeds you read** — the Discussion,
    For you, Your activity and the unread count — through `groupPostByBlocked`. They stay in
    the page's own `posts`, because the Reported queue reads that list to tell a removed post from
    a live one. Their **comments** are not filtered yet: that is the Comments redesign's job.
- **A SHARED POST IS A LINK, NOT ITS WORDS (2026-10-15).** The card's third action, **Share**, opens
  `sharePostFor`: *Copy link*, *Send to a friend* (`connections`, through `sendMsg`) and *Send to a
  crew* (`activeCrews`, through `sendCrewMsg`). The owner chose in-app sending only.
  - **The message is "Shared a post from <group>: <link>" and nothing else.** A real group's posts are
    members-only (0230); putting the post's text in a direct message would hand it to someone the
    group never admitted. The sheet says so.
  - **The link is `?group=<id>&post=<id>` (`groupPostLink` in core)**, read once at load beside
    `?route=` and `?list=` and then removed from the address bar. It sets `groupLink`, which **waits**
    for a session and then for `myGroupsQ`. A group missing from that list is private or gone; RLS
    cannot tell the two apart, so the toast names both and never says "deleted" alone. A group you
    are not in opens on About and asks you to join (or says your request is waiting).
  - **Only a feed read AFTER the link was opened may say the post is gone** (`dataUpdatedAt >= at`,
    after a `refetch`): the cached feed predates a post shared a minute ago. A found post is
    scrolled to (`scrollMarginTop` clears the sticky header) and outlined for 2.6s (`groupPostLit`).
  - **In a chat, only this app's own links are tappable** (`chatText` in core, used by
    `MessageRow`): chat text is climber-written, and a tappable link to anywhere else is what a
    phishing message needs. A group link shows as *View the post ›*; App catches the tap through
    `data-cm-applink` and opens it in place, while the href alone would still load it.
  - **The sheet is registered in `scripts/lib/overlay-scaffold.mjs`** with the same `prep` as
    `postMenuFor`: it lives inside the group view and looks its post up in that view's `posts`.
- **EVERY THREAD IS FACEBOOK'S (2026-10-15).** `Comments` in core is the ONE thread component: routes
  and their five tabs, areas, trip reports, photos and group posts. A change there reaches all of them.
  - **A comment is a grey bubble** (name + words), with a small line under it: *time · Like · Reply ·
    React*. Reactions are a pill at the bubble's edge (the top emoji stacked, `reactionEmoji`) that
    opens the reaction bar; Like opens it on hover, hold or right-click too (`reactionTrigger`), and
    React shows the emoji you gave with its word. Edit, Delete, Report, Remove and **Block** live
    behind ⋯ (`menuFor`, a portalled sheet at z 9700, the bar's depth, state local to `Comments`
    so the overlay scaffold, which reads App's state, has nothing to register).
  - **Time is `commentWhen`**: *now / 5m / 3h / 2d*, then a date through `DLOCALE`; a tap spells out
    the day and time. Replies have a time now. `ago()` printed fixed English and stays for other callers.
  - **Sort: Most relevant (default) · Newest · Oldest.** Relevant = reactions + likes + 2 × replies,
    newest breaking ties. Replies fold behind *View N more replies* past two; the latest stays shown.
  - **Blocked authors leave every thread** (`blockedIds`; App passes `blocked`'s ids to all nine App
    mounts, `RouteDetail` and `TripReport`), and so do the replies under one of their comments. The thread
    counts what it hid. **Block** (`onBlock` → `blockClimber`) needs an author with an account.
  - **Kept for the guards:** the composer's `ariaLabel="Add a comment"` (a one-off probe matches it),
    `"Reply to "+name` on the reply box (`check:a11y-names`), and the reaction entry point is a real
    named button (*Add a reaction* / *Your reaction: …. Choose a different reaction*), which `check:clickable` records was once
    inert on Enter. Like carries `aria-pressed`; Reply and *View N more replies* carry `aria-expanded`.
- **`check:mutual-friends`** asserts that a mutual friend is **real**, **named the way they asked**,
  and **counted as the list that renders**. Static (one esbuild bundle of core plus two Babel
  parses — no browser, no database), so it sits in `npm run build`.
  - **THE FEATURE WAS A STUB AND EVERY ENTRY POINT WAS CORRECTLY GATED OFF IT, which is why nothing
    ever reported it.** `mutualIds()` took **no arguments** and returned a literal `[]`, so
    `mutualCount()` was 0 for every climber, always. Every consumer renders as
    `mutualCount(...) ? control : null`, so the *"N mutual friends"* row never drew and the **Mutual
    friends sheet had no reachable entry point in the app** — only `?z=mutualModal`, the overlay
    guards' own opener, could mount it. The feature was **ABSENT rather than lying**, so no honesty
    guard could see it, and `audit:silent-reverts` correctly says nothing: `git log -S` shows it was
    never implemented, so nothing was reverted.
  - **IT HAD ALREADY COST A PR.** #1637 corrected the sheet's subtitle — a real string defect, on a
    surface with no reachable entry point. The walk that found it opens overlays **by name**, which
    is exactly how an unreachable modal looks reachable. *Before fixing copy found by an overlay
    walk, check the surface has an entry point that can render.*
  - **IT COULD NOT BE DONE CLIENT-SIDE, AND THAT IS THE WHOLE DESIGN.** `0087` says it outright —
    *"Read: only the two people involved. A connection is not public."* — so the other climber's
    edges are unreadable from the app by construction and **no client-side query can compute the
    intersection**. `0182` supplies a `SECURITY DEFINER` function, the same escape `0095` took.
  - **THE SAFETY PROPERTY IS INHERENT RATHER THAN BOLTED ON.** Whatever ids are passed, the result
    is a subset of the CALLER's own accepted connections — the function can never return a climber
    the caller does not already know. So the most a caller learns by passing many ids is *which of
    their own friends know those people*, which is what a mutual-friends feature IS. The array is
    capped at 64 so a friend list cannot be swept in one call.
  - **BLOCKS ARE HONOURED OR THIS IS A WAY AROUND ONE**, and `profile_owner_blocked_me` is reused
    rather than re-implemented — a second copy of a block test is how two of them drift.
  - **`set search_path = public, pg_temp`, never `= public`**, which READS AS PINNED AND IS NOT.
  - **REVOKING FROM `public` LEFT `anon=X` STANDING, and reading the ACL back is what showed it.**
    Postgres grants EXECUTE to PUBLIC and Supabase's default privileges ALSO grant it explicitly to
    `anon` — an explicit role grant a revoke from PUBLIC does not touch. A signed-out caller could
    not have learned anything (`auth.uid()` is null, so the caller's own friend set is empty), but
    *"it happens to return nothing"* is the wrong footing for a definer. **Read `proacl` after
    applying one; a `grant` that looks right in the file may not be what landed.**
  - **PROVEN WITH THREE REAL ACCOUNTS, because two is not enough to have a mutual friend.**
    `scripts/oneoff/probe-mutual-connections-with-three-real-accounts.mjs` — 9 assertions, service
    key for account creation only, every read and write under test on the anon key plus that
    climber's own JWT. Connections are made the way the app makes them (request, then accept), never
    written as `accepted` with the service key, which would manufacture a state RLS refuses.
    **The CONTROL runs first and is the non-vacuity proof**: with nothing connected the same call
    returns nothing, so the later result is attributable. It also asserts the block is
    **one-directional** — the climber who did the blocking still sees theirs — because every
    deny-side assertion is equally satisfied by a function that quietly returns nothing.
  - **THE HELPERS TAKE RESOLVED FRIEND OBJECTS, NOT IDS, and that removed a latent defect rather
    than merely tidying.** `mutualFirstNames` did `CLIMBERS.find(x => x.id === f)` — an INTEGER seed
    lookup that matches no uuid — so on a real account every mutual friend would have silently lost
    their name. Names now go through **`pubFirst`**, or the feature publishes the real name of a
    climber who asked to be shown as a handle: the *named the way they asked* class, which has
    already caught four mappings.
  - **A MUTUAL FRIEND'S PROFILE IS ALREADY IN HAND**, so nothing is refetched: by definition they
    are one of the caller's own accepted connections, and `useMyConnections` already selects
    `show_name`. Resolving from that list is what lets the helpers name them without re-deriving
    the show-name rule somewhere new.
  - **SEED IDS MUST NEVER REACH A `uuid[]` RPC.** PostgREST answers a type mismatch with a **400**,
    so an unfiltered ask set does not degrade for the seed rows — it takes mutual friends down for
    every real account too. The guard asserts a **COUNT EQUALITY** (every id added to the ask set is
    string-checked) rather than the presence of one such test: with four sources feeding it,
    *"at least one is guarded"* is satisfied while three are not, and the injection case reported
    **MISSED** against the presence version.
  - **IT PARSES RATHER THAN STRIPS, AND THAT IS A DEFECT THIS GUARD SHIPPED WITH FOR ONE
    ITERATION.** The first version blanked comments with the obvious `/\/\*[\s\S]*?\*\//g`. A
    comment-opening sequence inside a **string literal** starts a phantom comment running to the
    next real terminator, so that strip removed **23.7% of `ClimbMatch.jsx` and 49.1% of
    `lib/db.js`**, took `<FullProfile` from 2 occurrences to **0**, and reported a correctly-wired
    call site as MISSING — the direction that sends an author to "fix" working code. CLAUDE.md
    already records the identical strip eating 21% of `RouteDetail.jsx` and calling a live flag
    dead. **An AST does not see comments at all.** One injection case is a comment quoting the
    forbidden shapes and must stay SILENT, which is what pays for the rewrite.
  - **`fedge()` IS REMOVED**: declared, exported, and called by nothing.
  - **AUDIT 2026-11-25: EVERY CHECK WAS GREEN WHILE THE ROW COULD NOT DRAW FOR A STRANGER.** The
    guard proved each screen was HANDED the map; it never asked whether the climber a row is drawn
    for was ever ASKED about. The ask set was friends, incoming requests and the open profile, so
    the Find-partners cards and the People-you-may-know cards (strangers by definition, the people
    a mutual row is FOR) never had one, and the suggestion cards could name none of their mutual
    friends. Section **2b** now asserts each source: `mutualExtra` (the ids `PartnerSearch` reports
    from `_cardIds` through `onAskMutuals` → DiscoverTab → App's `askMutualsFor`) and `pymkQ.data`,
    each read as a `(x||[]).forEach` SOURCE — a bare-name test passed an injection that deleted the
    source, because the useMemo dependency array names both. `pymkQ` moved above `_mutualAsk` (a
    `const` read inside an earlier useMemo is a TDZ throw at render).
  - **THE SQL ANSWERS NOTHING FOR AN ASK OVER 64, AND THE HOOK SLICED TO 64.** With partner cards in
    the set the cap is reachable without a large friends list, and the slice silently dropped
    whoever sorted last. `useMutualConnections` now asks in chunks of 64 (`Promise.all`, any chunk's
    error throws) and holds the same account's previous answer as `placeholderData`, so rows on
    screen do not blink out each time a card scrolls in. Asserted: no `].slice(0, 64)`, a `+= 64`.
  - **THE SUGGESTION CARD'S COUNT WAS A SECOND DERIVATION (`0545`).** `people_you_may_know()` counted
    friends-of-friends through EVERY friend, while `mutual_connections()` drops one with
    `mutuals_visible` off — *"2 mutual friends"* on the card, one name on the profile a tap later,
    and a number that counted the friend who asked not to be shown. Its `fof` CTE now joins the
    friend's profile on `mutuals_visible`; the guard reads the NEWEST definition's `fof` CTE.
    Live-proven by `probe-mutuals-visible-switch.mjs` (now 10 assertions: B leaves A's suggestions
    while C hides, and comes back with `mutuals = 1` when C turns it on — the control).
  - **THAT PROBE HAD ROTTED**: it PATCHed `profiles` with `return=representation`, which asks for
    columns a climber cannot select since 0434's column grants, and died 42501 before its first
    real case. It now writes as the app does (`return=minimal`, read back through `my_profile()`).
    A hand-run probe is not a guard: nothing tells you it stopped running.
  - Fails **closed**: a bundle that does not build, any of the five helpers missing from core's
    exports, either app source unparseable, a missing `useMutualConnections` or `_mutualAsk`
    (`ANCHOR LOST`), a migration that strips to nothing, no migration adding `mutuals_visible`, no migration defining `people_you_may_know` or its `fof` CTE, and fewer than **36** assertions run (38 on a clean run).
  - Injection-tested **10/10** (`scripts/oneoff/inject-mutual-friends-cases.mjs`), each case proving
    its edit landed **by checksum** and restoring the file byte-identically. **Two must stay
    SILENT.** The harness's usual *refuse an expectation that matches the clean run* check is
    **inverted here**, and the reason is a property of this guard rather than a weakening: it prints
    the same LABEL on its `ok` and `FAIL` lines, so every legitimate expectation appears in a green
    run and the blanket refusal rejects all of them — it fired on the first case. Judging matches
    **FAIL lines only**, and the refusal is turned round: an expectation must NAME an assertion the
    guard actually makes, which still catches the typo'd case that can never fire.
  - **A CASE REPORTED MISSED WHILE THE GUARD WAS INNOCENT**, for the reason this file records
    elsewhere: `String.replace` with a STRING pattern replaces only the FIRST occurrence, and the
    first `set search_path = public, pg_temp` in that migration is inside its own header. The
    checksum moved, the case reported `landed=true`, and the function was untouched. *Checksum
    movement proves an edit happened, not that it was the right one.*
  - **THE DOCUMENTS MOVED IN THE SAME CHANGE**, because this is an un-gating: a fact that reached
    nobody now reaches other climbers. What is disclosed, stated precisely rather than glossed: that
    **a climber the reader is already connected to is also connected to the climber whose profile
    they are viewing**. No identity is revealed that the reader did not already have — every name
    shown is one of their own connections — but the EDGE is, and neither party published it to them.
  - **THE PRIVACY SWITCH EXISTS NOW (`0184`), and this bullet used to say it did not.** It read
    *"no privacy switch was invented … needs the definer to filter on a column that does not
    exist"* — correct for one day, and exactly the stale-bookkeeping shape this file records
    everywhere else: a stated gap that has since closed sits in the worklist looking like work.
    The user approved it; `profiles.mutuals_visible` is that column.
  - **ONE COLUMN, FILTERED AT TWO POINTS, because two different climbers have an edge revealed by
    any row** — the person **NAMED** (they learn C knows B) and the profile being **OPENED** (they
    learn B's connections). So `mutuals_visible` is joined twice in `mutual_connections`: turn it
    off and you are not named as a mutual on anybody's profile, AND your own stops showing a reader
    who you both know. Dropping either half leaves somebody who opted out exposed on one of the two
    surfaces, and **no render can see it** — the map just comes back fuller, which looks like the
    feature working. Both halves are asserted.
  - **IT GOVERNS EXPOSURE, NOT ACCESS, and that asymmetry is deliberate rather than an oversight.**
    Hiding yourself does not blind you, which is how `resume_public` and `show_on_ranks` already
    behave. Reciprocity (*"hide yours and you lose theirs"*) is a defensible product rule and a
    DIFFERENT one; it would need its own sentence in the documents, so it was not smuggled in.
    Probe section 4 pins it, because it is the half most likely to be "fixed" into reciprocity by
    somebody who has not read `0184`'s header.
  - **DEFAULT TRUE, AND `0110` IS THE PRECEDENT THAT ARGUES THE OTHER WAY** — so the migration
    states the comparison rather than asserting the answer. That one flipped `discoverable` to
    default **false** because *"being listed is the direction that cannot be walked back"*; what
    made it urgent was exposure level — production autologin put a real climber's **name, handle
    and city in front of ANONYMOUS VISITORS on the open web**. This is not that: the RPC needs
    `auth.uid() is not null` and is granted to `authenticated` only, and every name it returns is
    already one of the reader's own connections. By exposure it sits with `resume_public`,
    `show_on_ranks` and `photos_public`, all three `not null default true`. The one column that
    defaults FALSE is `show_name`, where the default would publish a legal name. **If that trade is
    ever judged wrong, `0110` is the model: change the default AND reset the existing rows**,
    because the accounts that never opted in are precisely the ones at issue.
  - **NOT NULL, so there is no third state** for the switch, the filter and the documents to
    disagree about. `resume_public` needs its `!== false` / `!!` asymmetry precisely *because* it
    can be absent. Were this ever made nullable the bare `pm.mutuals_visible` evaluates NULL as
    false and **hides**, which is the safe direction by construction.
  - **THE GUARD WAS READING THE WRONG MIGRATION THE MOMENT A SECOND ONE EXISTED.** It picked its
    file with `.find((f) => /mutual/.test(f))` — the **oldest** match — and `create or replace`
    means the live function is whichever migration defines it **last**. So once `0184` landed, a
    first-match scan would have gone on asserting against `0182`: green, against a body the
    database no longer runs. It filters to files that actually DEFINE the function, sorts, and
    takes the last. **A guard that names its input by a substring has a clustering key, and a
    second file changes what it can see.**
  - **`read()`'s LENGTH FLOOR IS FOR A FILE YOU ASSERT AGAINST, NOT A DIRECTORY YOU SCAN.** Pointed
    at all ~185 migrations it tripped on a 340-character one and killed the run. `readRaw` scans;
    the file the scan SELECTS still goes through `read()`, so the protection is where it belongs.
  - **THE DOCUMENTS NAME THE CONTROL, and the guard asserts it in both.** A privacy document that
    describes the exposure and not the switch is the half-told version — and `check:policy-claims`
    asks the **opposite** question (does a surface claim a control the app LACKS), so it is
    structurally blind to a control the app HAS going undescribed.
  - **PROVEN ON THE LIVE DATABASE WITH THREE REAL ACCOUNTS**
    (`scripts/oneoff/probe-mutuals-visible-switch.mjs`, 8 assertions). The service key creates the
    accounts and touches nothing else; every read and every write under test goes through the anon
    key plus that climber's own JWT, because whether a climber can set their **own** preference
    under RLS is part of the question. **Every suppression is sandwiched by a control** — the row
    is asserted present, the switch goes off, the row is asserted gone, the switch goes back on and
    the row is asserted returned — so the disappearance is attributable to the flag rather than to
    a broken function, a connection that never landed or an expired JWT.
- **"1 VIEWING NOW" WAS COUNTING THE READER, on every DB-backed route, permanently.** The route
  page's social strip is four chips, and `presence.count` was `entries.length` — every tracked
  presence **including your own**, since you call `track()` — while the `viewers` list beside it
  filtered you out. So **one strip carried two rules about whether the reader is in it**: the number
  counted you and the avatars did not. A climber alone on a route read a pulsing green **"1 viewing
  now"** with no avatar next to it, and the whole strip is `clickable(() => setTab("partners"))`, so
  it is an invitation to go and find the person it just invented.
  - **CONFIRMED ON A REAL RUN, not reasoned about.** CI's `ui-screens` capture of `route:Overview`
    shows *"1 viewing now"* and **zero** viewer avatars, from a walk that is the only client on that
    route. The chip is gated `{vw ? … : null}` and `vw` could not be 0 while the channel was
    subscribed, so it was on for **every** climber on **every** route, always.
  - **THE OTHER THREE CHIPS ARE ABOUT OTHER PEOPLE, WHICH IS WHAT MAKES THIS A MISS RATHER THAN A
    MISSING CONVENTION** — the same argument the résumé's demo-verify tick turns on. `popInterest`
    filters seed `CLIMBERS`, which `ME` is **not in**; open crews are ones you are not on; and an
    ascent logged is an ascent logged. *"Viewing now"* was the outlier.
  - **THE FIX IS ONE EXCLUSION, NOT A SUBTRACTION.** `presenceSplit(entries, myId)` in
    `lib/presence.js` derives **both** halves from the same filter, so the count is the superset of
    the avatars **by construction** and they can never disagree again — the
    `check:count-matches-its-list` principle (*one definition rather than a matching rule*). A
    `count - 1` would have been a matching rule, and wrong the moment you are not tracked.
  - **IT IS A PURE EXPORTED FUNCTION FOR THE REASON `topoEmptyCopy` AND `stateCatalogLine` ARE: it
    can be RUN.** Standing up a Realtime channel to ask *"does this count include me"* is far more
    than the question is worth, and a decision taken inside a hook is unreachable to any static
    check.
  - **THE NEIGHBOURING PROMISE WAS CHECKED BEFORE THE CHANGE, and it is what stops the obvious
    over-fix.** Settings says *"Off still counts you in 'climbers viewing now', just without your
    name or photo"* — a claim about what **OTHERS** see. You are still `track()`ed when invisible, so
    it stays true; a fix that stopped tracking you would have made that copy false.
    [[changing-which-record-wins-leaves-the-neighbouring-field-behind]].
  - **AND A COMMENT BESIDE THE GATED SWITCH ASSERTED THE OPPOSITE OF THE TRUTH FOR AS LONG AS BOTH
    EXISTED.** It read *"`visibleWhileBrowsing` has NO consumer at all — nothing reads it but the
    switch's own `aria-checked`, so it is announced and inert"*, while `useRoutePresence` is handed
    it as `visible` two hundred thousand characters away and it decides whether your name and photo
    ride your presence entry. The switch is inert **because the flag hides it**, not because nothing
    consumes it. **CLAUDE.md repeated the claim** — `check:visibility-switches`' own entry said
    *"whose every reference was its own knob"* — so the error was in two places at once, which is
    how a session ends up deleting live wiring. Both corrected.
  - **NOT A PRIVACY DEFECT, checked rather than assumed**: the flag is `useState(false)`, so a
    climber is counted and never named, and a control nobody can reach could only ever make them
    MORE visible. Recorded so it is not re-derived as one.
  - Proven by `scripts/oneoff/probe-viewing-now-counts-others.mjs` — 18 assertions, **no browser, no
    database, no Realtime channel**, executing the real `presenceSplit` out of an esbuild bundle with
    the client stubbed (`lib/presence.js` imports `./supabase` **extensionless**, which vite resolves
    and node does not). **Both halves are proven load-bearing by A/B**: reverting the exclusion fails
    6 execution assertions, and reverting only the chip's field name fails 2 **while all 6 still
    pass** — which is exactly why the wiring is asserted as source beside the behaviour.
- **THE PARTNERS FILTERS NARROW THE EXAMPLE PROFILES AND NOTHING ELSE, AND THE LIST OF REAL ACCOUNTS
  SITS BETWEEN THE SENTENCE PROMISING THEM AND THE FILTERS THEMSELVES.** In *"Anyone"* mode the app
  says **"Use the filters below to narrow by level, discipline, trust, and distance"** — and the very
  next block is **"Climbers on ClimbMatch"**, the real accounts, which **none of those four narrows**.
  Measured by source offset, the order is: intro sentence -> **REAL accounts** -> the example caveat
  -> *Hide filters* -> the filter panel. **The first list below the promise is the one list the
  promise does not cover**, and the filters are two lists further down.
  - **IT IS NOT A WIRING BUG AND MUST NOT BE "FIXED" BY APPLYING THE FILTERS**, which is the tempting
    reading and the damaging one. Most of them **cannot reach a real profile with the data that
    exists**: `RealClimberRow`'s own `_cand` hardcodes `objectiveIds: []`, and `profiles` has no
    availability, no pace and no `level` column for anyone — `check:real-profile-rows` exists because
    rendering one invents a value a real account lacks. Applying them would **exclude every real
    climber**: absence read as a mismatch, which is the defect #612 removed from pace and which the
    comment directly above the speed filter still warns about in as many words (*"a pace nobody
    recorded is UNKNOWN, not a mismatch"*).
  - **SO THE FIX IS ONE SENTENCE, AT THE LIST IN QUESTION** rather than at the promise: the
    real-accounts caption now ends *"The filters below narrow the example profiles, not this list."*
    A reader meets it exactly where the question arises, and it resolves **both** intro sentences at
    once — the objectives one (*"Climbers who share one of your saved objectives — your tightest
    matches"*) mis-describes the interposed list for the same reason, since `_cand` cannot carry an
    objective.
  - **REMOVED 2026-09-25 at the user's request** ("I don't need any text like this in the app"): every note telling a climber that profiles or listings are EXAMPLES, including the caveats above. The probes that asserted them (`probe-leaderboard-example-caveat`, `probe-partner-filters-say-what-they-narrow`) are deleted. The Partners intro ("Use the filters below…" / "Climbers who share one of your saved objectives…") now renders only when no real-accounts list sits between it and the filters, so it cannot describe the wrong list. Do not re-add an example caveat.
  - **THE AVAILABILITY FILTER EXCLUDING UNKNOWNS IS A DOCUMENTED DECISION AND WAS DELIBERATELY LEFT
    ALONE.** `if(!_av.length||!availMatch(...))return false` drops a climber whose availability is
    unknown — the mirror of the pace defect — but #532 chose that, the comment above `dateFit` records
    the reasoning, and **the list it governs is seed-only**, so it cannot empty a real search.
    *Reversing a documented decision needs evidence*, and a measurement showing 12 of 13 example
    climbers carry no availability is a product argument, not evidence of a defect. Recorded so it is
    not re-derived as one — and note the five `availability:` fields that look like counter-examples
    are **guides**, where it is a STRING (*"Booking ~2 weeks out"*) that `availOf` correctly refuses.
  - Was proven by `probe-partner-filters-say-what-they-narrow` (deleted 2026-09-25 with the caption it checked) — 23 assertions,
    **source-only**, and the reason is stated rather than implied: the real-accounts block is gated on
    `USE_DB && DB_UID`, so reaching it means stubbing `./lib/supabase` to flip a module constant AND
    standing up PartnerSearch's full prop set, which is far more than a copy claim is worth.
    `check:policy-claims` takes the same decision for the in-app privacy sheet.
    - **IT ASSERTS THE ORDER, because the order IS the defect** — a probe that only checked the
      sentence would pass against a layout where the real list had moved out from under it.
    - **AND IT ASSERTS THAT THE EXAMPLE LIST IS STILL NARROWED BY ALL SEVEN CHIPS.** A rule that only
      says the real list is unfiltered is satisfied by a filter panel that narrows **nothing**, which
      would make the new sentence false in the other direction.
- **PARTNER SEARCH BY DISTANCE: A ZIP CODE AND "WITHIN N MILES", MODELLED ON MOUNTAIN PROJECT AND
  FIXING THE ONE THING IT GETS WRONG (`0189`).** Before this, every distance control on Partners
  filtered the **seed example profiles only**: `profiles` carries free-text `location` and no
  coordinate, and the sign-in reset clears `ME.lat/lng`, so for a real account every *"within N mi"*
  read *"Needs your location"* and no real climber was ever filtered, sorted or shown a distance.
  - **Mountain Project's partner finder** takes a zip and a 25/50/100-mile radius, then displays each
    result's **self-typed city** — so a *"live within 25 miles of 98101"* search lists somebody in
    *Las Vegas, NV*. The radius and the displayed place come from different records. Here the
    distance shown is computed from the **same** record the radius filtered on.
  - **THE ZIP IS NEVER ON `profiles`, which is public-read.** It lives in `profile_zips`, readable and
    writable by its owner only. Others learn a **distance rounded UP to the next 5 miles**, and only
    through `partners_near`, a `SECURITY DEFINER` function that is the one door onto that table. It
    returns listed (`discoverable`) climbers only, never the caller, and never a climber who blocked
    the caller (`profile_owner_blocked_me`, reused).
  - **The radius has a 10-mile FLOOR**, because arbitrary origins plus a tiny radius let a caller walk
    a circle around somebody. **Distance-only REDUCES disclosure and does not eliminate it**, and the
    Privacy Policy says so in as many words — `check:policy-claims` pins that limit, since it is the
    clause a tidier rewrite would drop first.
  - **"Near me now" reads the phone once, rounds to 2 decimals (~1 km) before it enters state, and
    sends it only as the query argument** — nothing stores it. **It landed the same hour as #1812's
    base check-in, which rewrote the same Location section** (and retired *"We do not record where
    you are"*, since a check-in IS stored). The two were woven into one section rather than one side
    chosen at merge, and both sets of pins sit side by side in `check:policy-claims`.
  - `zip_centroids` is the 2020 Census ZCTA gazetteer, **33,144 rows**, loaded by
    `scripts/oneoff/load-zip-centroids.mjs`, which counts the table afterwards rather than trusting
    the 200s. A zip with no ZCTA (PO-box-only) is refused by the foreign key and reported as
    unrecognised rather than stored unplaceable.
  - **Proven with five real accounts on their own JWTs** —
    `scripts/oneoff/probe-partners-near-with-real-accounts.mjs`, 21 assertions: owner-only reads and
    writes, the 23503 refusal, the signed-out refusal, radius in and out, unlisted excluded, no
    zip/coordinate/exact distance returned, 5-mile rounding, nearest first, the floor, and the block.
    **The service key creates and deletes accounts and nothing else**, since it bypasses RLS.
  - **`disciplines` IS `jsonb`, NOT `text[]`**, and the first draft of the function's return type said
    `text[]`. `return query` checks types at RUN time, so it would have created cleanly and failed on
    the first search. Read `information_schema.columns` before declaring a `returns table`.
  - **The editor withholds the zip field until the read SUCCEEDS** (`draft.zip===undefined`), because
    a blank draft saved clears the stored zip — the `check:profile-edit-gate` shape on a new field.
  - **The onboarding sheet wrote an AREA ID into `profiles.location`** (`homeArea:home`, e.g. `lcc`),
    which partner rows print as the climber's city. It now sends what the box shows, falling back to
    the existing value so an untouched box never blanks it.

- **CRAG PARTNERS ARE FOUND BY AREA, BOTH WAYS UP THE TREE; A CRAG-ROUTE OBJECTIVE IS A TICK LIST,
  NOT A MATCH SIGNAL (`0300`, `check:partner-areas`).** Owner decision 2026-10-15. Partner finding
  keyed on individual saved routes, which for sport, trad, top-rope and bouldering is far too
  granular — two climbers who both climb at Hellgate every weekend never matched unless they had
  saved the SAME route. `partner_areas` lets a climber list themselves at an area at any depth
  (crag, wall, canyon, range, region, state — never a peak), with the crag types they want and ONE
  optional date window. Alpine, mountaineering, scrambling, ice and mixed stay route-based.
  - **REACHABILITY IS TWO-WAY on the ltree path.** Searching T finds a listing at L when
    `L.path <@ T.path` (inside) OR `L.path @> T.path` (an ancestor). Each direction alone reads as a
    sensible single rule and hides half the climbers — "listed at Wasatch" from a Hellgate search, or
    "listed at Hellgate" from a Wasatch search. Ancestor matches carry `listed_above=true` and sort
    last, so a card says "listed across Utah" rather than "listed here". The guard demands both
    operators in every reader (`partners_in_area`, `partners_for_my_areas`, `partner_area_counts`).
  - **...CAPPED AT THE STATE (`0311`).** 0300's header named the thing to cap if it flooded: taken to the
    top, "listed at Utah" was a row on EVERY Utah crag, canyon and range — sorted last, but still there.
    0311 re-creates the three readers with the predicate `(L.path <@ T or (L.path @> T and
    L.area_type <> 'state'))`: an ancestor listing reaches down only from BELOW the state. A state
    listing still answers a search AT the state (the `<@` half, equal paths). The guard pins that
    exact predicate shape — not "both operators appear somewhere", because `@>` also computes
    `listed_above`, so a reader that dropped the ancestor half from its WHERE would still contain it.
    The injection suite (`scripts/oneoff/inject-partner-areas-cases.mjs`) edits 0311 for the readers
    and 0300 for the table, policy and trigger; `probe-partner-areas.mjs` lists a sixth account at
    `utah` and asserts it is absent from the crag, the range, Near my areas and the crag count, and
    present (with `listed_above=false`) at the state. 53 assertions, 2026-10-15.
  - **The table is OWNER-ONLY, unlike `objectives` (public-read).** Every cross-climber read is a
    `SECURITY DEFINER` that refuses a signed-out caller and applies `discoverable` plus
    `profile_owner_blocked_me`, byte-for-byte `partners_near`'s rule. The guard refuses a
    `using (true)` select policy on the table. `partner_areas_of_users` is the
    `useObjectivesOfUsers` analogue: one read gives every row on screen its listing line.
  - **Which objectives still count is ONE SQL rule, pinned:** a route counts when its discipline is
    not crag-family, OR it is filed on a PEAK (trad that climbs a peak is alpine — `catOf`'s rule). A
    seed id the catalog does not hold does not count. `match_objectives_of_users` holds it now;
    `partners_by_objective` is re-created with it in the step that replaces crag objectives on
    screen (a behaviour change, so it ships with its UI, not here). The crag list exists in THREE
    places — the table CHECK, the match rule and the app's `CRAG_CATS` — and the guard demands they
    are one set.
  - **An expired window reads back as NO window, never as no listing**: the RPCs null `free_from`
    and `free_to` once `free_to` is past; the row stays. One window per (climber, area) in v1.
  - **Proven with five real accounts on their own JWTs** —
    `scripts/oneoff/probe-partner-areas.mjs`, 45 assertions: owner-only table reads and writes, the
    peak/country refusal, the discipline CHECK, the 30-listing cap, every function's signed-out
    refusal, both reach directions and their ordering, the live and the expired window, the
    unlisted climber, the caller, the block (and the count dropping with it), Near-my-areas empty for
    a caller with no listings, `shared_count`/`via_area_names`, and the alpine-kept/sport-dropped
    objective rule. The service key creates and deletes accounts and nothing else.
  - **Trap met building it:** the trigger function came back with `EXECUTE` granted to PUBLIC and
    `anon` (Postgres' default for a new function), which the partner RPCs' explicit `revoke` lines
    do not cover. Read `routine_privileges` for EVERY function a migration creates, not just the
    ones it grants on. Injection suite: `scripts/oneoff/inject-partner-areas-cases.mjs` (7 cases).

  - **RULE 6 — WHAT A LISTING SAYS REACHES THE SEARCH AND THE CARD (`0548`, owner note 2026-11-26).**
    A listing stored its climbing types, its window and its note, and the searching side read none of
    them: the discipline filter read the PROFILE, nothing asked about dates, the card computed the listed
    types into a variable it never printed, and no cross-climber read returned the note. Every one of those
    reads as finished from the listing editor, which is where it was always tested. The rule pins:
    `partner_areas_of_users` returns `note`; the three listing reads keep a window through
    `current_date - 1` (UTC slack, as 0502 gave crew days); `lib/listingWindow.js` is exercised on ten
    cases (no DB); `_realFits` filters with `discFits(_matched(p),…)` and drops a `"clash"` window; the
    When control exists; `RealClimberRow` prints the matched listing's types and note and leads with
    `listed_area_ids`. **Cannot see:** whether a browser actually draws the When pill on each mode (the
    modes are a `_whenOn` expression it does not evaluate), or the live database's function bodies
    (`check:function-drift` does).
- **A CREW HAS ONE PLACE — A ROUTE OR AN AREA (`0302`).** The crews half of the 2026-10-15 decision:
  a crag session ("Hellgate Saturday, sport") is the party, not a route. `crews.area_id` (FK to
  `areas`, no cascade) + `crews.discipline` (stored, never inferred — `areas.disciplines` exists only
  for peaks and crags, and a canyon-level crew has none); `route_id` is nullable and a CHECK demands
  exactly one of the two. Alpine crews are unchanged. `crew_listings` APPENDS the two columns (0298's
  shape) so every reader keeps its shape. `createCrew` takes `routeId` OR `areaId`+`discipline` and
  refuses both/neither before the database does. `crewsReaders` now includes `crew-listings`: before
  this a crew you started was invisible in Join a crew for a minute.
  - **An area FOLD must REPOINT `crews.area_id` and `partner_areas.area_id`** beside topos and
    contributions — README-numbering §3 records the four-line convention. The FK has no cascade on
    purpose: a fold that forgot would fail on the delete rather than silently lose a session.
  - Proven by a rolled-back DO block on the live table (both places / no place / area without
    discipline / unknown area / unknown discipline all refused; an area crew lands and the view
    carries `area_id` + `discipline`; a route crew is unchanged). The app still reads `crew.routeId`
    everywhere — the `crewPlace()` seam that teaches every reader about area crews is the next step,
    and `check:crew-place` lands with it.

- **EVERY SURFACE THAT NAMES A CREW RESOLVES ITS PLACE THROUGH `crewPlace()` (`check:crew-place`).**
  0302 let a crew bind to an AREA. Before the seam, ~25 readers each did their own
  `routeById(crew.routeId)` and printed `.name` — the card, the finder row, the chat header, the Inbox
  thread, the float-plan label, four Home rows, the profile modal, the past-crew list, the invite
  modal, the email invite, the recap. Every one would have printed "undefined" for an area crew, and
  CrewCard would have declared it "no longer available". `crewPlace(crew,{routeById,areaById})` in
  core is the one resolver: `null` while an area card loads (a skeleton, `aria-busy`), `{kind:"missing"}`
  once the read says the place is gone, else `{kind:"route"|"area", name, lat, lng, disc, discs, route,
  area, grade, cover, parentName}`. `placeTrip`/`placeCap`/`placeLabel`/`placeSub`/`placeMatchesLog`
  read it; App wraps it as `placeOf`, feeding one `useAreaCardsByIds` read of every crew's area.
  - **The guard found three readers the hand sweep missed** on its first run — the recap modal and
    two seed-invite shapes. That is the argument for a static guard over a careful sweep, again.
  - **The allowlist is the route-only set by nature**, each with the reason an area crew is fine
    there: logging THIS crew's climb, finding partners for THIS crew's route, seed invites, a belay
    catch that merely shares the identifier `c`. A stale entry (its text gone) FAILS, both directions.
  - **Behaviour for route crews is identical** (check:crew's hydration slice is untouched — the new
    fields sit BEFORE its `meetTime` end marker — and it gained an area-crew case). The log button is
    absent on an area crew rather than opening a form with no climb; "Import from Plan" needs a
    route and is absent too; the float plan is filed against a route-shaped stand-in carrying the
    area's name and coordinate. No area crew can be created from the app yet (next step).
  - `useAreaCardsByIds` now also returns `lat`, `lng`, `parentId` and `parentName` (one hook, every
    caller benefits; the offline branch has no parent name).
  - Injection suite: `scripts/oneoff/inject-crew-place-cases.mjs` (8 cases).

- **THE PARTNERS TAB OPENS ON "NEAR MY AREAS", AND THE MATCH % BLENDS LISTED AREAS (0300, Step 4).**
  The screens half of the area decision: `lib/MyPartnerAreas.jsx` (the sheet where a climber lists
  the areas they climb — crag types, one date window, a note; peaks refused with the server's own
  reason), a `Near my areas` mode that is the signed-in default and shows the one-tap "List me here"
  banner over the nearest-by-zip list until there is a listing, a listing-based `By Area` with a
  search box so any crag, canyon or range inside the chosen state is pickable, and a crag route
  picked under `By Route` redirecting to its area. Every real row carries one `Listed at Hellgate ·
  Sport · free Oct 18–19` line from `partner_areas_of_users` (or its own `listed_*` columns).
  - **`compat()` gained `CMAX_AREA=14`** — the weight of ONE shared objective — as a yes/no term
    over `partnerAreaPaths` (`areaPathsOverlap`, the client form of the ltree reach), and **the
    viewer's side of the score is `ME.matchObjectiveIds`**: a crag-route objective stays on the
    tick list and leaves matching, so the real rows read `useMatchObjectivesOfUsers`.
    `compatUnknown` folds objectives-or-areas into ONE signal. `check:match-percent` now demands
    the term moves the number and the copy names it ("shared objectives and listed areas"); its
    lifted `_cand` builder takes `listing` as a fourth argument.
  - **Trap:** `check:match-percent` lifts `_cand` with a lazy `\{([\s\S]*?)\};` — an IIFE inside
    the object literal ends the match early and the guard dies with "Unexpected end of input".
    Keep `_cand` free of `};`.
  - **`check:clickable` counts a dialog's backdrop**, so a NEW sheet file needs its one-line
    baseline entry beside the other dialogs — not `--update`, which rewrites every count.
  - The Privacy Policy "What others can see" gained the listed-areas sentence; the opt-out is the
    existing Partners-list switch (every RPC filters on `discoverable`), so no new control.
  - The example (seed) list stands down under Near my areas: seed climbers list no areas, and a
    "0 climbers found" header under a real list would be the seed path showing through.

- **THE AREA DISCUSSION IS ON THE AREA PAGE ONLY (owner 2026-11-11, "Remove discussion from area maps").**
  RoutesTab passes the thread to `DbAreaBrowser` as `areaDiscussion`; the browser draws `{areaDiscussion}` once,
  right after `<AreaPage …/>`, so it never shows under the Map, the Route finder or Objectives, and it
  switches in the same render as the screen. `check:area-surfaces` asserts the handoff (gated on
  `areaCommentTargets.length`) and the single placement; the injection harness covers drawing it under
  the Map, outside the area-page branch, and dropping the handoff. **Blind spot:** it reads the JSX
  text, so a slot reached through some other variable name would not be seen.

- **THE AREA PAGE, THE CRAG ROUTE PAGE AND THE LOGBOOK ALL REACH THE LISTING (0300, Step 5).**
  `PartnersHereCard` on every crag-family area page and its ancestors below the state ("12 climbers
  listed here or nearby", up to three rows, a one-tap **List me here / Listed ✓** that writes THIS
  area's listing, "Add dates or types" into the sheet, "See all →" into the Partners tab on that
  area); never on a peak (matched by route) or a state. `check:area-surfaces` gained rule 3 for it:
  defined, rendered, gated to `PARTNER_CARD_TYPES`, reading the count and rows for `area.id`, writing
  `area.id`, and asking for sign-in rather than claiming nobody is listed (the count RPC refuses a
  signed-out caller). A crag route's Partners sub-tab is "Climbers at <crag>" (`partners_in_area` on
  the route's area) with List-me / See-all, and its seed example cards are off; the Logbook's crag
  rows send "Find partners" to the crag, not the route. `DbAreaBrowser` deliberately does not import
  core, so the row component arrives as the `PartnerRow` prop (the `TopContributors` pattern).
  - **Trap:** `cragOnly` in RouteDetail is declared ~40 lines BELOW the partner queries; a query that
    read it threw at render. The queries use their own `_isCragR`.

- **THE SEARCH APPLIES THE MATCH RULE TOO (`0303`, Step 6).** `partners_by_objective` (My Objectives /
  By Route) is re-created with the rule 0300 wrote for the per-row read: an objective counts only when
  its route is not crag-family or is filed on a PEAK, and a route the catalog does not hold no longer
  matches by string. Same signature, columns, visibility and distance as 0211. The raw per-user read
  `useObjectivesOfUsers` is REMOVED from lib/db.js — every match reads `useMatchObjectivesOfUsers`,
  so a crag-route objective cannot reach `compat()` by any path. `check:partner-areas` pins the rule
  in both function bodies, demands `ME.matchObjectiveIds` is derived with the imported `CRAG_CATS`,
  and refuses the raw hook's return (10 injections). Probe: `partners_by_objective` finds B through
  the alpine objective and not through the sport one (47 assertions).

- **NO LISTING AT A STATE OR PROVINCE (`0542`, `check:partner-areas` rules 5 + 5b).** Owner note 2026-11-25: "too
  broad". Rule 5 demands `'state'` in the trigger's refused list (Canadian provinces are `area_type = 'state'`, the 12
  children of Canada). Rule 5b demands `lib/db.js` export `UNLISTABLE_AREA_TYPES` = world, country, state (not peak), and
  that My listed areas, ListMeInAreaBox and LogbookTab read it with no world/country-only copy of their own — three
  local copies are how a state stayed listable in the UI. What it cannot see: a NEW List-me control that inlines its own
  test; and a state reached with no type (the By Area dropdown) — PartnerSearch passes `state` for that case by hand.
  Live proof at ship: a rolled-back insert at Washington was refused with the new message; 0 of 20 listings were at a state.

- **A ROUTE LISTING IS OWNER-ONLY, NEVER ON A CRAG ROUTE, AND HAS ONE GATED READER (`0489`, `check:partner-areas` rule 7).**
  Owner 2026-11-23: "you should be able to list yourself as a partner under the partners tab for all routes". A crag
  route already listed by area; every other route had only the saved objective. `route_partner_listings` is the
  route-level half, and rule 7 holds four things: every policy binds `auth.uid() = user_id` and none is public
  (`objectives` is public-read and must not be the model); `route_partner_listings_validate` refuses a crag-family
  route that is not on a peak, so crag partners stay area-based; `partners_by_objective` is the ONLY function that
  reads the table across climbers, and it is a definer with the signed-in gate, the not-self filter and
  `discoverable` + `profile_owner_blocked_me`; and `routeListingReaders` names `partners-by-objective`, so
  listing or unlisting refreshes the route page and the finder. What it cannot see: whether a row RENDERS as listed
  (the tab's `tag`), which is a browser check. The route sub-tab's label is *Find* since the same day; four
  browser walks tap it by label (`check:axe`, `check:blue-on-blue`, `check:overflow`, `check:a11y-badges`), and
  a walk still tapping "Partners" on a route page would land on the NAV tab of that name without failing.

- **AREA CREWS CAN BE STARTED, FOUND AND JOINED (0302, Step 7).** `lib/StartCrewSheet.jsx` collects what the
  database demands of an area crew (the area, the session's discipline) and what a session needs to be
  joinable (a day, a size); `formCrew` takes a route id OR a place `{kind:"area",id,disc}` and mints
  `crew_a_<area>_<ts>`. Entry points: the area page's "Start a crew here" / "Crews here · N" (Join a crew, By
  Area preset), the Crews tab's "+ Create a crew → At an area — a crag session…" (and a plain button when
  there is no saved climb to pick), a past crew's picker. The finder's first mode is "My climbs & areas":
  a crew at an area I listed, or inside one (`inMyAreas` over `useAreaPaths`), is mine to find, badged
  "★ In an area you’re listed in". A crag route's Partners sub-tab lists "Sessions at <crag>". One seed
  example (`open_hellgate_session`) in `OPEN_CREWS` so the demo finder and area page show the shape.
  - **A lazy sheet that is born lazy still goes in `MOVED["ClimbMatchCore.jsx"]`** — overlay discovery
    only recognises a dialog COMPONENT it can see in the stitched core source, so an unregistered
    payload overlay reads as "no longer renders a dialog". And the stitch is ONE module: two sheets each
    declaring `const TYPE_LABEL` broke every guard that parses core ("already been declared"). Prefix
    module-level names in a lazy file.
  - The recap alert for an area crew carries `crew:cr.id` beside `crewlog`, so a tap opens the crew card
    (there is no route to log from the alert).

- **THE FIXTURES CARRY AN AREA CREW (0302, Step 8).** `durable-fixture.mjs` creates, beside the North
  Ridge invite crew, a crag SESSION at World Wall (`wa_world_wall`, sport) owned by the mate with the owner
  invited — swept by `area_id` on the same 45-minute rule, deleted in `cleanup()`, returned as `areaCrew`.
  `check:signed-in` asserts the Crew tab names "World Wall" and prints no `undefined`;
  `check:new-climber-journey` opens an area crew as the owner and the mate must find "World Wall" under
  Any Crew. Both walk the second shape of a crew through the real app, which no static guard can.

- **`check:notifications-steady`** asserts that **the notification list does not come and go by itself**: it runs `lib/alertsList.js` on made-up rows (since 2026-12-26: Home, the side panel and the bell agree on ids, archived and cleared rows, the requests switch and the count), drives the pure rules in `lib/alertState.js` (two devices' read, archived and switch state merged three ways; the 300-id limit; newest first) and pins App to them, and resolves every query in App's `_alertReads` to its key and fails when `lib/alertRefresh.js` never asks that key again.
  Why it exists: the owner found notifications "so random" (2026-12-24). Most of the ~20 reads ran once per app start, archived rows flashed before the account's archived ids arrived, a device wrote its whole state over another's, and rows were undated and in source order. None is a build error or shows in a walk.
  What it cannot see: a source missing from `_alertReads` itself, and whether a row renders.
- **`check:target-ask`** asserts that **the *Did you climb it?* notification asks only about a target day the account holds, that has passed, with nothing logged since** (`lib/targetAsk.js`, a pure function), and that App builds the rows from it behind three gates: the logs read, the done list (`my_done_objectives`) and the account's target days must each have ANSWERED.
  Why it exists: on 2026-12-09 the rule was inline in App and wrong three times in one day, each by reading something that had not arrived: `logs` while that read was out (it asked about climbs already in Completed, and counted in the bell), this device's copy of the days (a day moved on another phone), and then the account's days off the wrong shape (`useMyTargetDays` answers `{ days, startedAt }`, so it would never have asked). No browser walk stages a signed-in account with a passed day and no log, which is why it is a function and a guard and not a walk.
  What it pins besides the rule: the bail ticks are ONE list, `lib/ticks.js` `NOT_A_COMPLETION`, matching the database (migration `*_a_logged_objective_is_done.sql` `private.objective_live`, and every list of them in `SUPABASE_FUNCTIONS.sql`), and a scout report (no tick, no stars: `isScoutRow`) is not a completed climb in any of them.
  What it cannot see: whether the row renders, counts toward the bell, or opens the log form.

- **`check:notif-targets`** asserts that **every kind of notification App builds has somewhere to go, and that the bell, Home and the desktop rail all open it through App's `openNotif`** (2026-12-24, owner: "when I clicked on it wouldn't allow me to").
  Why it exists: the three lists each kept their own chain of fields. `notifTarget` lacked `targetAsk` (*Did you climb it?* was a dead row in the bell) and `commentAlert` (a reply opened its author's profile), and dropped `view` (a crew or group invite never reached Requests); Home sent a friend's *accepted* or kudos row to the bell for a second tap; the rail never opened anything but the list.
  How: it reads the rows out of App's syntax tree (object literals with a string `id`, `text` and `read`), so a new kind is checked unregistered, and runs the real `notifTarget` over each. The seven `crew_*` notices share one row builder, so that branch is run once per kind and must land on Requests, Find, the crew's card or Mine (2026-12-25: a merge dropped `view`, and a reminder opened Mine). The older hand-run probe and its injection suite pinned the wiring this replaced (*Home's third chain is left alone*), so they are deleted.
  What it cannot see: whether the opened screen has anything on it. `scripts/oneoff/probe-every-notification-opens.mjs` (hand-run, two throwaway accounts) raises 33 kinds, taps each and reads the screen; `check:trip-reports` case (f) holds the *Who showed up?* rule in the database. Fire alerts take their id from `lib/fire.js`, so they are not counted here; they carry `route`.
