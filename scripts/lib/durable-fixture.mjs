// The CI half of check:signed-in's fixture: sign in as two accounts that already exist,
// using the ANON key only.
//
// Deliberately a separate module from ui-fixture.mjs, which calls requireServiceKey() at
// import time — importing that from CI would fail before doing anything, and worse, would
// make the service key look required when the whole point is that it is not.
//
// The privileged work happened once, locally:
//   scripts/oneoff/create-ci-test-accounts.mjs   (accounts, discoverable=false)
//   scripts/oneoff/seed-ci-test-fixture.mjs      (crew, group, logbook, connection)
// Everything here is what a real climber's browser does: exchange a password for a session.
//
// It returns the same shape as createFixture() so the walk cannot tell the difference —
// except cleanup(), which is a no-op that reports nothing leaked, because nothing was made.

import { SUPABASE_URL, anonKey } from "./supabase-env.mjs";
import { POLICY_VERSION } from "../../lib/policy.js";
// Re-exported from ui-fixture so the two modes cannot disagree about the storage contract.
// Safe to import now that its service-key lookup is lazy.
export { sessionForStorage, STORAGE_KEY } from "./ui-fixture.mjs";
import { fixtureCrewDays, fixtureTripDay } from "./ui-fixture.mjs";

const ANON = anonKey();

export function durableCredsPresent() {
  return !!(process.env.CI_TEST_OWNER_EMAIL && process.env.CI_TEST_OWNER_PASSWORD
    && process.env.CI_TEST_MATE_EMAIL && process.env.CI_TEST_MATE_PASSWORD);
}

async function readBody(r) {
  const text = await r.text().catch(() => "");
  try { return { status: r.status, json: JSON.parse(text), text }; }
  catch { return { status: r.status, json: null, text }; }
}

// A sick database answers with a gateway page, not JSON. Say which it is: "the fixture is
// broken" and "the database is down" need opposite responses, and a JSON parse error in the
// middle of a CI log reads as the former.
function assertHealthy(res, what) {
  if (res.status === 503 || res.status === 504 || (res.status >= 500 && !res.json) || res.json?.code === "PGRST002") {
    throw new Error(`the database is not answering (HTTP ${res.status}) while ${what}. This is not a fixture fault; re-run when it recovers.`);
  }
}

// A REST call as a given user's JWT — never the service key, which CI does not hold.
const asUser = async (sess, path, init = {}) => readBody(await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
  ...init,
  headers: {
    apikey: ANON, Authorization: `Bearer ${sess.access_token}`,
    "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers || {}),
  },
}));
// 0408 (crew_creator_joins): creating a crew seats its creator CONFIRMED, by trigger, so the creator's own
// row is already there and inserting it again is a duplicate key (23505 -> HTTP 409). A run against a
// database without 0408 (a preview replaying older migrations) still needs the insert, so ask first.
const alreadySeated = async (sess, crewId, uid) => {
  const r = await asUser(sess, `crew_members?crew_id=eq.${crewId}&user_id=eq.${uid}&select=status`);
  assertHealthy(r, "reading whether the crew's creator is already seated");
  return Array.isArray(r.json) && r.json.some((m) => m.status === "confirmed");
};

async function signIn(email, password) {
  const res = await readBody(await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  }));
  assertHealthy(res, `signing in as ${email}`);
  if (!res.json?.access_token) {
    throw new Error(`sign-in failed for ${email} (HTTP ${res.status}): ${(res.text || "").slice(0, 200)}. If the password was rotated, re-run create-ci-test-accounts.mjs --reset-password and update the CI secrets.`);
  }
  return res.json;
}

