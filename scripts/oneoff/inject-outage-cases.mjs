import "../lib/planted-bugs.mjs"; // puts the source back however this ends
import { NPM, NPM_PRE } from "../lib/npx.mjs";
// Injection cases for check:outage.
//
// The expected result of that guard is "no findings", which is exactly what a BROKEN guard
// prints. So each case below reverts a real, merged fix and requires the guard to fail while
// NAMING the screen it broke — a run that dies from a port race or a dead database must not
// count as a catch.
//
// Every case proves its edit LANDED, by checksum, before it judges the guard. This repo has
// twice recorded an injection reported as "guard missed" when the edit never applied (a `sed`
// that hit the wrong one of two identical lines; a perl escape that worked on bytes). An
// injection that produces a different failure is not a catch.
//
// Cases, in order:
//   1. partners  — revert #1164: PartnerSearch stops taking objectivesUnavailable.  MUST FAIL,
//                  naming Partners.
//   2. home      — revert #1172: the Home tiles print their counts again.           MUST FAIL,
//                  naming Home:revisited (never plain Home — that entry is printed as evidence
//                  and never judged, because it is measured before the reads settle).
//   3. logbook   — revert #1155: MyAscents stops taking logsUnavailable.            MUST FAIL,
//                  naming Logbook:Completed.
//   4. friends   — revert the Crew:Friends fix.                                    MUST FAIL,
//                  naming Crew:Friends.
//   5. groups    — revert the Groups screen's fix: For you stops checking         MUST FAIL,
//                  groupsUnavailable. Naming Groups. (It was Crew:Groups and reverted the
//                  "0 joined" header until Groups became its own screen, 2026-10-14.)
//   6. invites   — revert the crew-invites heading.                                MUST FAIL,
//                  naming Crew:Requests. It expected a PASS until the fixture gained a
//                  pending invite; that PASS was a stale-bookkeeping alarm and it fired.
//   7. (ranks    — removed; see the note beside the cases. A caveat visible only in failure cannot be
//                  proved by a guard that judges lies.)
//   8. nothing   — no edit at all.                                                 MUST PASS.
//                  Without this the others are satisfied by a guard that always fails.
//
// Cases 4-6 also prove the WALK reaches those three sub-views at all, which is a separate claim
// from whether the fix works: `crewView` defaults to "crews", so before this they were three
// screens the guard had never opened, and a screen that is never opened has no findings for the
// same reason an empty query has no rows.
//
// The "nothing" case is not decoration. The others alone are passed by `process.exitCode = 1` at
// the top of the file; only the pair pins the guard to reporting something real.
//
// The fail-closed paths are cheaper to exercise by hand and are NOT run here:
//   ONLY=nosuchtable npm run check:outage   -> "NOTHING WAS BLOCKED", exit 1
// which is the case that matters most, since a guard measuring nothing prints a clean table.
//
// Usage: node scripts/oneoff/inject-outage-cases.mjs [case ...]
// Each case takes a full healthy+failing walk (~4 min), so name the ones you want.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const sum = (p) => crypto.createHash("sha1").update(fs.readFileSync(p)).digest("hex").slice(0, 12);

