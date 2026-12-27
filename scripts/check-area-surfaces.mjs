// check:area-surfaces — the two things a climber can do with an AREA must stay wired.
//
// WHY THIS EXISTS, and it is the same argument check:correction-readers records. Both surfaces
// shipped guarded only by a `scripts/oneoff/` probe, and NOTHING RUNS THOSE — that is precisely how
// `descentText` and `rack` each shipped a SECOND regression after the rule was written down. A
// comment cannot fail a build.
//
// Neither invariant is visible to any existing gate. `check:refs` sees bound identifiers and every
// identifier here is bound; `check:dead-props` sees props, and both are prop-less JSX; nothing else
// asks whether a value reaches a query or a gate reaches a render.
//
// Static — no browser, no DB — so it sits in `npm run build`.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { appSources, readAppFile } from "./lib/guard-sources.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GUARD = "check:area-surfaces";
appSources(ROOT, GUARD);

const app = readAppFile(path.join(ROOT, "ClimbMatch.jsx"));
const browser = readAppFile(path.join(ROOT, "lib/DbAreaBrowser.jsx"));
const problems = [];
const ok = (m) => console.log(`  ok    ${m}`);

// Fail closed before any rule: a file that stopped parsing to something recognisable would make
// every check below vacuous, and "no findings" is what this prints when it is working.
if (app.length < 200000 || browser.length < 20000) {
  console.error(`\n${GUARD} FAILED — sources look truncated (ClimbMatch ${app.length}, DbAreaBrowser ${browser.length}).`);
  console.error("Nothing below was actually checked.\n");
  process.exit(1);
}

// ---------------------------------------------------------------------------------------
// 1. AREA COMMENTS — the FETCH half, which is the half that hides.
//
// `commentTargets` returns [] when no route is selected, and browsing areas selects no route. So
// declaring `areaCommentTargets` is not enough: unless it is concatenated into the ids
// `useComments` actually fetches, the section renders an empty box for ever. With `comments` at 0
// rows that is indistinguishable from a feature nobody has used yet.
// ---------------------------------------------------------------------------------------
const DECL = /areaCommentTargets\s*=/;
if (!DECL.test(app)) {
  problems.push("`areaCommentTargets` is gone from ClimbMatch.jsx — area comments cannot be fetched, and the section below would render an empty box for ever.");
} else {
  ok("area comment targets are declared");
  // BALANCE the parens; `[^)]*` stops at the first `)`, which here is inside
  // `.concat(gpCommentTargets)` — so the first version of this rule read a truncated argument list
  // and reported a working fetch as broken. A regex cannot read nested structure
  // ([[check-token-boxes]] records the same lesson for nested HTML).
  const at = app.indexOf("useComments(");
  if (at < 0) {
    problems.push("no `useComments(` call found — ANCHOR LOST, so nothing here was verified.");
  } else {
    let d = 0, end = -1;
    for (let i = at + "useComments".length; i < app.length; i++) {
      if (app[i] === "(") d++;
      else if (app[i] === ")") { d--; if (d === 0) { end = i; break; } }
    }
    // on one line: the call is written over several in lib/useCommentThreads.js, and the message below is one sentence
    const args = (end > 0 ? app.slice(at + "useComments(".length, end) : "").replace(/\s+/g, " ").trim();
    if (end < 0) {
      problems.push("could not balance the `useComments(...)` argument list — refusing to judge it.");
    } else if (!/areaCommentTargets/.test(args)) {
      problems.push(`useComments(${args.slice(0, 80)}) no longer includes areaCommentTargets — the area id is never requested, so the comments section can only ever be empty.`);
    } else {
      ok(`the area id reaches the useComments fetch (${args.slice(0, 60)}…)`);
    }
  }
}

// The RENDER half, gated on the same value so the two cannot disagree about when it applies.
if (!/areaCommentTargets\.length\s*\?/.test(app)) {
  problems.push("the area comments section is no longer gated on `areaCommentTargets.length` — it would render for areas whose id was never fetched, or not at all.");
} else {
  ok("the comments section is gated on the same value that is fetched");
}

