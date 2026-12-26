#!/usr/bin/env node
import { fileHref } from "./lib/file-href.mjs";
import { NPX, NPX_PRE } from "./lib/npx.mjs";
// check:approach-section — the Plan tab has ONE approach section, and it says which way in is
// the one most parties take.
//
// It used to have two: "APPROACHES · N ways in" (the `approach_variants` cards) and, directly
// under it, a separate APPROACH box holding the `approach` paragraph. Read top to bottom the
// paragraph looked like a third way in, and nothing said which way people actually go. Measured
// 2026-09-24: 796 routes carry both columns, and on 771 the paragraph is the long-form account
// of the FIRST variant. So it now renders inside the main way in's card, and the main way in is
// the variant marked `primary:true`, else index 0.
//
// What this pins, rendering the real RouteDetail with react-dom/server:
//   0. ONE WAY IN AT A TIME (owner, 2026-12-25): with two or more ways in the section draws ONLY the one
//      picked under HOW YOU GET THERE, the picker offers every one of them, and picking another swaps the
//      card. Sections 2-4 below therefore pick a way in (`_linkApproach`) to read its card.
//   1. Exactly ONE APPROACH heading on the Plan tab, and no "APPROACHES ·" heading beside it.
//   2. On a route with both columns, the paragraph renders INSIDE the main card — not after the
//      last card, which is where a sibling section would put it.
//   3. MOST USED lands on the `primary:true` entry when that entry is not index 0, and that card
//      is drawn first. It needs a RECORDED mark: unmarked ways in keep their order but no badge, and
//      a single way in carries none — there is no choice to rank.
//   3c. WHY GO THIS WAY (`whyThisWay`) renders on a way in that is NOT the most used one, and only
//      when a most used one is recorded: on the primary, or with no mark, there is no "instead of".
//   3b. The paragraph, and the route-level numbers, follow `longForm:true` when the paragraph
//      describes a way in that is NOT the most used one.
//   4. The stream-crossing chip reads HAZARDS only. A crossing in the hazards trips it; "Icicle
//      Creek Road" in the notes or name does not.
//   5. Each shape reaches a screen: paragraph only, ways in only, and neither (the GapNote).
//   6. A crag with ways in and nothing else gets a Plan tab to show them on.
//   7. The main card borrows a route-level number under the SAME label Overview gives it: on a
//      summit route gain_ft is the whole ascent, never "approach gain".
//
// Structurally blind to: whether the `primary` mark is TRUE on the ground. That is data, set by
// research; this only proves the screen honours whatever the column says.
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
const ok = (m) => console.log("  ok    " + m);
const fail = (m) => { console.log("  FAIL  " + m); failures++; };
const check = (cond, m) => (cond ? ok(m) : fail(m));
const dead = (m) => { console.log("  BROKEN GUARD  " + m); process.exit(1); };

const dir = fs.mkdtempSync(path.join(ROOT, ".cm-apsec-"));
const clean = () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } };
process.on("exit", clean);
const entry = path.join(dir, "entry.js");
const out = path.join(dir, "bundle.mjs");
try {
  fs.writeFileSync(entry, `export { default as RouteDetail, approachHasCrossing } from ${JSON.stringify(path.join(ROOT, "RouteDetail.jsx"))};\n`);
  execFileSync(NPX, [...NPX_PRE, "esbuild", entry,
    "--bundle", "--format=esm", "--platform=node", "--jsx=automatic",
    "--define:import.meta.env={}",
    "--external:react", "--external:react-dom", "--external:@tanstack/react-query",
    "--log-level=error", "--outfile=" + out], { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] });
} catch {
  dead("esbuild could not bundle RouteDetail.jsx");
}
if (typeof globalThis.WebSocket === "undefined") {
  globalThis.WebSocket = class { constructor() { throw new Error("probe: no realtime"); } };
}
const { RouteDetail, approachHasCrossing } = await import(fileHref(out + "?t=" + Date.now()));
if (typeof RouteDetail !== "function") dead("RouteDetail.jsx has no default export — ANCHOR LOST");
if (typeof approachHasCrossing !== "function") dead("RouteDetail.jsx no longer exports approachHasCrossing — ANCHOR LOST");

