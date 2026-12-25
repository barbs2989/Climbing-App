// Is check:policy-claims measuring anything?
//
// Its healthy output is a column of "ok", which is exactly what a guard with a broken scan prints
// — and this one guards a LEGAL DOCUMENT, where a false green is worst. So each defect it claims
// to catch is put back, one at a time, and the guard has to fail with a message NAMING that
// defect. A run that dies for some other reason is not a catch; this repo has read one as the
// other twice before.
//
// Every case proves its edit LANDED by checksum before the guard is believed, and restores the
// file byte-identically afterwards. Do not commit while this runs: it edits app sources in place.
import "../lib/planted-bugs.mjs"; // puts the source back however this ends
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const sum = (p) => crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, p))).digest("hex");

// The real pre-#1522 sentence, restored verbatim rather than approximated.
const OLD_S4 = `<li><h3>Location</h3><p>You control location sharing. “Approximate location only” shares your city rather than your exact spot.`;
const NEW_S4 = `<li><h3>Location</h3><p>Your profile carries the home area you type in`;

const CASES = [
  {
    name: "oldtext",
    why: "the real pre-#1522 §4 sentence, restored verbatim — a switch nobody has, plus float plans and search-and-rescue",
    file: "lib/LegalView.jsx",
    find: `["Location","Your profile carries the home area you type in — a city or region, not a coordinate — and, if you add one, your zip code. Only you can read your zip. When another signed-in climber searches for partners near them, you appear only if you chose to be listed, and they see roughly how far away you are — measured between zip-code centres and rounded up to the next 5 miles — never your zip. Someone who searched repeatedly from different places could still narrow down roughly which area you live in; leave the zip blank if that matters to you. A crew’s organizer can save where the crew will meet — a name and, if they add one, a point on the map — and the people on that crew or invited to it can read it; it is not shown on a crew’s public listing or share link. Your device’s position is read only when you tap for it. A map’s find-me control reads it to centre that map and mark you on it, and the corners of the map you are then looking at are sent to us to find the climbs in view; that position is not stored. “Use my current location” while you set up your profile reads it, rounded to about a kilometre, and sends that rounded point to the place-name lookup the map search uses, to fill in your town and zip code; you see both before anything is saved, and the position itself is not stored. “Near me now” in partner search reads it, rounded to about a kilometre, to find listed climbers near it, and it is not stored. “I’m at the base” on a climb reads it to check you are standing at the start of that climb, and only if the check passes do we store that position against your account — with no signal, the reading waits on your phone until it can be sent. Other climbers see a checked-in spot and how many climbers stood there, never who or when, and you can remove your check-in from the climb’s page. Once enough climbers agree on a spot that it becomes the climb’s start on the map, each of them earns contribution points: they are added to your total for that area, on Top contributors and on Ranks, which do not say what the points were for, and are not shown if you turn off “Show me on leaderboards”. A GPS track is stored only when you attach one to a climb you log. Nothing runs in the background, and no feature reports your position to emergency services — the rescue numbers the app shows are a directory you call yourself."]`,
    repl: `["Location","You control location sharing. “Approximate location only” shares your city rather than your exact spot. Precise location, when enabled, powers nearby routes, weather, and — if you opt in — float plans and search-and-rescue."]`,
    expect: /You control location sharing/,
  },
  {
    name: "collect",
    why: "§1 goes back to promising the same absent enablement — the half a §4-only fix would have missed. Re-anchored when section 5 took 'optional emergency contacts' out of the collection list: the phrase was only this case's ANCHOR, never its subject, and check:injection-anchors is what caught the rot.",
    file: "lib/LegalView.jsx",
    find: "climbing logs, float plans you file against a crew, the home area you type in, your zip code if you add one, an emergency contact if you saved one before November 2026 (visible only to you; the app no longer asks for one or uses it, and it is deleted with your account), and the basic technical data",
    repl: "climbing logs, float plans you file against a crew, approximate or precise location when you enable it, and the basic technical data",
    expect: /location when you enable it/,
  },
  {
    name: "dropgps",
    why: "the GPS-track exception is dropped, so the policy claims location is never stored while climb_logs.gpx_track is written",
    file: "lib/LegalView.jsx",
    find: " A GPS track is stored only when you attach one to a climb you log.",
    repl: "",
    expect: /A GPS track is stored only when you attach one/,
  },
  {
    name: "versiondrift",
    why: "the rendered date is hardcoded, so shown and recorded drift — the invariant lib/policy.js states in a comment and nothing asserted",
    file: "lib/LegalView.jsx",
    find: "Last updated {policyVersionLabel(isA?ACCESS_UPDATED:POLICY_VERSION)}.",
    repl: "Last updated August 19, 2026.",
    expect: /a reader cannot see which version they are being asked to accept/,
  },
  {
    name: "anchorlost",
    // Renaming the function was the anchor loss while LegalView was a named export of core. It is a
    // default export of lib/LegalView.jsx now, so a rename changes nothing; losing the default
    // export is what would leave the guard with no LegalView to read, and it must refuse.
    why: "lib/LegalView.jsx stops default-exporting the component — the guard must refuse, not report a clean policy",
    file: "lib/LegalView.jsx",
    find: "export default function LegalView({kind,onBack,uid})",
    repl: "export function LegalView({kind,onBack,uid})",
    expect: /expected exactly one "export default function"/,
    wantExit: 1,
  },
  {
    // The ORIGINAL §3, restored verbatim. Note WHY it is still a defect: the name choice it
    // offers is real again (#1540 gave it a column), but "governed by your privacy settings"
    // still names the profile-visibility control, which IS still gated. Same sentence, different
    // half of it wrong -- which is exactly why the guard tests the clauses separately.
    name: "s3original",
    why: "§3 goes back to the original sentence, whose \"governed by your privacy settings\" still names a control the app withholds",
    file: "lib/LegalView.jsx",
    // Anchored on the FIRST sentence only: the rankings/tagged-partner disclosure (0194) now sits
    // between it and the connections sentence, and the case is about the opening clause.
    find: `["What others can see","Other climbers see your public profile — your username, or your real name if you choose to show it — along with the profile you fill in and the trust signals built from your climbing activity.`,
    repl: `["What others can see","Other climbers see your public profile as governed by your privacy settings — your username or real name, and the fields you choose to make visible.`,
    expect: /governed by your privacy settings/,
  },
  {
    // The LIMIT is the disclosure the original sentence never made, and dropping it is the
    // tempting "simplification" -- the policy would read cleanly and be quietly misleading.
    name: "s3limit",
    why: "§3 keeps the name choice but drops the limit, so it implies the switch governs every surface — FriendsList and CrewCard still show the account name either way",
    file: "lib/LegalView.jsx",
    find: ` Climbers you have connected with see the name on your account either way, in your friends list and crew rosters.`,
    repl: ``,
    // Match the guard's FAILURE message, not its ok() wording. The first version of this expected
    // "states the LIMIT of it", which is the text printed when the assertion PASSES -- so the case
    // reported MISSED while the guard was firing correctly, exit 1 and all. Reproduced in
    // isolation before changing anything, because "the guard missed" and "my expectation was
    // wrong" look identical from a red case.
    expect: /no longer says: "see the name on your account either way"/,
  },
  {
    // THE DEAD-BRANCH CASE. The first version of this guard paired promises to controls by fuzzy
    // name match, and 2 of 4 entries never connected -- they could not fire whatever the documents
    // said, which reads as coverage and is not. Renaming a gated control must now make the guard
    // report a BROKEN scan rather than quietly losing that promise.
    name: "staleentry",
    why: "a gated control is renamed, so a promise entry can no longer fire — the guard must say so instead of going silently dead",
    file: "src/components/SettingsPrivacySheet.tsx",
    find: `aria-label="Toggle online status"`,
    repl: `aria-label="Toggle my online status"`,
    expect: /can never fire|BROKEN/,
    wantExit: 2,
  },
  {
    name: "sheetclear",
    why: "the in-app sheet goes back to \"edit or clear anything\", which name, username and the avatar cannot honour",
    file: "src/components/PrivacySheet.tsx",
    find: `["Your control","You can edit your profile and settings at any time. Your name and username can be changed but not left blank; your profile photo can be changed or removed. To have data removed, use Settings → Your data."]`,
    repl: `["Your control","You can edit or clear anything from your profile and settings at any time."]`,
    expect: /edit or clear anything/,
  },
  {
    // The second branch: a rewrite that stops over-claiming but also stops saying anything is
    // the drift this assertion exists to catch, and it would pass a test that only looked for
    // the old sentence.
    name: "sheetvague",
    why: "the sheet's claim is softened into vagueness — no longer false, but it no longer says which fields cannot be cleared",
    file: "src/components/PrivacySheet.tsx",
    find: `You can edit your profile and settings at any time. Your name and username can be changed but not left blank; your profile photo can be changed or removed. To have data removed, use Settings → Your data.`,
    repl: `You can edit your profile and settings at any time.`,
    expect: /no longer states which fields cannot be cleared/,
  },
  {
    // Must stay SILENT: with the flag true the controls actually render, so a document describing
    // them is CORRECT. A guard that still fired here would forbid the fix.
    name: "flaglive",
    why: "PRIVACY_CONTROLS_LIVE=true makes the controls real, so describing them is no longer a false claim",
    file: "ClimbMatchCore.jsx",
    find: "const PRIVACY_CONTROLS_LIVE=false;",
    repl: "const PRIVACY_CONTROLS_LIVE=true;",
    mustPass: true,
  },
];