// The exclusion, copied from the seed instance rather than invented: a country or a state is too
// broad to discuss. Asserted so a later edit cannot quietly widen it to the whole world.
if (!/areaCommentTargets[\s\S]{0,200}\["world",\s*"country",\s*"state"\]/.test(app)) {
  problems.push("area comments no longer exclude world/country/state — a continent is not a conversation.");
} else {
  ok("world/country/state are excluded from area comments");
}

// Area PAGE only (owner 2026-11-11, "Remove discussion from area maps"). RoutesTab hands the thread to
// DbAreaBrowser as `areaDiscussion`, and the browser draws it in exactly one place: right after
// <AreaPage …/>, in the branch that renders when no other screen (finder / objectives / Map) is up.
// Placed by the browser itself, so it switches in the same render as the screen (no frame under the Map).
const slots = browser.split("{areaDiscussion}").length - 1;
if (!/<DbAreaBrowser\s+areaDiscussion=\{/.test(app)) {
  problems.push("RoutesTab no longer hands the area thread to DbAreaBrowser as `areaDiscussion` — the browser cannot place it on the area page.");
} else if (slots !== 1 || !/<AreaPage key=\{current\.id\}[^\n]*\/>\{areaDiscussion\}<\/>\s*\)\}/.test(browser)) {
  problems.push(`area comments are no longer limited to the area page — DbAreaBrowser must draw {areaDiscussion} once, right after <AreaPage …/> (found ${slots}); the Discussion would show under the area Map again.`);
} else {
  ok("area comments render on the area page only, not under the Map");
}

