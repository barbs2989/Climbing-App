// Is check:preview-claims measuring anything?
//
// Since the 2026-09-30 owner decision the guard FORBIDS preview wording in toasts. Its healthy output
// is "every toast reads as the finished app", which is exactly what a guard that read no toasts would
// print. So real historical preview strings are put back, one at a time, and the guard must fail.
//
// Two cases must stay SILENT or fail CLOSED: a signed-out "on this device — sign in to keep it" is
// true in the finished app and must pass, and a renamed toast function must fail closed rather than
// report a clean app.
//
// Every case proves its edit LANDED by checksum and restores the file byte-identically. Do not
// commit while this runs: it edits an app source in place.
import "../lib/planted-bugs.mjs"; // puts the source back however this ends
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const F = path.join(ROOT, "ClimbMatch.jsx");
const GUARD = path.join(ROOT, "scripts/check-preview-claims.mjs");
// Since PR61 two of the strings live in Crew views lifted out of App; such a case names its file.
const FRIENDS = path.join(ROOT, "src/components/CrewFriendsView.tsx"), REQUESTS = path.join(ROOT, "src/components/CrewRequestsView.tsx");
const CHAT = path.join(ROOT, "lib/useChatSending.js"); // sending a message left App for this hook on 2026-12-26
const REMOVE = path.join(ROOT, "src/components/GroupMemberActionSheet.tsx"), SHARE = path.join(ROOT, "src/components/GroupPostShareSheet.tsx"); // the group's sheets, out of App the same day
const sum = (f = F) => crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex");

// Real historical strings (as they stood before 2026-09-30), restored one at a time.
const CASES = [
  // The kudos toast itself is gone (2026-12-26: Kudos just fills its button), so the historical wording is put
  // back on a toast that still stands, the group invite. The property proved is unchanged: 'this preview' fails.
  { name: "kudos",
    why: "the friends-feed kudos toast as it stood: 'this preview doesn’t deliver it'",
    find: 'showToast("Invited "+_first+" to the group")',
    repl: 'showToast("Kudos noted — this preview doesn’t deliver it to "+_first+".")',
    expect: /this preview/ },
  { name: "democrew",
    why: "a signed-in climber messaging a seed crew was told 'Demo crew'",
    file: CHAT,
    find: 'couldnt: "send that message", say: _msgFailed }); }\n  };\n\n  const sendMsg =',
    repl: 'couldnt: "send that message", say: _msgFailed }); } else if (uid) { showToast("Demo crew — messages here stay on this device and won’t be saved."); }\n  };\n\n  const sendMsg =',
    expect: /Demo crew/ },
  { name: "fornow", file: REMOVE,
    why: "the group member removal suffix '— on this device only for now' (the toast is in the remove sheet)",
    find: 'if(!signedIn)showToast("Removed "+name+" from the group on this device — sign in to keep it");',
    repl: 'showToast("Removed "+name+" from the group"+(action.db?"":" — on this device only for now"));',
    expect: /only for now/ },
  { name: "simulated",
    why: "the résumé PDF button toasted '(simulated in this preview)' and exported nothing",
    find: 'onExport={(t,h)=>printSheet(t,h,showToast)}',
    repl: 'onExport={()=>showToast("Résumé exported as PDF (simulated in this preview).")}',
    expect: /simulated/ },
  { name: "heading", file: REQUESTS,
    why: "a heading promising an outcome of approving, true of only half the rows it covers",
    find: '"Climbers asking to join a group you moderate."',
    repl: '"Climbers asking to join a group you moderate — approving adds them."',
    expect: /promises an outcome of approving/ },
  { name: "signedout", silent: true, file: SHARE,
    why: "the signed-out caveat is true in the finished app and must NOT be flagged",
    find: 'showToast("Link copied")',
    repl: 'showToast("Link copied on this device — sign in to keep it")' },
  { name: "renamed", dead: true,
    why: "if the toast function is renamed the guard reads nothing — it must say so, not pass",
    all: (s) => s.split("showToast(").join("showT0ast(") },
];

const before = sum();
const orig = fs.readFileSync(F, "utf8");

let clean = "";
try { clean = execFileSync("node", [GUARD], { encoding: "utf8" }); }
catch (e) { console.error("the guard already fails on a clean tree:\n" + (e.stdout || "")); process.exit(2); }
for (const c of CASES) {
  if (c.expect && c.expect.test(clean)) {
    console.error(`HARNESS BUG: ${c.name}'s expectation matches the HEALTHY run, so it cannot discriminate.`);
    process.exit(2);
  }
}

let bad = 0;
const origOf = Object.fromEntries([F, FRIENDS, REQUESTS, CHAT].map((f) => [f, fs.readFileSync(f, "utf8")]));
const beforeOf = Object.fromEntries([F, FRIENDS, REQUESTS, CHAT].map((f) => [f, sum(f)]));
for (const c of CASES) {
  const T = c.file || F, orig = origOf[T];
  let next;
  if (c.all) next = c.all(orig);
  else {
    const n = orig.split(c.find).length - 1;
    if (n !== 1) { console.log(`${c.name}: HARNESS — find matched ${n} times, not 1\n`); bad++; continue; }
    next = orig.replace(c.find, c.repl);
  }
  fs.writeFileSync(T, next, "utf8");
  const landed = sum(T) !== beforeOf[T];

  let out = "", code = 0;
  try { out = execFileSync("node", [GUARD], { encoding: "utf8" }); }
  catch (e) { out = (e.stdout || "") + (e.stderr || ""); code = e.status; }
  fs.writeFileSync(T, orig, "utf8");
  const restored = sum(T) === beforeOf[T];

  let verdict;
  if (c.dead) verdict = (code === 2 && /BROKEN/.test(out)) ? "FAILED CLOSED (correct)" : "did NOT fail closed";
  else if (c.silent) verdict = (code === 0) ? "SILENT (correct)" : "FIRED — false positive";
  else verdict = (code === 1 && c.expect.test(out)) ? "CAUGHT" : "MISSED";

  if (/MISSED|false positive|did NOT/.test(verdict)) bad++;
  console.log(`${c.name}: ${verdict}   (edit landed: ${landed}, restored byte-identical: ${restored}, exit ${code})`);
  console.log(`   ${c.why}\n`);
}

if (sum() !== before || sum(FRIENDS) !== beforeOf[FRIENDS] || sum(REQUESTS) !== beforeOf[REQUESTS] || sum(CHAT) !== beforeOf[CHAT]) { console.error("ClimbMatch.jsx or a Crew view was NOT restored"); process.exit(2); }
console.log(bad ? `FAILED — ${bad} case(s) wrong` : `ok — ${CASES.length}/${CASES.length}`);
process.exit(bad ? 1 : 0);