let failures = 0;
for (const c of CASES) {
  const p = path.join(ROOT, c.file);
  const before = fs.readFileSync(p, "utf8");
  const beforeSum = sum(c.file);
  const n = before.split(c.find).length - 1;
  if (n !== 1) {
    console.log(`\n${c.name}: HARNESS BUG — the anchor matched ${n} times in ${c.file}, so nothing was tested.`);
    failures++;
    continue;
  }
  fs.writeFileSync(p, before.replace(c.find, c.repl), "utf8");
  const landed = sum(c.file) !== beforeSum;

  let out = "", code = 0;
  try {
    out = execFileSync("node", [path.join(ROOT, "scripts/check-policy-claims.mjs")], { cwd: ROOT, encoding: "utf8" });
  } catch (e) {
    out = (e.stdout || "") + (e.stderr || "");
    code = e.status || 1;
  }
  fs.writeFileSync(p, before, "utf8");
  const restored = sum(c.file) === beforeSum;

  let verdict, good;
  if (c.mustPass) {
    good = code === 0;
    verdict = good ? "SILENT (correct)" : "FIRED — it should not have";
  } else {
    const named = c.expect.test(out);
    const wanted = c.wantExit || 1;
    good = code === wanted && named;
    verdict = good ? "CAUGHT" : "MISSED";
    if (!named) verdict += " (nothing matched " + c.expect + " — a failure for a different reason is not a catch)";
    if (code !== wanted) verdict += ` (exit ${code}, wanted ${wanted})`;
  }
  console.log(`\n${c.name}: ${verdict}   (edit landed: ${landed}, restored byte-identical: ${restored})`);
  console.log(`   ${c.why}`);
  if (!good || !landed || !restored) failures++;
}

console.log(`\n${failures ? `FAILED — ${failures} case(s)` : `ok — ${CASES.length}/${CASES.length}, the guard fires on every defect and stays silent on the one correct change`}`);
process.exit(failures ? 1 : 0);
