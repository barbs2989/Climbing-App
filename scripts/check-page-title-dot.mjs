#!/usr/bin/env node
import { fileURLToPath } from "node:url";
// check:page-title-dot — every page and popup names itself at its top left with the orange knot.
// Owner, 2026-12-25: "Notice how settings page has the text on the top left with the orange dot. Can we add
// that to every page possible? Put it right of the back button if there is a back button. Don't have it on
// route pages or area pages though since there is already text there."
//
// The dot is knotHead / knotMark (lib/accents.js). Three places draw it for a screen:
//   A. the phone's top bar prints the open screen's name beside Back (`data-cm-page-head` in ClimbMatch.jsx,
//      from lib/pageBack.js's findPageTitle, which reads a quiet ScreenHero's <h1> or `data-cm-bar-title`);
//   B. the website draws that same <h1> as a heading with the knot (wideCss in lib/wideLayout.js);
//   C. a popup or full-screen page (PopupFrame) puts the knot on its own title.
//
// What fails:
//   1. The bar's name, the hook, ScreenHero's attribute or the website heading's knot is gone (A, B).
//   2. A file that draws a <PopupFrame> uses neither knotHead( nor knotMark(, unless it is listed in NO_TITLE
//      with the reason its popup has no title to mark (C).
//   3. A NO_TITLE entry that is stale: the file is gone, draws no PopupFrame, or has the knot now.
// Cannot see: WHICH element in a file wears the knot (a file with two popups passes on one), a popup drawn
// without PopupFrame (a bare role="dialog"), or how the title looks. Static, so it sits in `npm run build`.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const NAME = "check:page-title-dot";
const APP = /^(ClimbMatch\.jsx|ClimbMatchCore\.jsx|RouteDetail\.jsx|lib\/[^/]*\.(jsx?|tsx?)|src\/components\/[^/]*\.(jsx?|tsx?))$/;
const NO_TITLE = {
  "src/components/CommentMenu.tsx": "a menu of actions on one comment; it has no title",
  "src/components/GroupPostMenu.tsx": "a menu of actions on one group post; it has no title",
};
const read = (f) => { try { return readFileSync(ROOT + f, "utf8"); } catch { return null; } };
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  .split("\n").filter((f) => APP.test(f));
const fails = [];

const need = [
  ["ClimbMatch.jsx", /data-cm-page-head=""[^>]*knotHead\(C\.brand(, ?\d+)?\)/, "the phone top bar's page name with knotHead(C.brand)"],
  ["ClimbMatch.jsx", /pageBack\.title/, "the top bar reading pageBack.title"],
  ["lib/pageBack.js", /export function findPageTitle\(/, "findPageTitle"],
  ["lib/ScreenHero.jsx", /<h1 data-cm-quiet-title="" data-cm-bar-title=/, "the quiet title's data-cm-bar-title"],
  ["lib/wideLayout.js", /h1\[data-cm-quiet-title\]\{[^}]*radial-gradient\([^}]*BRAND/, "the website heading's knot"],
];
for (const [f, re, what] of need) {
  const s = read(f);
  if (s == null || !re.test(s)) fails.push(`${f}: missing ${what}`);
}

const popups = files.filter((f) => /<PopupFrame[\s>]/.test(read(f) || ""));
if (popups.length < 30) fails.push(`only ${popups.length} file(s) draw a PopupFrame; a broken walk, not a small app`);
let marked = 0;
for (const f of popups) {
  const s = read(f) || "";
  const has = /\bknot(Head|Mark)\(/.test(s);
  if (has) marked++;
  if (!has && !NO_TITLE[f]) fails.push(`${f}: draws a popup but no title wears the knot — spread ...knotHead(C.brand) into its title's style (lib/accents.js), or list it in NO_TITLE with the reason`);
}
for (const f of Object.keys(NO_TITLE)) {
  const s = read(f);
  if (s == null) fails.push(`NO_TITLE lists ${f}, which does not exist`);
  else if (!/<PopupFrame[\s>]/.test(s)) fails.push(`NO_TITLE lists ${f}, which draws no PopupFrame`);
  else if (/\bknot(Head|Mark)\(/.test(s)) fails.push(`NO_TITLE lists ${f}, which wears the knot now — remove the entry`);
}

if (fails.length) {
  console.error(`${NAME} FAILED — ${fails.length} problem(s). Every page and popup names itself with the orange knot (owner, 2026-12-25).`);
  for (const x of fails) console.error("  " + x);
  process.exit(1);
}
console.log(`${NAME} OK — the top bar, the website heading and ${marked} popup file(s) wear the knot (${Object.keys(NO_TITLE).length} listed with no title).`);