const qc = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false } } });
const noop = () => {};
const PROSE = "Probe paragraph: follow the old grade two miles to the lake outlet.";
const V0 = { name: "Probe north trail", season: "Jul-Sep", notes: "Probe summary of the north trail.", hazards: ["Loose talus below the col."] };
const V1 = { name: "Probe south gully", season: "May-Jun, while the gully holds snow", notes: "Probe summary of the south gully.", hazards: ["Ford the Probe River at the old bridge site; high in June."] };
const ROUTE = (extra) => Object.assign({
  id: "probe_route", name: "Probe Route", grade: "5.8", discipline: "alpine", pitches: 4,
  mountainId: "probe_area", areaType: "peak",
  approach: PROSE, approachVariants: [V0, V1],
}, extra || {});
const render = (route, tab) => renderToStaticMarkup(
  React.createElement(QueryClientProvider, { client: qc },
    React.createElement(RouteDetail, {
      route, initialSubTab: tab, onBack: noop, onSubTab: noop,
      contribs: [], myReports: [], connections: [], comments: {},
      hzVotes: {}, sunReports: {}, gearEdits: {}, diffRatings: {},
      crewsForRoute: [], myStars: {}, presence: null,
    })));
const text = (html) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
const cards = (html) => html.split(/data-approach-card="/).slice(1).map((c) => ({ kind: c.slice(0, c.indexOf('"')), text: text(c.split(/data-approach-card="/)[0]) }));
const count = (s, needle) => s.split(needle).length - 1;

let both, prim1, single, proseOnly, varsOnly, none, cragVars, cragNone, summit;
try {
  both = render(ROUTE({ approachVariants: [Object.assign({}, V0, { primary: true }), V1] }), "planner");
  prim1 = render(ROUTE({ approachVariants: [V0, Object.assign({}, V1, { primary: true })] }), "planner");
  single = render(ROUTE({ approachVariants: [Object.assign({}, V0, { primary: true })] }), "planner");
  proseOnly = render(ROUTE({ approachVariants: [] }), "planner");
  varsOnly = render(ROUTE({ approach: undefined }), "planner");
  none = render(ROUTE({ approach: undefined, approachVariants: [] }), "planner");
  cragVars = render(ROUTE({ discipline: "sport", areaType: "crag", pitches: 1, approach: undefined, approachVariants: [V0] }), "planner");
  cragNone = render(ROUTE({ discipline: "sport", areaType: "crag", pitches: 1, approach: undefined, approachVariants: [] }), "planner");
  summit = render(ROUTE({ approachVariants: [V0], gainFt: 5500, gainM: 1676 }), "planner");
} catch (e) {
  dead("RouteDetail threw while rendering: " + (e && e.message));
}
if (!text(both).includes("APPROACH")) dead("the Plan tab renders no APPROACH heading at all — ANCHOR LOST");

const K1 = "probe-south-gully"; // V1's key (lib/approaches.js approachKeyOf)
const picked = (extra) => render(ROUTE(Object.assign({ _linkApproach: K1 }, extra || {})), "planner");
console.log("0. one way in at a time, and every way in is offered");
{
  const d = cards(both), p = cards(picked({ approachVariants: [Object.assign({}, V0, { primary: true }), V1] }));
  check(d.length === 1 && d[0].text.includes(V0.name) && !d[0].text.includes(V1.notes), "two ways in: only the picked one's card is drawn (the most used, by default)");
  check(p.length === 1 && p[0].text.includes(V1.name) && !p[0].text.includes(V0.notes), "picking the other way in swaps the card");
  const radios = (both.match(/role="radio"/g) || []).length;
  check(/data-approach-picker/.test(both) && radios === 2, "HOW YOU GET THERE offers every way in, linked or not (got " + radios + " of 2)");
  check(/data-approach-one-of="2"/.test(both), "the section says it shows 1 of 2 and where to pick another");
  check(/data-approach-described="unplaced"/.test(picked()) && text(picked()).includes("no trailhead of its own on file"), "a way in with no trailhead on file says whose trailhead the page shows");
  const same = picked({ approachVariants: [V0, Object.assign({}, V1, { sameStart: true })] });
  check(/data-approach-described="same"/.test(same) && !text(same).includes("no trailhead of its own on file"), "a way in marked sameStart says it shares the main trailhead");
  check(!/data-approach-picker/.test(single) && cards(single).length === 1, "one way in: no picker, its card as before");
}

console.log("1. one section");
check(count(text(both), "APPROACH ") - count(text(both), "APPROACH ·") >= 1 && !text(both).includes("APPROACHES"), "no second \"APPROACHES\" heading beside APPROACH");
check((both.match(/>APPROACH</g) || []).length === 1, "exactly one APPROACH heading on the Plan tab");

console.log("2. the paragraph lives inside the main card");
const bc = cards(both);
const bcOther = cards(picked({ approachVariants: [Object.assign({}, V0, { primary: true }), V1] }));
check(bc[0] && bc[0].kind === "main" && bc[0].text.includes(PROSE), "the paragraph renders inside the MAIN card");
check(bcOther.length === 1 && !bcOther[0].text.includes(PROSE), "...and not in the other way in's card when that one is picked");
check(count(text(both), PROSE) === 1, "...exactly once on the tab");

console.log("3. most used");
check(bc[0] && bc[0].text.includes("Most used") && bc[0].text.includes(V0.name), "primary:true on the first way in: drawn first, badged Most used");
const unmarked = render(ROUTE(), "planner");
const uc = cards(unmarked);
check(uc[0] && uc[0].text.includes(V0.name) && !text(unmarked).includes("Most used"), "with NO recorded mark the first way in is drawn first but NOT badged — order is not a claim");
check(uc[0] && uc[0].text.includes(PROSE), "...and the paragraph still hangs under it");
const pc = cards(prim1);
check(pc[0] && pc[0].text.includes(V1.name) && pc[0].text.includes("Most used"), "primary:true on index 1 is the card the page opens on, badged Most used");
const pcOther = cards(render(ROUTE({ approachVariants: [V0, Object.assign({}, V1, { primary: true })], _linkApproach: "probe-north-trail" }), "planner"));
check(pcOther[0] && pcOther[0].text.includes(V0.name) && !pcOther[0].text.includes("Most used"), "...and the unmarked one, picked, carries no badge");
check(pc[0] && pc[0].text.includes(PROSE), "...and the paragraph follows the main way in");
check(!text(single).includes("Most used"), "a single way in carries no badge — there is no choice to rank");

console.log("3c. why go this way");
const WHY = "Probe reason: take the gully early season while it still holds snow.";
const W1 = Object.assign({}, V1, { whyThisWay: WHY });
const WV = [Object.assign({}, V0, { primary: true, whyThisWay: "Probe primary reason." }), W1];
const wc = cards(render(ROUTE({ approachVariants: WV }), "planner")), wcOther = cards(picked({ approachVariants: WV }));
check(wcOther[0] && wcOther[0].text.includes("Why go this way") && wcOther[0].text.includes(WHY), "an alternative's whyThisWay renders on ITS card, labelled Why go this way");
check(wc[0] && !wc[0].text.includes("Why go this way") && !wc[0].text.includes("Probe primary reason."), "...and never on the Most used card");
check(!text(picked({ approachVariants: [V0, W1] })).includes(WHY), "...nor with no recorded Most used way in to be an alternative TO");

console.log("3b. the paragraph follows longForm");
const LF0 = { gainFt: 1200, discipline: "trad", areaType: "peak", approachVariants: [Object.assign({}, V0, { primary: true }), Object.assign({}, V1, { longForm: true })] };
const lc = cards(render(ROUTE(LF0), "planner")), lcOther = cards(picked(LF0));
check(lc[0] && lc[0].text.includes(V0.name) && lc[0].text.includes("Most used") && !lc[0].text.includes(PROSE), "longForm on another way in: the Most used card does NOT carry the paragraph");
check(lcOther[0] && lcOther[0].text.includes(V1.name) && lcOther[0].text.includes(PROSE), "...the way in it describes does, when picked");
check(lc[0] && /approach gain/.test(lc[0].text) && !/approach gain/.test(lcOther[0].text), "...while the row's own numbers stay with the way in the row stores");
const plainOther = cards(picked({ gainFt: 1200, discipline: "trad", areaType: "peak" }));
check(plainOther[0] && plainOther[0].text.includes(V1.name) && !plainOther[0].text.includes(PROSE) && !/approach gain/.test(plainOther[0].text), "with no longForm mark, a described way in picked does not take the main way in's paragraph or numbers");
console.log("3d. ...and with a way in picked (HOW YOU GET THERE)");
const LFV = [Object.assign({}, V0, { primary: true }), Object.assign({}, V1, { longForm: true, trip: { approachLogistics: { trailhead: "Probe south lot", trailheadLat: 1, trailheadLng: 1 } } })];
const pk = (extra) => cards(render(ROUTE({ gainFt: 1200, discipline: "trad", areaType: "peak", approachVariants: LFV, ...extra }), "planner"));
const pd = pk({}), ps = pk({ _linkApproach: "probe-south-gully" });
check(pd.length === 1 && pd[0].text.includes(V0.name) && !pd[0].text.includes(PROSE), "the stored way in picked: a paragraph marked as the other way in's is not drawn under it");
check(pd[0] && /approach gain/.test(pd[0].text), "...while the row's own numbers stay with the way in the row stores");
check(ps[0] && ps[0].text.includes(V1.name) && ps[0].text.includes(PROSE), "the way in the paragraph describes picked: it leads and keeps the paragraph");

console.log("3e. base finding and hours");
const BFV = { approachVariants: [Object.assign({}, V0, { baseFinding: "Probe base one.\n\nProbe base two.", hours: "About 25 minutes from the notch" }), Object.assign({}, V1, { hours: "3-4" })] };
const bf = render(ROUTE(BFV), "planner");
check(/<p[^>]*>Probe base one\.<\/p><p[^>]*>Probe base two\.<\/p>/.test(bf.replace(/<\/?span[^>]*>/g, "")), "Finding the base keeps its paragraphs");
check(text(bf).includes("About 25 minutes from the notch") && text(picked(BFV)).includes("3-4 hr"), "hours that name minutes are left alone; a bare range gets its unit");

console.log("4. stream crossing reads hazards only");
check(bcOther[0] && bcOther[0].text.includes("Stream crossing"), "a ford in the hazards shows the chip");
check(bc[0] && !bc[0].text.includes("Stream crossing"), "a way in with no crossing hazard does not");
check(approachHasCrossing(["Ford the river"]) && approachHasCrossing(["Cross Mountaineer Creek on a log"]) && approachHasCrossing(["Creek crossing can be high"]), "the matcher recognises ford / cross X creek / creek crossing");
check(approachHasCrossing(["Slick or partly submerged log bridges over Mountaineer Creek early season"]) && approachHasCrossing(["A Terror Creek log crossing that can be submerged"]), "a log bridge or log crossing over named water is a crossing");
check(!approachHasCrossing(["avalanche debris of slide alder and downed logs"]) && !approachHasCrossing(["Railway crossing on the approach"]) && !approachHasCrossing(["Crevasses on the North Mowich crossing"]), "...but downed logs, a railway or a glacier crossing is not");
check(!approachHasCrossing(["Icicle Creek Road washes out"]) && !approachHasCrossing(["Rockfall below the river bench"]), "...and not a place named after a creek, or a river mentioned in passing");
const nameOnly = render(ROUTE({ approachVariants: [{ name: "Icicle Creek Road to the ford-free trail", notes: "Cross the creek on the bridge.", hazards: ["Loose rock"] }] }), "planner");
check(!text(nameOnly).includes("Stream crossing"), "a crossing in the NOTES or NAME does not trip the chip");

console.log("5. every shape reaches a screen");
check(text(proseOnly).includes(PROSE) && (proseOnly.match(/>APPROACH</g) || []).length === 1, "paragraph only: one APPROACH, with the paragraph");
check(text(varsOnly).includes(V0.name) && text(varsOnly).includes(V1.name) && !text(varsOnly).includes("Full description"), "ways in only: every way in named (the picked one's card, the other in the picker), no empty Full description");
check(text(none).includes("No approach description"), "neither: the GapNote says the walk is not written down");

console.log("6. a crag's ways in render on its Plan tab (every crag has one since 2026-12-02; on Overview 2026-10-07 to 2026-12-02)");
check(/>Plan</.test(cragVars) && text(cragVars).includes(V0.name), "a crag whose only approach data is ways in shows them on its Plan tab");
check(/>Plan</.test(cragNone) && text(cragNone).includes("No approach description"), "...and a bare crag shows the approach placeholder there (control)");

check(text(render(ROUTE({ discipline: "sport", areaType: "crag", pitches: 1, approach: undefined, approachVariants: [], _dbArea: { id: "w", name: "Wall", areaType: "crag", approachMin: 10 } }), "planner")).includes("about 10 min on foot"), "a crag that stores only the minutes still says them");

console.log("7. borrowed numbers keep Overview's label");
const sc = cards(summit);
check(sc[0] && /total ascent/.test(sc[0].text) && !/approach gain/.test(sc[0].text), "on a summit route the borrowed gain reads \"total ascent\", never \"approach gain\"");

console.log("8. one card shape on every discipline; filler and a repeat are not an approach (owner note 2026-12-25)");
{
  const { isFillerApproach, isFillerDescent, sameProse } = await import(fileHref(path.join(ROOT, "lib/fillerText.js")));
  const WALK = "Probe walk: from the lot take the climbers' path left to the wall.";
  const CRAG = (extra) => ROUTE(Object.assign({ discipline: "trad", areaType: "crag", pitches: 1, approach: undefined, approachVariants: [], _dbArea: { id: "w", name: "Probe Wall", areaType: "crag", approach: WALK, approachMin: 12 } }, extra));
  const walk = render(CRAG(), "planner"), wc = cards(walk);
  check(wc.length === 1 && wc[0].kind === "walk" && wc[0].text.includes("Walk in to Probe Wall") && wc[0].text.includes("about 12 min on foot") && wc[0].text.includes(WALK), "a crag's walk-in is an approach card: its name, the time on foot, the walk");
  check(count(walk, ">APPROACH<") === 1 && !/>WALK-IN</.test(walk), "...under the one APPROACH heading, with no second box headed WALK-IN");
  const twice = render(CRAG({ approach: WALK.toUpperCase() + "  " }), "planner");
  check(count(text(twice).toLowerCase(), WALK.toLowerCase()) === 1, "a climb whose own paragraph only repeats the crag's walk-in prints it once");
  const own = render(CRAG({ approach: PROSE }), "planner"), oc = cards(own);
  check(oc.length === 1 && oc[0].text.includes(WALK) && oc[0].text.includes("This climb") && oc[0].text.includes(PROSE), "a climb's own paragraph goes inside the walk-in card, labelled as this climb's");
  const withVars = cards(render(CRAG({ approachVariants: [V0] }), "planner"));
  check(withVars.length === 2 && withVars[0].kind === "walk" && withVars[1].text.includes(V0.name), "a crag climb with ways in of its own shows them after the walk-in, same heading");
  const FILL_A = ["Use established local access to Probe Wall; verify current trail and road conditions.", "Use established local access and check current conditions before setting out.", "Start from Probe Pullout and follow established access to Probe Wall."];
  const FILL_D = ["Use established anchors or descent paths; verify hardware and rope length before lowering or rappelling.", "Downclimb only where secure; use pads and spotters and assess the landing.", "Plan a route-specific multi-pitch descent; verify anchors and rope length before starting."];
  check(FILL_A.every(isFillerApproach) && FILL_D.every(isFillerDescent), "the stock approach and descent sentences are recognised");
  check(!isFillerApproach(WALK) && !isFillerApproach("Use the established access from Lost River Road parking and follow the trail to the Main Wall.") && !isFillerDescent("Rappel the route.") && !isFillerDescent("Walk off right, then verify the gully is dry before descending it.") && !isFillerApproach("") && !isFillerDescent(null), "...and a sentence that says something real is kept");
  /* lib/db-route-row.js imports without extensions, so plain node cannot load it: its source is read instead. */
  const mapper = fs.readFileSync(path.join(ROOT, "lib/db-route-row.js"), "utf8");
  check(/descentText:\s*isFillerDescent\(r\.descent_text\)\s*\?\s*null\s*:\s*r\.descent_text/.test(mapper) && /approach:\s*isFillerApproach\(r\.approach\)\s*\?\s*null\s*:\s*r\.approach/.test(mapper), "a route row read from the database carries a stock sentence as nothing on file (dbRouteToCamel)");
  check(sameProse("A walk.  Up the hill", "a walk up the HILL.") && !sameProse("", "") && !sameProse("A walk", "A walk up"), "sameProse ignores case, spacing and punctuation, and nothing else");
  const lacks = render(ROUTE({ approachVariants: [{ name: "Probe bare way" }] }), "planner");
  check(/data-approach-lacks/.test(lacks) && text(lacks).includes("+ Time") && text(lacks).includes("+ Finding the base"), "an approach card lists what it lacks as add buttons");
  const full = render(ROUTE({ approachVariants: [Object.assign({}, V0, { hours: "2", baseFinding: "Probe base." })] }), "planner");
  check(!/data-approach-lacks/.test(full), "...and none when the time, the base and the hazards are all on file");
  const tips = render(ROUTE({ beta: ["Probe tip: start early."] }), "overview");
  check(/role="heading"[^>]*>BETA</.test(tips.replace(/<\/?span(?! role)[^>]*>/g, "")) || />BETA</.test(tips), "a mountain route whose beta is one-liners keeps its BETA heading over PRO TIPS");
}

if (failures) { console.log(`\ncheck:approach-section: ${failures} FAILED`); process.exit(1); }
console.log("\ncheck:approach-section: ok — one APPROACH section; the main way in is first, marked, and carries the paragraph.");