const CASES = {
  partners: {
    file: "src/components/DiscoverTab.tsx",
    from: "objectivesUnavailable={objectivesUnavailable} meListed={",
    to: "meListed={",
    // Isolated to ONE table (ONLY=). Under a blanket outage the Partners screen already says
    // "Couldn’t load climbers" from other sections, so rule 1 is satisfied whether or not this prop
    // is wired -- the revert read as MISSED. Failing only `objectives` leaves that one sentence the
    // only thing that can differ.
    only: "objectives",
    expect: "fail",
    names: /^ {2}Partners — /m,
  },
  home: {
    file: "src/components/TodayTab.tsx",
    from: 'My objectives",objectivesUnavailable?"couldn’t load":""',
    to: 'My objectives",""',
    expect: "fail",
    names: /Home:revisited/,
  },
  logbook: {
    file: "src/components/LogbookTab.tsx",
    from: "<MyAscents logsUnavailable={logsUnavailable} routeById={routeById}",
    to: "<MyAscents routeById={routeById}",
    // TWO call sites, and the harness refused this case until it said so. MyAscents is mounted
    // from both the Logbook tab and the Me tab; reverting one leaves the other wired, so the
    // screen under test would have kept its fix and the run would have read as a MISS.
    // Since PR61 the two call sites are in two files (LogbookTab.tsx and RoutesTab.tsx); the walk's
    // Logbook:Completed screen draws the LogbookTab one, so that is the one reverted.
    hits: 1,
    expect: "fail",
    // The FINDING line, not the screen name: the table printed on every run names it regardless.
    names: /^ {2}Logbook:Completed — /m,
  },
  // The three Crew sub-views. Each reverts ONE surface, because reverting all three at once
  // cannot tell "the guard sees this screen" from "the guard sees the Crew tab behind it".
  friends: {
    // The Friends view moved to its own component (PR61). Anchored on ITS notice: the old bare
    // anchor now also matches App's two share sheets, which are not what Crew:Friends draws.
    file: "src/components/CrewFriendsView.tsx",
    // Neutralise the CONDITION rather than deleting a branch: cutting the ternary in half leaves
    // unbalanced JSX, and an injection that produces a SYNTAX ERROR is not a catch -- the guard
    // would fail on a blank app and read as though it had found the defect.
    from: '{connectionsUnavailable?"Couldn’t load your friends — this is not an empty list.',
    to: '{false?"Couldn’t load your friends — this is not an empty list.',
    expect: "fail",
    names: /Crew:Friends/,
  },
  groups: {
    file: "src/components/GroupsTab.tsx",
    // Your groups is the view the walk lands on (For you until the 2026-12-02 redesign). Neutralise
    // the CONDITION on its list of your groups, as friends does, so the JSX stays balanced; the same
    // flag guards the other views, which the walk never opens.
    from: '{groupsUnavailable?note(notLoaded):(function(){const list=groupsByLastPost(',
    to: '{false?note(notLoaded):(function(){const list=groupsByLastPost(',
    expect: "fail",
    // The FINDING line, not the word: every run prints a table naming every screen, so a bare
    // /Groups/ would match a failure about any screen at all.
    names: /^ {2}Groups — /m,
  },
  // THE ALARM FIRED AND THIS CASE CHANGED BECAUSE OF IT.
  //
  // It used to expect a PASS, with a comment saying the crew-invites heading was unmeasurable:
  // "No crew invites" was on screen in the HEALTHY run too, because the fixture's mate JOINED
  // the crew rather than staying invited. Rule 2 only flags a claim the OUTAGE INTRODUCED, so it
  // stayed quiet, and rule 1 was satisfied by the friend-requests section beside it -- leaving a
  // real gate on main that no guard could see. An absence the fixture happens to share is
  // unmeasurable, not absent.
  //
  // The fixture now seats the owner as INVITED in a second crew owned by the mate, so the
  // healthy run shows a pending invite and the failing run must say it could not be read. That
  // is the coverage arriving, which is exactly what the PASS was there to prompt -- so the case
  // becomes expect:"fail" rather than being quietly deleted.
  invites: {
    file: "src/components/CrewRequestsView.tsx",
    from: '>{crewInvitesUnavailable?"Couldn’t load your crew invites":"No crew invites"}</div>',
    to: '>No crew invites</div>',
    expect: "fail",
    names: /Crew:Requests/,
  },
  // RANKS CASE REMOVED (2026-11): it reverted Leaderboards' `logsUnavailable` caveat ("your own
  // standing here is understated"). That is no longer provable by check:outage. Under a blanket
  // outage the board has since gained a rankings read whose own notice ("unread rather than empty")
  // satisfies rule 1 with or without the caveat, so the revert read as MISSED. Isolating the climbs
  // read (ONLY=climb_logs) does not help: Ranks then renders IDENTICAL with the caveat gone, and an
  // IDENTICAL screen is by design "seed-backed, proves nothing" -- the guard only sees a screen
  // that LIES, and removing a caveat that was visible only in failure leaves nothing to lie with.
  // The walk still reaches Ranks (the rankings notice is judged by every other case's table).
  nothing: { expect: "pass" },
};

// Named cases run alone (each is a full ~4 min walk). With NONE named the whole suite runs, so
// "run it and read the exit code" proves every case rather than exiting 1 on a usage message.
const named = process.argv.slice(2);
if (named.some((a) => !CASES[a])) {
  console.log("unknown case. Cases: " + Object.keys(CASES).join(" "));
  process.exit(1);
}
const wanted = named.length ? named : Object.keys(CASES);

