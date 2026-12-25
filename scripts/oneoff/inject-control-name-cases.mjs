import "../lib/planted-bugs.mjs"; // puts the source back however this ends
import { fileURLToPath } from "node:url";
// inject-control-name-cases — prove check:control-names FAILS on the defects it claims to catch.
//
// The healthy output of that guard is "no findings", which is exactly what a broken scan prints,
// so a green run is evidence of nothing until these cases have been seen to fire. Every case
// proves its edit LANDED BY CHECKSUM before the guard is believed — CLAUDE.md records more than
// one case in this repo that reported "guard missed" when the edit had never been applied.
//
// Cases 4 and 5 must PASS. They pin the two rules that stop this guard reporting correct work:
// a button named only by <Lbl>, and aria-pressed accepted as a state announcement alongside
// aria-checked.
//
//   node scripts/oneoff/inject-control-name-cases.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const sum = (s) => createHash("sha1").update(s).digest("hex").slice(0, 12);

const SWITCH_FILES = ["src/components/SettingsPrivacySheet.tsx", "src/components/SettingsNotifsSheet.tsx", "lib/EditProfileScreen.jsx", "lib/Leaderboards.jsx", "lib/PartnerSearch.jsx", "lib/Onboarding.jsx"];
const CASES = [
  {
    name: "1 unnamed switch",
    file: "src/components/SettingsPrivacySheet.tsx",
    find: 'role="switch" aria-checked={showOnRanks} aria-label="Show me on leaderboards" ',
    repl: 'role="switch" aria-checked={showOnRanks} ',
    expect: "fail",
    why: "the real historical defect: the leaderboards switch with no name",
  },
  {
    name: "2 switch loses aria-checked",
    file: "src/components/SettingsPrivacySheet.tsx",
    find: 'role="switch" aria-checked={locPrecise} ',
    repl: 'role="switch" ',
    expect: "fail",
    why: "a switch that says what it is but not what it is set to",
  },
  {
    name: "3 switch loses role",
    file: "src/components/SettingsPrivacySheet.tsx",
    find: '<button onClick={()=>setShowOnline(v=>!v)} aria-label="Toggle online status" role="switch" ',
    repl: '<button onClick={()=>setShowOnline(v=>!v)} aria-label="Toggle online status" ',
    expect: "fail",
    why: "announced as a plain button, so aria-checked has no role to attach to",
  },
  {
    // Two claims in one edit: that this button is SCANNED at all, and that its name is what passes it.
    // A no-op attribute edit proved neither -- it would have passed against a guard that never
    // looked at the button. Since 2026-12-16 every back button is the arrow alone, named by its
    // aria-label (check:popup-chrome rule 7 requires that label); this guard counts the bare "←" as
    // text, so the case takes BOTH away -- the aria-label and title, and the arrow for a text-less
    // icon -- and must therefore FAIL. (Was: <Lbl s={"← Back"}/> swapped for the icon.)
    name: "4 a back button's name is what passes it",
    file: "src/components/RoutesTab.tsx",
    find: '<button title="Back" aria-label="Back" onClick={()=>setRouteView("areas")} style={POP_BACK}>{"\u2190"}</button>',
    repl: '<button onClick={()=>setRouteView("areas")} data-inj="1" style={POP_BACK}>{<ActionIcon name="back" size={14}/>}</button>',
    expect: "fail",
    why: "with no aria-label and a text-less icon for the arrow the button is genuinely unnamed, so this MUST fail",
  },
  {
    name: "5 aria-pressed accepted as state",
    file: "src/components/SettingsPrivacySheet.tsx",
    find: 'role="switch" aria-checked={resumePublic} ',
    repl: 'role="switch" aria-pressed={resumePublic} ',
    expect: "pass",
    why: "MUST PASS: demanding one spelling tells the author to swap working markup for working markup",
  },
  {
    name: "6 shape test matches nothing",
    // since PR63 App draws no switch of its own: the edit lands in the first switch file, and
    // `moreFiles` lists the others the same all-edit is applied to
    file: SWITCH_FILES[0],
    moreFiles: SWITCH_FILES.slice(1),
    find: "width:46,height:26,borderRadius:13",
    repl: "width:47,height:26,borderRadius:13",
    all: true,
    expect: "fail",
    why: "fail-closed: a restyle must be reported as 'section 2 checked nothing', never as ok",
  },
];

let pass = 0;
for (const c of CASES) {
  const path = ROOT + c.file;
  const original = readFileSync(path, "utf8");
  const before = sum(original);
  const n = original.split(c.find).length - 1;
  if (n === 0 || (!c.all && n !== 1)) {
    console.log(`${c.name}: ANCHOR NOT USABLE (${n} match(es)) — case not run`);
    continue;
  }
  let edited = c.all ? original.split(c.find).join(c.repl) : original.replace(c.find, c.repl);
  if (c.then) {
    const m = edited.split(c.then.find).length - 1;
    if (m !== 1) { console.log(`${c.name}: SECOND ANCHOR NOT UNIQUE (${m}) — case not run`); continue; }
    edited = edited.replace(c.then.find, c.then.repl);
  }
  writeFileSync(path, edited);
  const extra = (c.moreFiles || []).map((f) => ({ p: ROOT + f, o: readFileSync(ROOT + f, "utf8") }));
  for (const x of extra) writeFileSync(x.p, x.o.split(c.find).join(c.repl));
  const landed = sum(readFileSync(path, "utf8")) !== before;

  let exit = 0;
  try {
    execSync("node " + ROOT + "scripts/check-control-names.mjs", { stdio: "pipe" });
  } catch (e) { exit = e.status || 1; }

  writeFileSync(path, original);
  for (const x of extra) writeFileSync(x.p, x.o);
  const restored = sum(readFileSync(path, "utf8")) === before && extra.every((x) => sum(readFileSync(x.p, "utf8")) === sum(x.o));

  const got = exit === 0 ? "pass" : "fail";
  const ok = landed && restored && got === c.expect;
  if (ok) pass++;
  console.log(`${c.name}: edit landed=${landed} restored=${restored} guard=${got} `
    + `expected=${c.expect} -> ${ok ? "OK" : "PROBLEM"}`);
  console.log(`    ${c.why}`);
}
console.log(`\n${pass}/${CASES.length} cases behaved as specified.`);
process.exit(pass === CASES.length ? 0 : 1);
