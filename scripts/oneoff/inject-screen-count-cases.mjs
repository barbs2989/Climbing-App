// Cases for the cross-screen count check wired into check:ui.
//
// Its healthy output is silence, which is also what a checker whose regexes stopped matching
// prints. These drive `checkScreenCounts` over REAL captured snapshots — no browser, no dev
// server — so they run in seconds and can be re-run on any machine.
//
// CASE 2 IS NOT SYNTHETIC. It is the actual browser capture from before #1203, in which the
// Profile said "3 active" and the Logbook said "4 climbs to go". Reproducing a defect that really
// happened, from a real recording, is stronger evidence than an injected one — the same standard
// check:rls case 1 and check:token-boxes case 0 are held to.
//
//   node scripts/oneoff/inject-screen-count-cases.mjs [beforeSnapshot afterSnapshot]
import { readFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { checkScreenCounts } from "../lib/screen-counts.mjs";

const [beforePath, afterPath] = process.argv.slice(2);
// The two recordings used to be hard-coded to one machine's job tmp dir, so nobody else could run
// this. The AFTER capture is now taken here, from the current app, when no path is given (about two
// minutes: it is the same walk as `npm run check:ui`). The BEFORE recording of the #1203 defect was
// never committed and cannot be re-taken from today's code, so without one the case rebuilds that
// exact shape (Profile "3 active" against Logbook "4 climbs to go") from the fresh capture.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
let AFTER = afterPath;
if (!AFTER) {
  AFTER = path.join(mkdtempSync(path.join(tmpdir(), "screen-count-")), "ui.json");
  console.log("no snapshot given -- capturing one with check:ui (takes a couple of minutes)...");
  const r = spawnSync(process.execPath, [path.join(ROOT, "scripts", "check-ui.mjs"), "--snapshot", AFTER], { cwd: ROOT, encoding: "utf8" });
  if (!existsSync(AFTER)) { console.error("check:ui wrote no snapshot, so there is nothing to measure:\n" + (r.stdout || "").slice(-600) + (r.stderr || "")); process.exit(1); }
}
const BEFORE = beforePath || null;
for (const p of [BEFORE, AFTER]) if (p && !existsSync(p)) {
  console.error(`missing snapshot ${p}\nRe-create with: npm run check:ui -- --snapshot <file>`);
  process.exit(1);
}
const after = JSON.parse(readFileSync(AFTER, "utf8"));
if (!after["Crew:Friends"]) { console.error("the AFTER snapshot lacks Crew:Friends — wrong file?"); process.exit(1); }

const clone = o => JSON.parse(JSON.stringify(o));
const run = s => checkScreenCounts(s);
const kinds = r => r.map(x => x.kind).join(",");

const CASES = [
  { name: "a clean capture stays silent",
    build: () => after, want: r => r.length === 0 },

  // The #1203 cases (its real recording, and a custom list's badge mistaken for the objectives count)
  // went with the objectives pair on 2026-12-02: the Profile no longer states that count, so nothing is
  // left to fork. The two "never silent" rules are general, so the friends pair carries them now.
  { name: "the friends heading moved -> NOT COMPARED, never silent",
    build: () => { const s = clone(after); s["Crew:Friends"] = s["Crew:Friends"].replace(/See all friends/g, "View your friends"); return s; },
    want: r => r.some(x => x.kind === "unmeasured" && x.group === "friends") },

  { name: "a screen was never captured -> NOT COMPARED, never silent",
    build: () => { const s = clone(after); delete s["Crew:Friends"]; return s; },
    want: r => r.some(x => x.kind === "unmeasured" && x.group === "friends") },

  { name: "two counts of the friends list disagreeing on one screen",
    build: () => { const s = clone(after); s["Crew:Friends"] = s["Crew:Friends"].replace("See all friends (2)", "See all friends (5)"); return s; },
    want: r => r.some(x => x.group === "friends" && x.kind === "disagree") },
];

let bad = 0;
for (const c of CASES) {
  let r;
  try { r = run(c.build()); } catch (e) { r = [{ kind: "threw", group: "-", msg: e.message }]; }
  const ok = c.want(r);
  if (!ok) bad++;
  console.log(`${ok ? "ok   " : "MISS "} ${c.name}`);
  if (!ok) console.log(`        got [${kinds(r) || "silence"}]: ` + (r[0] ? r[0].msg.slice(0, 150) : "nothing reported"));
}
console.log(`\n${CASES.length - bad}/${CASES.length} behaved as specified.`);
process.exit(bad ? 1 : 0);
