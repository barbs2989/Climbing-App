// Injection tests for check:token-boxes.
//
// This guard reports "ok" on a healthy tree, which is what a broken one prints — and TWO earlier
// designs of it were provably vacuous, so it does not get believed without this:
//   - a property-NAME join scored 0 of 7 real candidates (`q.status` is a guide inquiry's, not
//     `road.status`)
//   - restricting to `route.<col>`-rooted expressions reported "ok" against the very commit
//     containing the camping defect, because the panel maps over `campSites(route)`
// The current design renders real rows and asks the MARKUP, which is why it found the approach
// season pill on its first run. Each case proves its edit landed by checksum before judging.
import "../lib/planted-bugs.mjs"; // puts the source back however this ends
import { execSync } from "child_process";
import crypto from "crypto";
import fs from "fs";

// PR57 moved ApproachVariants and CampSite out of RouteDetail.jsx; their cases aim at the new files.
const FILES = ["RouteDetail.jsx", "ClimbMatchCore.jsx", "lib/ListsManager.jsx", "src/components/ApproachVariants.tsx", "src/components/CampSite.tsx"];
const ORIGINAL = Object.fromEntries(FILES.map((f) => [f, fs.readFileSync(f, "utf8")]));
const sum = (s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 8);

const CASES = [
  {
    file: "src/components/ApproachVariants.tsx",
    // The REAL defect, reproduced: put the raw season back in the pill.
    name: "1. approach variant season goes back into the nowrap pill (the real #4)",
    edit: (s) => s.replace('overflowWrap:"anywhere"}}>{seasonFull}</div>', 'whiteSpace:"nowrap"}}>{seasonFull}</div>'),
    want: /box\(es\) hold text too long for their shape/,
  },
  {
    file: "src/components/CampSite.tsx",
    // The camping defect's shape, reproduced on a live panel: render prose in a chip.
    name: "2. a camping site's water prose rendered as a chip again",
    edit: (s) => s.replace(
      '{b.onTrack?<span style={chip(C.textMuted,C.border)}>{"Marked on the track"}</span>:null}',
      '{b.water?<span style={chip(C.textMuted,C.border)}>{b.water}</span>:null}'),
    want: /box\(es\) hold text too long for their shape/,
  },
  // CASE 0 WAS REMOVED (it replayed `git show 6f82fc0:RouteDetail.jsx`, the file verbatim before the
  // camping collapse, where capacity/water/permit rendered as chips of up to 1,386 characters, and
  // it was the case both earlier designs of this guard failed). It cannot be replayed any more:
  // that file imports modules the app has since deleted (lib/feedbackLoop, lib/provenance, #2546 and
  // #2207) and db/auth exports that no longer exist, so the bundle does not build and the guard
  // crashes rather than judging it -- a crash read as a MISS. The same shape, prose rendered as a
  // chip in the camping panel, is injected into the CURRENT CampSite.tsx by case 2 above, which is
  // what remains provable.
  {
    file: "src/components/ApproachVariants.tsx",
    // MUST PASS. A box that explicitly accommodates long text has been thought about. The STAGES
    // table is the measured case — a stage's `grade` really is terrain prose, and its JSX already
    // carries word-break plus a wrapping parent, put there by someone who found this exact
    // problem. Reporting it would be telling an author to undo a correct fix.
    name: "4. long text in a box that explicitly wraps (must PASS)",
    // The approach window box wraps by construction (overflowWrap + word-break), so adding the
    // explicit word-break is still a box that has been thought about.
    edit: (s) => s.replace('overflowWrap:"anywhere"}}>{seasonFull}</div>', 'wordBreak:"break-word",overflowWrap:"anywhere"}}>{seasonFull}</div>'),
    want: null,
  },
  {
    file: "src/components/ApproachVariants.tsx",
    // MUST PASS. A long line in a box that clips with an ellipsis is correct handling, not a
    // defect — excluding these is what took an earlier scan from 104 candidates to 54.
    name: "3. long text in an ellipsis-clipping nowrap box (must PASS)",
    edit: (s) => s.replace('overflowWrap:"anywhere"}}>{seasonFull}</div>', 'whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{seasonFull}</div>'),
    want: null, // expect a clean run
  },
  {
    file: "lib/ListsManager.jsx",
    // Proves the SEVENTH screen is really inspected. ListsManager renders route columns into
    // pills and lives in core, so mounting RouteDetail cannot reach it — which is how the last
    // raw `r.grade` in the app survived every other guard. Grades run to 77 characters in the
    // live catalog ("Grade III, 5.10a (5 pitches, 900 ft: P1 5.9+, ...)"). Without this case the
    // extra screen could render nothing and the guard would still print ok.
    name: "5. tick-list row goes back to raw r.grade (the seventh screen)",
    // The row's grade is plain inline text now (#2082), not a chip. The chip the case used to fill was the
    // Logged/To do status pill; since 2026-11-19 there is no To do pill (only a logged climb is marked), so a
    // row that is still to do draws no pill at all. The chip every row always draws is its NUMBER BADGE, so
    // the case puts the raw grade there to prove the screen is inspected.
    // 2026-12-25: the list became a table (ClimbTableRow) and the number badge went with it. The chip a
    // to-do row always draws now is its LOG pill, beside the drop-down, so the raw grade goes there.
    edit: (s) => s.replace('actionLabel="Log"', 'actionLabel={r.grade}'),
    want: /box\(es\) hold text too long for their shape/,
  },
];

let pass = 0;
for (const c of CASES) {
  const FILE = c.file;
  const original = ORIGINAL[FILE];
  const edited = c.edit(original);
  if (sum(edited) === sum(original)) {
    console.log(`MISS  ${c.name}\n      edit never landed (file unchanged) — fix the CASE, not the guard`);
    continue;
  }
  fs.writeFileSync(FILE, edited);
  let out = "";
  // maxBuffer: the guard prints a React server-render warning with a stack for every render, well over
  // execSync's 1 MB default. Past the limit execSync throws with the output CUT SHORT, the verdict line is
  // not in it, and every real catch read as a MISS (cases 1, 2 and 5, found 2026-11-19).
  try { out = execSync("npm run check:token-boxes 2>&1", { encoding: "utf8", maxBuffer: 1 << 28 }); }
  catch (e) { out = (e.stdout || "") + (e.stderr || ""); }
  fs.writeFileSync(FILE, original);

  const fired = /box\(es\) hold text too long/.test(out);
  if (c.want === null) {
    if (!fired) { console.log(`CORRECTLY QUIET  ${c.name}`); pass++; }
    else { console.log(`FALSE POSITIVE   ${c.name}`); console.log("      " + (out.split("\n").find((l) => l.includes("[")) || "").trim()); }
  } else if (c.want.test(out)) { console.log(`CAUGHT ${c.name}`); pass++; }
  else { console.log(`MISS   ${c.name}`); console.log("      guard said: " + out.trim().split("\n").slice(-1)[0]); }
}

for (const f of FILES) fs.writeFileSync(f, ORIGINAL[f]);
for (const f of FILES) {
  if (sum(fs.readFileSync(f, "utf8")) !== sum(ORIGINAL[f])) { console.log(`\nFAIL: ${f} was NOT restored`); process.exit(1); }
}
console.log(`\n${pass}/${CASES.length} behaved correctly; ${FILES.join(" + ")} restored`);
process.exit(pass === CASES.length ? 0 : 1);