// Every bad outcome prints the guard's own table and its verdict lines. A case that misbehaves
// with no evidence cannot be acted on: "the guard did not catch it", "that screen did not settle
// on a loaded box so it compared equal and was skipped", and "it failed on a DIFFERENT screen"
// look identical from an exit code, and they need three different repairs.
const TABLE_RE = /CHANGED|IDENTICAL|ok —|FAILED|DID NOT RUN|— the outage introduced|nothing on it says/;
const dump = (out) => {
  const rows = out.split("\n").filter((l) => TABLE_RE.test(l));
  if (rows.length) return rows.map((l) => "      " + l.trim()).join("\n");
  // No table at all means the guard never reached its verdict -- it threw. Show the tail so the
  // reason is visible instead of leaving a blank block under a confident-sounding label.
  return out.split("\n").filter(Boolean).slice(-10).map((l) => "      | " + l.trim()).join("\n");
};
// A guard that THREW is not a guard that disagreed. Exit 1 from a crash (a dev server that never
// came up on a loaded box, a browser launch failure) would otherwise be filed as "failed for the
// wrong reason", which reads as a defect in the checker and sends you editing a correct file.
const crashed = (out) => !TABLE_RE.test(out);

let bad = 0;
for (const name of wanted) {
  const c = CASES[name];
  const p = c.file ? path.join(ROOT, c.file) : null;
  const original = p ? fs.readFileSync(p, "utf8") : null;
  let landed = true;

  try {
    if (p) {
      const before = sum(p);
      const want = c.hits || 1;
      const n = original.split(c.from).length - 1;
      if (n !== want) {
        console.log(`\n[${name}] EDIT NEVER LANDED — pattern matched ${n} times, expected ${want}. ` +
          `Fix the CASE before doubting the guard.`);
        bad++;
        continue;
      }
      fs.writeFileSync(p, original.split(c.from).join(c.to));
      landed = sum(p) !== before;
      if (!landed) {
        console.log(`\n[${name}] EDIT NEVER LANDED — checksum unchanged.`);
        bad++;
        continue;
      }
      console.log(`\n[${name}] injected into ${c.file} (${before} -> ${sum(p)})`);
    } else {
      console.log(`\n[${name}] no edit — the guard must PASS on an unmodified tree`);
    }

    const r = spawnSync(NPM, [...NPM_PRE, "run", "check:outage"],
      { encoding: "utf8", cwd: ROOT, env: c.only ? { ...process.env, ONLY: c.only } : process.env });
    const out = (r.stdout || "") + (r.stderr || "");
    const failed = r.status !== 0;
    const dead = /DID NOT RUN/.test(out);

    if (!dead && crashed(out)) {
      console.log(`  INCONCLUSIVE — the guard produced no per-screen table, so it threw rather ` +
        `than reaching a verdict. This is an environment failure, not a catch and not a miss.`);
      console.log(dump(out));
      bad++;
    } else if (dead) {
      console.log(`  INCONCLUSIVE — the guard reported it did not run. That is not a catch.`);
      console.log("  " + (out.match(/check:outage DID NOT RUN.*/) || [""])[0]);
      bad++;
    } else if (c.expect === "fail" && failed && c.names.test(out)) {
      console.log(`  caught, and named the right screen (exit ${r.status})`);
    } else if (c.expect === "fail" && failed) {
      console.log(`  FAILED FOR THE WRONG REASON — exit ${r.status} but ${c.names} is not in the output.`);
      console.log(dump(out));
      bad++;
    } else if (c.expect === "fail") {
      console.log(`  MISSED — the guard passed with the fix reverted.`);
      // Print the guard's own per-screen table. A miss with no evidence cannot be acted on:
      // "the guard did not catch it" and "that screen did not settle on a loaded box, so it
      // compared equal and was skipped" look identical from the exit code alone, and they need
      // opposite repairs.
      console.log(dump(out));
      bad++;
    } else if (c.expect === "pass" && !failed) {
      console.log(`  passed, as it must on a clean tree`);
    } else {
      console.log(`  FALSE POSITIVE — the guard failed on an unmodified tree.`);
      console.log(dump(out));
      bad++;
    }
  } finally {
    if (p && original !== null) {
      fs.writeFileSync(p, original);
      console.log(`  restored ${c.file} (${sum(p)})`);
    }
  }
}

console.log(bad ? `\n${bad} case(s) did not behave` : "\nall cases behaved");
process.exit(bad ? 1 : 0);