// ---------------------------------------------------------------------------------------
// 2. DIRECTIONS TO AN AREA — present, and gated to somewhere you can actually park.
//
// Every area carries a coordinate, so an ungated link offers directions to a STATE CENTROID. That
// is not hypothetical: the first passing run of the probe printed "Directions to Colorado".
// ---------------------------------------------------------------------------------------
if (!/maps\/dir/.test(browser)) {
  problems.push("the area Directions link is gone from lib/DbAreaBrowser.jsx — a climber cannot navigate to a crag again (RouteDetail's links are trailhead-level, a different question).");
} else {
  ok("the area page offers directions");
  // Since 2026-10-15 the drive links live in AreaGettingThere (the GETTING THERE card), and the
  // gate is on its MOUNT — so the test is that the mount is written `["crag","peak","wall"].includes(area.area_type) ? <AreaGettingThere`, or wrapped in AreaPage's section() card (2026-11-18).
  // The older shape (gate within 120 chars of the href) is accepted too, so the card can move.
  const gated = /\[\s*"crag",\s*"peak",\s*"wall"\s*\]\.includes\(area\.area_type\)\s*\?\s*(?:section\(\s*)?<AreaGettingThere/.test(browser)
    || /\[\s*"crag",\s*"peak",\s*"wall"\s*\]\.includes\(area\.area_type\)[\s\S]{0,120}maps\/dir/.test(browser);
  if (!gated) {
    problems.push('the Directions link is no longer gated on area_type in ["crag","peak","wall"] — every area has a coordinate, so this offers to route a climber to a state or country centroid.');
  } else {
    ok("directions are limited to crag/peak/wall");
  }
  if (!/coords_approx[\s\S]{0,200}Directions link are rough/.test(browser)) {
    problems.push("the coords_approx caveat no longer mentions the Directions link — an approximate coordinate would be offered as a navigable destination with no warning.");
  } else {
    ok("the approximate-coordinate caveat covers the directions link");
  }
}

// ---------------------------------------------------------------------------------------
// 3. PARTNERS HERE (0300) — the card that lets a climber LIST THEMSELVES at an area and see who is
// listed there, rendered from AreaPage, fed by the signed-in count read, and gated to the crag family's
// areas and their ancestors below the state: never a peak (matched by route), never a state.
// ---------------------------------------------------------------------------------------
if (!/function PartnersHereCard\(/.test(browser)) {
  problems.push("PartnersHereCard is gone from lib/DbAreaBrowser.jsx — a climber cannot list themselves at an area from the Climbs tab, which is the surface the 0300 decision named first.");
} else {
  ok("the area page defines PartnersHereCard");
  if (!/<PartnersHereCard\s/.test(browser)) problems.push("PartnersHereCard is defined but never rendered — AreaPage must draw it.");
  else ok("AreaPage renders PartnersHereCard");
  const gate = browser.match(/const PARTNER_CARD_TYPES\s*=\s*\[([^\]]+)\]/);
  const types = gate ? gate[1].split(",").map((s) => s.trim().replace(/^"|"$/g, "")) : null;
  if (!types) problems.push("PARTNER_CARD_TYPES is gone — the card would render on every area type, peaks and states included.");
  else if (types.includes("peak") || types.includes("state") || types.includes("country") || types.includes("world")) problems.push(`PARTNER_CARD_TYPES includes ${types.filter((t) => ["peak", "state", "country", "world"].includes(t)).join("/")} — a peak's climbing is matched by route and a state is too broad to list from its page.`);
  else if (!types.includes("crag")) problems.push("PARTNER_CARD_TYPES no longer includes crag — the one area type a crag climber actually stands at.");
  else ok(`the card is gated to [${types.join(", ")}]`);
  if (!/PARTNER_CARD_TYPES\.includes\(area\.area_type\)\s*\?\s*<PartnersHereCard/.test(browser)) problems.push("the PartnersHereCard render is not gated on PARTNER_CARD_TYPES.includes(area.area_type).");
  else ok("the render is gated on that list");
  if (!/usePartnerAreaCount\(area\.id/.test(browser)) problems.push("PartnersHereCard no longer reads the count for THIS area (usePartnerAreaCount on area.id).");
  else ok("the card reads the count for the area on screen");
  // Owner 2026-12-17: the page lists nobody. Two buttons hand the area to Crews > Find, which does the searching.
  if (!/Find crews here/.test(browser) || !/Find partners here/.test(browser) || !/onFindPartnersInArea\(\{\s*id:\s*area\.id/.test(browser)) problems.push("PartnersHereCard no longer has its Find crews here / Find partners here buttons, or they no longer hand THIS area to onFindPartnersInArea.");
  else ok("two buttons open Crews > Find set to this area");
  if (/usePartnersInArea|PlaceFind/.test(browser.slice(browser.indexOf("function PartnersHereCard(")))) problems.push("PartnersHereCard lists climbers or embeds the search again — the area page draws no crew, climber or filter (owner 2026-12-17).");
  else ok("the card draws no crew or climber list");
  // addPartnerArea since 2026-11-23: an insert that leaves an existing listing alone. savePartnerArea, an upsert of a
  // whole row, blanked a stored note and dates when the tap came before the climber's own listings had loaded.
  if (!/addPartnerArea\(uid,\s*area\.id\b/.test(browser) || !/removePartnerArea\(uid,\s*area\.id\)/.test(browser)) problems.push("the one-tap List me here / Listed ✓ toggle no longer writes THIS area's listing (addPartnerArea / removePartnerArea on area.id).");
  else ok("List me here writes and removes this area's listing");
  if (!/Sign in to find crews and partners here/.test(browser)) problems.push("the signed-out card no longer says to sign in — the count RPC refuses a signed-out caller, so the card would read as nobody listed.");
  else ok("signed out, the card asks for sign-in rather than claiming nobody is listed");
}

if (problems.length) {
  console.error(`\n${GUARD} FAILED — ${problems.length} problem(s):\n`);
  for (const p of problems) console.error("  - " + p);
  console.error("\nBoth surfaces were dead in production until 2026-08-27 — gated on the seed-only");
  console.error("`selArea`, which deploy.yml's VITE_USE_DB=true never sets. They are easy to lose");
  console.error("again precisely because losing them breaks nothing that any other guard can see.\n");
  process.exit(1);
}
console.log(`\n${GUARD}: ok — a climber can discuss an area, navigate to a crag, and list themselves there.`);