export async function durableFixture(log) {
  const ownerEmail = process.env.CI_TEST_OWNER_EMAIL;
  const mateEmail = process.env.CI_TEST_MATE_EMAIL;
  const session = await signIn(ownerEmail, process.env.CI_TEST_OWNER_PASSWORD);
  const mateSession = await signIn(mateEmail, process.env.CI_TEST_MATE_PASSWORD);

  // Read the mate's display name AND USERNAME from their own profile rather than hardcoding
  // either here: the walk asserts the crew roster renders that name, and a constant in two files
  // is a constant that will disagree with itself.
  //   The username is selected for the same reason the name is, and #1619 is why it had to be.
  // pubName() renders `@username` when the climber has one and falls back to a handle DERIVED
  // from the name when they do not. `useProfilesByIds` did not select `username`, so every
  // consumer got the derived fallback — and check:message-delivery re-derived that same fallback
  // and asserted on it. Selecting the column made the app render the mate's REAL handle
  // (@climbmatch-ci-mate) and the guard failed, having pinned a value that existed only because
  // of the defect. A fixture that reads the identity it asserts on cannot make that mistake.
  // On the MATE's own JWT through my_profile(): since 0434 the raw name is readable only by its owner.
  const res = await readBody(await fetch(
    `${SUPABASE_URL}/rest/v1/rpc/my_profile?select=id,name,username,discoverable`,
    { headers: { apikey: ANON, Authorization: `Bearer ${mateSession.access_token}` } },
  ));
  assertHealthy(res, "reading the mate's profile");
  const mate = res.json?.[0];
  if (!mate?.name) throw new Error(`the mate profile ${mateSession.user.id} has no name — re-run scripts/oneoff/create-ci-test-accounts.mjs`);

  // The safety contract, re-checked on every run rather than at setup only. These accounts
  // are permanent, so "discoverable=false" has to keep being true, not merely have been true
  // the day they were made — a later migration or backfill could flip a column default.
  if (mate.discoverable !== false) {
    throw new Error(`the CI mate profile is discoverable — it can surface in partner browse for real users. Set discoverable=false before running again.`);
  }

  // THE DURABLE ACCOUNTS PREDATE 0145's TRIGGER, so nothing ever stamped their acceptance and
  // PolicyUpdateNotice fired on every screen of every CI run -- a fixed, non-dismissible 200px
  // panel over the bottom of everything these guards measure, and 216 characters of constant
  // text inflating every screen's length. The per-run fixture is fixed at creation
  // (scripts/lib/ui-fixture.mjs sends terms_version, exactly as lib/auth.js does on a real
  // signup); these accounts already exist, so they are stamped here instead.
  //
  // The account updates its OWN profile row on its OWN JWT, which is precisely what
  // acceptCurrentPolicy() does in the app -- no service key, and nothing CI is not allowed to
  // hold. Idempotent: it reads first and writes only when the version differs, so a re-run is
  // one extra GET.
  // terms_accepted_version is owner-only since 0434: read through my_profile() on the owner's JWT.
  const pol = await readBody(await fetch(
    `${SUPABASE_URL}/rest/v1/rpc/my_profile?select=terms_accepted_version`,
    { headers: { apikey: ANON, Authorization: `Bearer ${session.access_token}` } },
  ));
  assertHealthy(pol, "reading the owner's policy acceptance");
  if (pol.json?.[0]?.terms_accepted_version !== POLICY_VERSION) {
    const stamp = await readBody(await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${session.user.id}&select=id`,
      {
        method: "PATCH",
        headers: {
          apikey: ANON, Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json", Prefer: "return=representation",
        },
        body: JSON.stringify({ terms_accepted_version: POLICY_VERSION, terms_accepted_at: new Date().toISOString() }),
      },
    ));
    assertHealthy(stamp, "stamping the owner's policy acceptance");
    log(`  stamped the durable owner's policy acceptance (${POLICY_VERSION})`);
  }

  log(`  signed in as the durable CI accounts (anon key only, no service key)`);

  // ...AND THEY HAD NEVER ONBOARDED, WHICH IS THE POLICY STAMP'S TWIN ONE COLUMN OVER. These
  // accounts own a crew, a group and a logged climb, so every guard that walks them calls them
  // ESTABLISHED — and their `profiles.disciplines` was empty, because nothing had ever written
  // it. The PER-RUN fixture does write it (scripts/lib/ui-fixture.mjs patches both profiles with
  // a location, disciplines and a grade), so the two fixtures described DIFFERENT accounts:
  // locally a climber who has onboarded, in CI one the app cannot tell from a brand-new signup.
  //
  // Nothing depended on that difference until the onboarding sheet started keying on the durable
  // ACCOUNT fact rather than on `authed` — which for a real session was never true, so the sheet
  // could not fire at all. Then it auto-opened over every screen of every CI walk, and the shape
  // of that is worth recording because it is how this was found: `check:outage` reported a
  // uniform +633 characters on all seven tabs and both Crew sub-views against the same commit's
  // parent. Being an overlay, the sheet also swallowed the Logbook's "Areas" sub-tab click, so
  // the HEALTHY capture was the default Logbook view while the FAILING one (no sheet — a failed
  // profile read refuses to open a blank editor over a profile it could not read) was the real
  // Areas view. The guard then correctly reported that the outage had "introduced" two empty
  // states which are in fact on screen in BOTH runs.
  //
  // Asserted on every run rather than at setup, for the reason the discoverable check above
  // gives: these accounts are permanent, so a property has to KEEP being true. Idempotent — it
  // reads first and writes only when the column the predicate reads is empty — and on the
  // account's OWN JWT, which is what a climber finishing onboarding does.
  for (const acct of [session, mateSession]) {
    const who = acct === session ? "owner" : "mate";
    const cur = await readBody(await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${acct.user.id}&select=disciplines`,
      { headers: { apikey: ANON, Authorization: `Bearer ${acct.access_token}` } },
    ));
    assertHealthy(cur, `reading the durable ${who}'s disciplines`);
    if (!(cur.json?.[0]?.disciplines || []).length) {
      const shape = await readBody(await fetch(
        `${SUPABASE_URL}/rest/v1/profiles?id=eq.${acct.user.id}&select=id`,
        {
          method: "PATCH",
          headers: {
            apikey: ANON, Authorization: `Bearer ${acct.access_token}`,
            "Content-Type": "application/json", Prefer: "return=representation",
          },
          // The SAME shape ui-fixture.mjs gives the per-run pair, deliberately: the point is that
          // one account is described one way, so a guard cannot mean different things locally and
          // in CI. Every field here is one onboarding itself writes.
          body: JSON.stringify({ location: "Bellingham, WA", disciplines: ["alpine", "trad"], trad_grade: "5.9" }),
        },
      ));
      assertHealthy(shape, `giving the durable ${who} the profile of a climber who has onboarded`);
      log(`  gave the durable ${who} the profile of a climber who has onboarded (disciplines, grade, location)`);
    }
  }


  // FRIENDS' TWO SECTIONS NEED DATA NOTHING HAD EVER WRITTEN (2026-12-09). check:signed-in found both
  // absent for these accounts, correctly: "FRIENDS' RECENT ACTIVITY" is a friend's logged climb and
  // the mate had logged none; "PEOPLE YOU'VE CLIMBED WITH" is a past partner who is NOT a friend, and
  // the owner's only partner is its friend. So:
  //   * the mate logs one climb, shared with friends only;
  //   * the owner's own log names a third climber as its partner. That climber is a profile and
  //     nothing more (scripts/oneoff/create-ci-test-accounts.mjs makes it, once, locally): it never
  //     signs in, so CI holds no secret for it, and it is found here by its username.
  // Ensured on every run for the reason given above for discoverable: these accounts are permanent,
  // so a property has to KEEP being true. Each write is the account's own, on its own sign-in, and
  // happens only when the row is missing, so a normal run is three reads.
  //   WHO ELSE CAN SEE THE MATE'S LOG: nobody but the owner. It is "friends", never "public", so it
  // is on no route page; and it is dated in July, because 0368 tells a climber when somebody logs a
  // route on THEIR objectives within the last 30 to 90 days, anonymously, and this is a real route.
  // A test log dated today would ring real climbers' bells.
  const FRIENDS_ROUTE_ID = "wa_mount_baker_north_ridge";
  const PAST_PARTNER_USERNAME = "climbmatch-ci-partner";
  let pastPartner = null;
  {
    const mine = await asUser(mateSession, `climb_logs?user_id=eq.${mateSession.user.id}&route_id=eq.${FRIENDS_ROUTE_ID}&stars=not.is.null&select=id,trip_report_visibility&limit=1`);
    assertHealthy(mine, "reading the mate's logged climb");
    if (!Array.isArray(mine.json)) throw new Error(`could not read the mate's logs (HTTP ${mine.status}): ${(mine.text || "").slice(0, 200)}`);
    if (!mine.json.length) {
      const made = await asUser(mateSession, "climb_logs", { method: "POST", body: JSON.stringify({
        user_id: mateSession.user.id, route_id: FRIENDS_ROUTE_ID, date_climbed: "2026-07-05",
        discipline: "alpine", tick_type: "Lead", stars: 4, party_size: 2, trip_report_visibility: "friends",
      }) });
      assertHealthy(made, "logging the mate's climb");
      if (made.status >= 300 || !made.json?.[0]?.id) throw new Error(`the mate could not log a climb (HTTP ${made.status}): ${(made.text || "").slice(0, 200)}`);
      log("  the durable mate logged one climb, shared with friends (the friends' activity section needs it)");
    } else if (mine.json[0].trip_report_visibility !== "friends") {
      const fix = await asUser(mateSession, `climb_logs?id=eq.${mine.json[0].id}`, { method: "PATCH", body: JSON.stringify({ trip_report_visibility: "friends" }) });
      assertHealthy(fix, "sharing the mate's climb with friends");
      if (fix.json?.[0]?.trip_report_visibility !== "friends") throw new Error(`the mate's climb is shared as ${JSON.stringify(mine.json[0].trip_report_visibility)} and could not be set to "friends" (HTTP ${fix.status})`);
      log("  set the durable mate's climb to be shared with friends only");
    }

    const who = await asUser(session, `profiles?username=eq.${PAST_PARTNER_USERNAME}&select=id,username`);
    assertHealthy(who, "finding the past-partner profile");
    pastPartner = Array.isArray(who.json) && who.json.length === 1 ? who.json[0] : null;
    if (!pastPartner) {
      // Said, not thrown: every other screen of the walk is still worth checking, and the walk's own
      // assertion on the section names this as the cause.
      log(`  NO PAST-PARTNER PROFILE (@${PAST_PARTNER_USERNAME}) — run scripts/oneoff/create-ci-test-accounts.mjs once, locally. "PEOPLE YOU'VE CLIMBED WITH" cannot render without it.`);
    } else {
      const own = await asUser(session, `climb_logs?user_id=eq.${session.user.id}&route_id=eq.${FRIENDS_ROUTE_ID}&stars=not.is.null&select=id,partners&order=created_at.asc&limit=1`);
      assertHealthy(own, "reading the owner's logged climb");
      const row = Array.isArray(own.json) ? own.json[0] : null;
      if (!row) throw new Error(`the durable owner has no logged climb on ${FRIENDS_ROUTE_ID} — re-run scripts/oneoff/seed-ci-test-fixture.mjs`);
      if (!(row.partners || []).includes(pastPartner.id)) {
        const tag = await asUser(session, `climb_logs?id=eq.${row.id}&select=id,partners`, { method: "PATCH", body: JSON.stringify({ partners: [...(row.partners || []), pastPartner.id] }) });
        assertHealthy(tag, "naming the past partner on the owner's climb");
        if (!(tag.json?.[0]?.partners || []).includes(pastPartner.id)) throw new Error(`the owner could not name a partner on its own climb (HTTP ${tag.status}): ${(tag.text || "").slice(0, 200)}`);
        log("  the durable owner's climb now names a past partner who is not a friend");
      }
    }
  }

  // A GROUP PER RUN, not one shared group — this is the isolation the durable-account design
  // was missing, and its absence produced non-deterministic reds on other people's PRs.
  //
  // The accounts have to be durable (no service key in CI, and no self-delete API, so per-run
  // ACCOUNTS would leak forever). Their DATA does not. The walk opens group modals that mutate
  // shared state — visibility, membership — and the assertions it makes are precisely about
  // that state (`isCreator`'s "+ Mod" control, `isMod`'s visibility toggle). Two runs a minute
  // apart therefore read each other's writes: on 2026-08-14 #969 failed on exactly that pair
  // and passed on re-run of the same SHA, having changed no app code.
  //
  // Groups are safe to make per-run because, unlike auth users, an owner can delete their own:
  // measured create 201 / mate-joins 201 / owner-deletes 200, row gone. So each run gets a
  // uniquely named group and takes it away again.
  // PER-RUN IS NOT PER-JOB, and that gap failed a run on 2026-08-21. `check:outage` and
  // `check:signed-in` are two jobs of the SAME workflow, so they share GITHUB_RUN_ID and
  // GITHUB_RUN_ATTEMPT and both built the identical group name. Measured on run 32450076698:
  // both started 05:18:41, outage finished 05:21:49, and signed-in failed at 05:22:47 with
  // "a member count reads 1 for a 2-member group". Teardown deletes BY ID so it cannot remove
  // the sibling's row -- but check:signed-in picks the group to open BY NAME, so with two rows
  // sharing a name it can walk the OTHER job's group and watch that job tear it down underneath.
  //
  // The symptom is the tell this repo already records for the ungated sweepOrphans: the victim's
  // rows stop existing, the failure lands nowhere near the cause, and it passes on re-run --
  // which is exactly how a real defect gets filed as a flake. GITHUB_JOB separates them.
  const tag = process.env.GITHUB_RUN_ID
    ? `run ${process.env.GITHUB_RUN_ID}${process.env.GITHUB_RUN_ATTEMPT ? "." + process.env.GITHUB_RUN_ATTEMPT : ""}${process.env.GITHUB_JOB ? "-" + process.env.GITHUB_JOB : ""}`
    : `local ${process.pid.toString(36)}${Date.now().toString(36).slice(-4)}`;
  const groupName = `CI Fixture Alpine Club (${tag})`;

  // SWEEP WHAT EARLIER RUNS LEFT, and this is the half that actually mattered. Teardown deletes
  // this run's group by id in a `finally`, which a cancelled or killed job never reaches -- so
  // every such run leaks a group owned by the durable account, and nothing has ever removed them.
  // Measured 2026-08-21: the live project held 17 groups, of which 15 were CI fixture leftovers
  // going back to 2026-08-13 and ZERO were real. `useMyGroups()` selects every group with no
  // filter, so that pile is the Groups tab every walk sees, and check:signed-in picks the group
  // to open BY NAME -- two rows sharing a name (which a run without the GITHUB_JOB tag above still
  // produces) let it walk one group while another job tears that one down.
  //
  // sweepOrphans() cannot cover this: it removes @climbmatch-qa.invalid ACCOUNTS, and these
  // groups belong to the durable pair, which must never be deleted.
  //
  // AGE-GATED at 45 minutes for the same reason sweepOrphans is, and getting that wrong is worse
  // than the leak: ungated, this deletes the group of a run already in flight, whose failure then
  // lands nowhere near the cause and passes on re-run. 45 min clears the 25-minute job wall.
  const staleBefore = new Date(Date.now() - 45 * 60 * 1000).toISOString();
  const stale = await asUser(session, `groups?select=id&created_by=eq.${session.user.id}` +
    `&name=like.CI%20Fixture%20Alpine%20Club*&created_at=lt.${staleBefore}`);
  const staleRows = Array.isArray(stale.json) ? stale.json : [];
  let swept = 0;
  for (const g of staleRows) {
    const d = await asUser(session, `groups?id=eq.${g.id}`, { method: "DELETE" });
    if (d.status < 300) swept++;
  }
  if (staleRows.length) log(`  swept ${swept}/${staleRows.length} fixture group(s) left by earlier runs (older than 45 min)`);
  // Same route the rest of the fixture uses. crews.route_id is NOT NULL.
  const CREW_ROUTE_ID = "wa_mount_baker_north_ridge";

  // THE SAME SWEEP FOR CREWS, WHICH HAD NONE. Measured 2026-08-26: the live project held 15
  // crews and 13 belonged to `CI Fixture Mate`, one per guard run from 16:06 through 19:41 on a
  // single day, plus one from 2026-08-13. Groups looked clean over that same period, and that
  // was the sweep above doing its job rather than teardown doing its job -- a failed group
  // delete is quietly repaired 45 minutes later, a failed crew delete is forever. The asymmetry
  // is what hid it: the table WITHOUT a backstop is the one whose leaks are visible.
  //
  // sweepOrphans() structurally cannot reach these. It removes @climbmatch-qa.invalid ACCOUNTS
  // and deletes what they created first; this crew belongs to the DURABLE mate, which must never
  // be deleted. Exactly the reason the group sweep exists, one table over.
  //
  // Swept AS THE MATE, who created them: the crews delete policy is `auth.uid() = created_by`
  // (0036), and the owner is only an invited member here.
  //
  // Age-gated at the same 45 minutes, for the reason the comment above spells out -- ungated,
  // this deletes the crew of a run already in flight, and two concurrent runs were observed in
  // this project on 2026-08-19. Narrowed by `created_by` AND `route_id` rather than by a name,
  // because `crews` has no name column; the mate is a fixture account nobody else can post as,
  // so no real climber's crew can be caught by it.
  //
  // WHAT A CREW DELETE TAKES WITH IT, checked in the migrations rather than assumed, because a
  // sweep is the wrong place to discover a cascade: `crew_members.crew_id` and
  // `crews_messages.crew_id` are ON DELETE CASCADE (0036, 0042) so the membership and chat rows
  // go cleanly, and `climb_logs.crew_id` is ON DELETE SET NULL (0037) -- a climber's LOG survives
  // its crew being removed. Had that one cascaded, this sweep would destroy real logged climbs.
  const staleCrews = await asUser(mateSession,
    `crews?select=id&created_by=eq.${mateSession.user.id}` +
    `&route_id=eq.${CREW_ROUTE_ID}&created_at=lt.${staleBefore}`);
  const staleCrewRows = Array.isArray(staleCrews.json) ? staleCrews.json : [];
  let sweptCrews = 0;
  for (const c of staleCrewRows) {
    const d = await asUser(mateSession, `crews?id=eq.${c.id}`, { method: "DELETE" });
    if (d.status < 300) sweptCrews++;
  }
  // Reported even when it removes NOTHING it found, because "found 11, removed 0" and "found 0"
  // need opposite reactions and print identically if only one number is logged. A sweep that
  // silently fails is the same defect as the teardown that silently failed.
  if (staleCrewRows.length) {
    log(`  swept ${sweptCrews}/${staleCrewRows.length} fixture crew(s) left by earlier runs (older than 45 min)`);
    if (sweptCrews < staleCrewRows.length) {
      log(`  WARNING: ${staleCrewRows.length - sweptCrews} stale crew(s) refused deletion — that is ` +
        `the delete policy or the mate's session, not the sweep. They accumulate until it is fixed.`);
    }
  }

  // THE DURABLE CREW'S TRIP: an AGREED day in the past, so the recap (0519) has a roster to show.
  // It was seeded once (scripts/oneoff/seed-ci-test-fixture.mjs) and is what the recap assertions
  // are about: the recap lists crewmates only for a crew with an agreed day, and takes answers for
  // 14 days after it. See fixtureTripDay() in ui-fixture.mjs for why yesterday, and why this crew and
  // never a per-run one.
  //
  // THE DAY MOVES AT MOST ONCE EVERY 15 DAYS, because the database says so. #3876 relocked it to
  // yesterday on EVERY run; a day later 0525/0527 (crew_keep_day_while_reportable) made a crew's day
  // immovable from the day itself until its trip reports close 14 days on, so from 2026-11-24 every
  // run died with "This crew's day has come, so it stays Nov 23 until its trip reports close on
  // Dec 07" and render-guards was red on main for three days with the app correct. The rule is
  // right; the fixture was asking for something no organizer may do. So: keep the day while the
  // recap is still open for it (yesterday back to 14 days ago, exactly the trigger's window), and
  // move it to yesterday only once that window has closed, which is also exactly when the trigger
  // lets it move. Written by the crew's CREATOR on their own JWT (update policy created_by =
  // auth.uid()), read back.
  //
  // The CREW CARD and CHAT assertions no longer lean on this crew: after 3 days
  // (CREW_ARCHIVE_GRACE_DAYS) a crew whose day passed is a PAST crew, so for 11 of every 15 days it
  // is not a card on the Crews tab. The crew below that never agrees a day carries those.
  const DURABLE_CREW_MEET = "Heliotrope Ridge TH";
  const dayNum = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000;
  {
    const got = await asUser(session, `crews?route_id=eq.${CREW_ROUTE_ID}&meet_place=eq.${encodeURIComponent(DURABLE_CREW_MEET)}&select=id,created_by,dates,agreed_date`);
    assertHealthy(got, "reading the durable crew's day");
    const rows = Array.isArray(got.json) ? got.json : [];
    if (!rows.length) throw new Error("the durable crew (North Ridge, " + DURABLE_CREW_MEET + ") is not readable by the owner — re-run scripts/oneoff/seed-ci-test-fixture.mjs");
    const day = fixtureTripDay();
    for (const c of rows) {
      const had = String(c.agreed_date || "").slice(0, 10);
      const age = /^\d{4}-\d{2}-\d{2}$/.test(had) ? dayNum(day) - dayNum(had) : null;
      if (age !== null && age >= 0 && age <= 13) { log(`  the durable crew's trip day is ${had}, ${age} day(s) before yesterday: its recap is still open, so it stays`); continue; }
      const by = c.created_by === session.user.id ? session : c.created_by === mateSession.user.id ? mateSession : null;
      if (!by) throw new Error(`the durable crew ${c.id} belongs to neither fixture account, so nobody here may lock its day`);
      const up = await asUser(by, `crews?id=eq.${c.id}&select=id,agreed_date`, { method: "PATCH", body: JSON.stringify({ dates: [day], agreed_date: day, date_forced: true }) });
      assertHealthy(up, "locking the durable crew's day");
      if (up.status >= 300 || String(up.json?.[0]?.agreed_date || "").slice(0, 10) !== day) throw new Error(`could not lock the durable crew's day (HTTP ${up.status}): ${(up.text || "").slice(0, 200)}`);
      log(`  locked the durable crew's day to yesterday (${had || "none"} -> ${day}): its recap lists the crewmate for 14 days (0519)`);
    }
  }

  // THE DURABLE CREW CARD: the same two climbers on the same route, with NO agreed day and proposed
  // days three weeks out, so it is an ACTIVE crew card on every run whatever the trip crew's day is.
  // Created once by the OWNER (0408 seats the creator; the creator may seat the mate CONFIRMED, the
  // same path the per-run invite crew uses), found again by its meet place, and its proposed days
  // rolled forward whenever they come within a week, so it never ages into a past crew (#3816).
  // Never swept: the stale sweep above only takes crews the MATE created.
  // Handed back as `crew.id`, so a walk opens THIS crew by its card and not whichever card is first:
  // the accounts are shared, and another job's crew can sort above it mid-teardown.
  let crewCardId = null;
  {
    const CARD_MEET = "Glacier Creek Rd gate";
    const got = await asUser(session, `crews?route_id=eq.${CREW_ROUTE_ID}&meet_place=eq.${encodeURIComponent(CARD_MEET)}&created_by=eq.${session.user.id}&select=id,dates,agreed_date&order=created_at.asc`);
    assertHealthy(got, "reading the durable crew card");
    let card = Array.isArray(got.json) ? got.json[0] : null;
    if (!card) {
      const mkCard = await asUser(session, "crews", { method: "POST", body: JSON.stringify({ created_by: session.user.id, route_id: CREW_ROUTE_ID, dates: fixtureCrewDays(1), meet_place: CARD_MEET, meet_time: "05:00", cap: 4, private: true }) });
      assertHealthy(mkCard, "creating the durable crew card");
      card = mkCard.json?.[0];
      if (!card?.id) throw new Error(`could not create the durable crew card (HTTP ${mkCard.status}): ${(mkCard.text || "").slice(0, 200)}`);
      log(`  created the durable crew card ${card.id.slice(0, 8)} (owner + mate, no agreed day)`);
    }
    if (!(await alreadySeated(session, card.id, session.user.id))) {
      const s1 = await asUser(session, "crew_members", { method: "POST", body: JSON.stringify({ crew_id: card.id, user_id: session.user.id, status: "confirmed", invited_by: session.user.id }) });
      assertHealthy(s1, "seating the owner in the durable crew card");
    }
    // The owner INVITES and the mate ACCEPTS on their own JWT: "Only the climber themselves can accept a
    // crew invite" (403), so a creator cannot seat anyone else as confirmed. Same path the area crew's
    // accept below takes, and the path a real invite takes.
    if (!(await alreadySeated(session, card.id, mateSession.user.id))) {
      const has = await asUser(session, `crew_members?crew_id=eq.${card.id}&user_id=eq.${mateSession.user.id}&select=status`);
      assertHealthy(has, "reading the mate's seat in the durable crew card");
      if (!(Array.isArray(has.json) && has.json.length)) {
        const inv = await asUser(session, "crew_members", { method: "POST", body: JSON.stringify({ crew_id: card.id, user_id: mateSession.user.id, status: "invited", invited_by: session.user.id }) });
        assertHealthy(inv, "inviting the mate to the durable crew card");
        if (inv.status >= 300) throw new Error(`could not invite the mate to the durable crew card (HTTP ${inv.status}): ${(inv.text || "").slice(0, 200)}`);
      }
      const acc = await asUser(mateSession, `crew_members?crew_id=eq.${card.id}&user_id=eq.${mateSession.user.id}`, { method: "PATCH", body: JSON.stringify({ status: "confirmed" }) });
      assertHealthy(acc, "the mate accepting the durable crew card");
      if (acc.status >= 300 || !Array.isArray(acc.json) || acc.json.length !== 1) throw new Error(`the mate could not accept the durable crew card (HTTP ${acc.status}): ${(acc.text || "").slice(0, 200)}`);
      log("  the mate accepted the durable crew card's invite — both CONFIRMED");
    }
    const last = (card.dates || []).map((d) => String(d).slice(0, 10)).sort().pop() || "";
    const today = fixtureTripDay(new Date(Date.now() + 86400000));
    if (card.agreed_date || !last || dayNum(last) - dayNum(today) < 7) {
      const roll = await asUser(session, `crews?id=eq.${card.id}&select=id,dates`, { method: "PATCH", body: JSON.stringify({ dates: fixtureCrewDays(1), agreed_date: null, date_forced: false }) });
      assertHealthy(roll, "rolling the durable crew card's days forward");
      if (roll.status >= 300) throw new Error(`could not roll the durable crew card's days forward (HTTP ${roll.status}): ${(roll.text || "").slice(0, 200)}`);
      log(`  rolled the durable crew card's proposed day forward to ${fixtureCrewDays(1)[0]}`);
    }
    crewCardId = card.id;
  }

  // AND NO CREW OF THESE ACCOUNTS IS LISTED. `crews` itself is read by its organizer and members only,
  // but `crew_listings` shows every crew that is not PRIVATE (0426) to everybody, signed out included:
  // the durable crew card above stood in Crews > Find and on North Ridge's own page with a Request join
  // button nobody would ever answer (2026-12-30). Every crew made here is made private, and this turns
  // off the ones made before that. Read back: a 200 is not evidence the row changed.
  for (const s of [session, mateSession]) {
    const listed = await asUser(s, `crews?created_by=eq.${s.user.id}&private=is.false&select=id`);
    assertHealthy(listed, "reading which fixture crews are listed");
    if (!Array.isArray(listed.json)) throw new Error(`could not read which fixture crews are listed (HTTP ${listed.status}): ${(listed.text || "").slice(0, 200)}`);
    if (!listed.json.length) continue;
    const these = `crews?id=in.(${listed.json.map((c) => c.id).join(",")})`;
    const unlist = await asUser(s, these, { method: "PATCH", body: JSON.stringify({ private: true }) });
    assertHealthy(unlist, "taking the fixture crews off the open crews list");
    const still = await asUser(s, `${these}&private=is.false&select=id`);
    assertHealthy(still, "re-reading the fixture crews");
    if (!Array.isArray(still.json) || still.json.length) throw new Error(`a fixture crew is still on the open crews list (HTTP ${unlist.status}): a climber could ask to join it. Refusing to walk rather than showing it.`);
    log(`  took ${listed.json.length} fixture crew(s) off the open crews list (private)`);
  }

  const mk = await asUser(session, "groups", {
    method: "POST",
    body: JSON.stringify({
      created_by: session.user.id, name: groupName, blurb: "Per-run fixture for check:signed-in.",
      location: "North Cascades", disciplines: ["alpine"], visibility: "public",
    }),
  });
  assertHealthy(mk, "creating this run's group");
  const group = mk.json?.[0];
  if (!group?.id) throw new Error(`could not create this run's group (HTTP ${mk.status}): ${(mk.text || "").slice(0, 200)}`);

  // The MATE seats themselves. A group owner cannot add a member (403) — that is the policy,
  // and it is what a real join does; seeding it any other way would manufacture a state the
  // app's own flow cannot reach.
  const join = await asUser(mateSession, "group_members", {
    method: "POST",
    body: JSON.stringify({ group_id: group.id, user_id: mateSession.user.id, role: "member" }),
  });
  assertHealthy(join, "seating the mate in this run's group");
  if (join.status >= 300) throw new Error(`the mate could not join this run's group (HTTP ${join.status}): ${(join.text || "").slice(0, 200)}`);

  // AND THEN HIDE IT. `groups read public or member` makes a public group readable by
  // everyone, and useMyGroups() selects every group with no filter, ordered created_at DESC
  // — so while this walk runs, a real climber opening the Groups tab sees "CI Fixture Alpine
  // Club (run 32274…)" at the TOP of their list. That is the same objection that made
  // `discoverable=false` mandatory for the durable PROFILES, and it was never applied to the
  // groups those accounts create. Measured 2026-08-19: the live project held two groups and
  // both were fixtures, so a real user's Groups tab was 100% test data.
  //
  // The order here is measured, not guessed, and it is the only order that works:
  //   * creating with visibility:'private' is refused outright — 42501, RLS. The live INSERT
  //     policy requires a group to START public, which 0090's file does not say; the file and
  //     the live policy disagree, so read this from the probe, not from the migration.
  //   * the mate joins BEFORE the flip, deliberately. group_members' insert policy carries no
  //     visibility clause in the file — but the file was already wrong once above, and a join
  //     that silently started failing would break the walk's whole reason to exist (a uuid
  //     member on the roster). Joining while public keeps that on the path already proven.
  // Exposure therefore drops from the full ~4-minute walk to about a second.
  const hide = await asUser(session, `groups?id=eq.${group.id}`, {
    method: "PATCH", body: JSON.stringify({ visibility: "private" }),
  });
  assertHealthy(hide, "hiding this run's group from real users");
  if (hide.json?.[0]?.visibility !== "private") {
    throw new Error(`this run's group is still ${JSON.stringify(hide.json?.[0]?.visibility ?? "unknown")} (HTTP ${hide.status}) — it would be listed in every real user's Groups tab. Refusing to walk rather than exposing it.`);
  }
  group.visibility = "private";
  log(`  created this job's own group ${JSON.stringify(groupName)}, private — no other JOB or run can touch it, and no real user can see it`);

  // A per-run crew owned by the MATE, with the owner left INVITED and never confirmed.
  //
  // check:outage documented this as a blind spot about itself: "No crew invites" was on screen
  // in the HEALTHY run too, because the mate JOINS the durable crew rather than staying invited.
  // The outage introduced nothing, so rule 2 stayed quiet and rule 1 was satisfied by the
  // friend-requests section beside it -- leaving the gate #1212 put in front of that sentence
  // real and unverifiable. An absence the fixture happens to share is unmeasurable, not absent.
  //
  // PER-RUN for the same reason the group is: this is state the walk asserts on, so two
  // concurrent runs sharing one invite would read each other's writes.
  //
  // Made PRIVATE, so it is never on the open crews list. This said a crew "cannot surface in a real
  // climber's app" because `crews` RLS has no public class; `crew_listings` is a view that reads past it.
  const mkCrew = await asUser(mateSession, "crews", {
    method: "POST",
    body: JSON.stringify({
      created_by: mateSession.user.id, route_id: CREW_ROUTE_ID, dates: fixtureCrewDays(1),
      meet_place: "Coleman Deming TH", meet_time: "05:00", cap: 3, private: true,
    }),
  });
  assertHealthy(mkCrew, "creating this run's invite crew");
  const inviteCrew = mkCrew.json?.[0];
  if (!inviteCrew?.id) throw new Error(`could not create this run's invite crew (HTTP ${mkCrew.status}): ${(mkCrew.text || "").slice(0, 200)}`);

  // The MATE does the inviting, because that is what the live policy requires: `join or invite`
  // demands invited_by = auth.uid() AND (you created the crew, or you are seating yourself at a
  // status other than confirmed). Doing it as the owner would manufacture a state the app's own
  // flow cannot reach -- the trap this repo already records for the accepted connection.
  for (const [uid, status] of [[mateSession.user.id, "confirmed"], [session.user.id, "invited"]]) {
    if (uid === mateSession.user.id && await alreadySeated(mateSession, inviteCrew.id, uid)) continue;
    const seat = await asUser(mateSession, "crew_members", {
      method: "POST",
      body: JSON.stringify({ crew_id: inviteCrew.id, user_id: uid, status, invited_by: mateSession.user.id }),
    });
    assertHealthy(seat, `seating ${status} member in this run's invite crew`);
    if (seat.status >= 300) throw new Error(`could not seat the ${status} member (HTTP ${seat.status}): ${(seat.text || "").slice(0, 200)}`);
  }
  log(`  created this run's invite crew ${inviteCrew.id.slice(0, 8)}, owned by the mate, owner INVITED and not confirmed`);

  // AN AREA CREW TOO (0302): a crag session bound to a crag, not a route, so the walks prove the
  // second shape renders — the invite card names the crag, the Crew tab lists it, nothing prints
  // "undefined". Same owner, same seating, same 45-minute sweep (by area_id, since it has no route).
  const AREA_CREW_AREA_ID = "wa_world_wall"; // World Wall, Little Si — a crag that is in the live catalog
  const staleAreaCrews = await asUser(mateSession,
    `crews?select=id&created_by=eq.${mateSession.user.id}` +
    `&area_id=eq.${AREA_CREW_AREA_ID}&created_at=lt.${staleBefore}`);
  const staleAreaCrewRows = Array.isArray(staleAreaCrews.json) ? staleAreaCrews.json : [];
  let sweptAreaCrews = 0;
  for (const c of staleAreaCrewRows) {
    const d = await asUser(mateSession, `crews?id=eq.${c.id}`, { method: "DELETE" });
    if (d.status < 300) sweptAreaCrews++;
  }
  if (staleAreaCrewRows.length) log(`  swept ${sweptAreaCrews}/${staleAreaCrewRows.length} fixture AREA crew(s) left by earlier runs (older than 45 min)`);
  const mkArea = await asUser(mateSession, "crews", {
    method: "POST",
    body: JSON.stringify({
      created_by: mateSession.user.id, route_id: null, area_id: AREA_CREW_AREA_ID, discipline: "sport",
      dates: fixtureCrewDays(1), meet_place: "Lower lot", meet_time: "09:00", cap: 3, private: true,
    }),
  });
  assertHealthy(mkArea, "creating this run's area crew");
  const areaCrew = mkArea.json?.[0];
  if (!areaCrew?.id) throw new Error(`could not create this run's area crew (HTTP ${mkArea.status}): ${(mkArea.text || "").slice(0, 200)}`);
  // Both CONFIRMED, so the session renders as a crew CARD on the Crews view — the surface that prints
  // the place name, the Session steps and the roster — rather than as an invite under Requests.
  // The creator can seat another climber only as INVITED ("Only the climber themselves can accept a
  // crew invite", 0086/0227 — the first draft seated the owner confirmed and CI answered 403), so the
  // mate invites and the OWNER accepts, which is exactly the app's own flow.
  for (const [uid, status] of [[mateSession.user.id, "confirmed"], [session.user.id, "invited"]]) {
    if (uid === mateSession.user.id && await alreadySeated(mateSession, areaCrew.id, uid)) continue;
    const seat = await asUser(mateSession, "crew_members", {
      method: "POST",
      body: JSON.stringify({ crew_id: areaCrew.id, user_id: uid, status, invited_by: mateSession.user.id }),
    });
    assertHealthy(seat, `seating ${status} member in this run's area crew`);
    if (seat.status >= 300) throw new Error(`could not seat the ${status} member in the area crew (HTTP ${seat.status}): ${(seat.text || "").slice(0, 200)}`);
  }
  const accept = await asUser(session, `crew_members?crew_id=eq.${areaCrew.id}&user_id=eq.${session.user.id}`, {
    method: "PATCH", body: JSON.stringify({ status: "confirmed" }),
  });
  assertHealthy(accept, "the owner accepting this run's area crew invite");
  if (accept.status >= 300 || !Array.isArray(accept.json) || accept.json.length !== 1) throw new Error(`the owner could not accept the area crew invite (HTTP ${accept.status}): ${(accept.text || "").slice(0, 200)}`);
  log(`  created this run's AREA crew ${areaCrew.id.slice(0, 8)} at ${AREA_CREW_AREA_ID} (sport), owned by the mate; the owner accepted — both CONFIRMED`);

  return {
    owner: { id: session.user.id, email: ownerEmail, name: "CI Fixture Owner" },
    mate: { id: mateSession.user.id, email: mateEmail, name: mate.name, username: mate.username || null },
    // THE SECOND ACCOUNT'S SESSION, which this fixture has held all along and did not hand back.
    // Three merged PRs stated that CI could not run a two-account walk because "the durable pair
    // does not expose the mate's password" — and the password was never the point: signIn() above
    // already used it, so the session exists. The blocker was a missing property. A walk that
    // needs the second account to WRITE (a vouch, a message, a crew invite) can now do it under
    // the mate's own JWT in CI exactly as it does locally, which is the whole reason those probes
    // refuse the service key. What still gates each one is CONCURRENCY on these shared accounts,
    // and that is per-probe rather than general: a `messages` insert is safe because two runs'
    // rows coexist and teardown deletes by id, while `vouches` is UNIQUE(from_id, to_id) so a
    // second run is refused and a shared row is torn down under the first.
    mateSession,
    crew: { id: crewCardId },
    group,
    inviteCrew,
    // The AREA crew (0302): a crag session at World Wall the owner is invited to.
    areaCrew: { id: areaCrew.id, areaId: AREA_CREW_AREA_ID, areaName: "World Wall", discipline: "sport" },
    session,
    // The accounts stay; this run's group and invite crew do not. Returning the names of rows
    // that could NOT be removed matches createFixture's contract, so a leak is reported rather
    // than accumulating silently in a live project.
    async cleanup() {
      const leaked = [];
      const del = await asUser(session, `groups?id=eq.${group.id}`, { method: "DELETE" });
      if (del.status >= 300) leaked.push(`group ${groupName} (HTTP ${del.status})`);
      else {
        const left = await asUser(session, `groups?id=eq.${group.id}&select=id`);
        if (Array.isArray(left.json) && left.json.length) leaked.push(`group ${groupName} (still present after DELETE)`);
      }
      // Deleted BY THE MATE, who created it -- the owner is only an invited member and the
      // crews delete policy is the creator's. crew_members is ON DELETE CASCADE, so the two
      // membership rows go with it.
      const dc = await asUser(mateSession, `crews?id=eq.${inviteCrew.id}`, { method: "DELETE" });
      if (dc.status >= 300) leaked.push(`invite crew ${inviteCrew.id} (HTTP ${dc.status})`);
      else {
        const left = await asUser(mateSession, `crews?id=eq.${inviteCrew.id}&select=id`);
        if (Array.isArray(left.json) && left.json.length) leaked.push(`invite crew ${inviteCrew.id} (still present after DELETE)`);
      }
      const da = await asUser(mateSession, `crews?id=eq.${areaCrew.id}`, { method: "DELETE" });
      if (da.status >= 300) leaked.push(`area crew ${areaCrew.id} (HTTP ${da.status})`);
      else {
        const left = await asUser(mateSession, `crews?id=eq.${areaCrew.id}&select=id`);
        if (Array.isArray(left.json) && left.json.length) leaked.push(`area crew ${areaCrew.id} (still present after DELETE)`);
      }
      return leaked;
    },
  };
}
