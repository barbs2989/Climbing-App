// THE RULE: RACK is what you CARRY for this discipline; bolts, anchors and how it protects are GEAR & SAFETY; text that
// says nothing is not printed. (Owner, 2026-12-24, on a RACK card reading "Traditional rack appropriate to the route;
// continuous cracks are uncommon"; "bolt count shouldn't go in rack section"; "tailored to the discipline".)
//
// Drives lib/rack.js + lib/gearFit.js on real stored values, both ways: what must leave RACK, and what must STAY (a rule
// that empties racks would pass every "must not" case). Also reads the cards' source, so the bolt row cannot drift back.
// No DB, no browser. `npm run audit:gear-fit` counts the live catalog.
import fs from "node:fs";
import { routeRackFor, gearSafetyFacts, drawsFromBolts, rackForNoRackClass } from "../lib/rack.js";
import { gearFact, fitsPackingList } from "../lib/gearFit.js";

let bad = 0, n = 0;
const eq = (label, got, want) => { n++; const g = JSON.stringify(got), w = JSON.stringify(want); if (g !== w) { bad++; console.error(`  FAIL ${label}\n       got  ${g}\n       want ${w}`); } };
const r = (discipline, detailedRack, more = {}) => ({ discipline, detailedRack, ...more });
const rack = (d, s, more) => routeRackFor(r(d, s, more));

// Says nothing: not printed.
for (const [d, s] of [["trad", "Traditional rack appropriate to the route; exact placements and sizes not recorded."], ["trad", "Route-appropriate traditional rack; exact sizes depend on the line."], ["trad", "Trad rack"], ["sport", "Trad rack"], ["sport", "Quickdraws; count not specified."], ["sport", "Crash pad."], ["bouldering", "quickdraws"], ["bouldering", "Pads; count not specified."], ["toprope", "TR"], ["ice", "Route-specific rack not recorded."]]) eq(`${d}: "${s}" says nothing`, rack(d, s), null);
// On the wall: GEAR & SAFETY, never RACK.
eq("a bolt count is not rack", rack("sport", "Six bolts."), null);
eq("...it is the Bolts fact", gearSafetyFacts(r("sport", "Six bolts.")).bolts, 6);
eq("...and says how many draws to bring", drawsFromBolts(r("sport", "Six bolts.", { pitches: 1 })), "Quickdraws: 6, one for each bolt, plus 2 for the anchor");
eq("...but not across pitches", drawsFromBolts(r("sport", "Twenty bolts.", { pitches: 3 })), null);
eq("an anchor is not rack", [rack("sport", "2-bolt anchor with mussy hooks"), gearSafetyFacts(r("sport", "2-bolt anchor with mussy hooks")).anchor], [null, "2-bolt anchor with mussy hooks."]);
eq("mixed line: the gear stays, the bolts leave", rack("trad", "3 bolts, plus gear up to 2 inches; anchors have chains."), ["Gear up to 2 inches."]);
eq("how it protects is a note", [rack("trad", "Pitch 2 is a runout slab."), gearSafetyFacts(r("trad", "Pitch 2 is a runout slab.")).notes], [null, "Pitch 2 is a runout slab."]);
eq("setting a top rope is not a set of gear", rack("toprope", "Set a top rope from two bolts above."), null);
// Must STAY: specific gear, whatever the discipline.
for (const [d, s] of [["trad", "Cams from 0.2 to 2, extra finger cams, and offset nuts."], ["trad", "Doubles up to #2, plus a #4 for the roof."], ["trad", "Standard rack."], ["sport", "A small cam protects the start."], ["sport", "Fourteen draws overall, anchors excluded."], ["bouldering", "Small to medium cams up to 1 inch, and stoppers."], ["bouldering", "Bring 3 or 4 pads."], ["ice", "Bring ice screws and a few pitons."], ["ice", "Light rock rack."], ["alpine", "Light rack: a few nuts and small-to-medium cams."], ["mountaineering", "Pickets and glacier travel gear."], ["mountaineering", "No technical rack is needed."], ["aid", "Knifeblades, lost arrows, angles."]]) eq(`${d}: "${s}" is rack`, rack(d, s), [s]);
// A climber's agreed edit is printed as they wrote it.
eq("an agreed rack edit is never sorted", routeRackFor({ discipline: "sport", _contribFields: ["rack"], gearTiers: { required: ["Trad rack"] } }), ["Trad rack"]);
// Stored GEAR & SAFETY values that say nothing.
eq("anchor advice is not an anchor", gearFact("anchor", "Verify top anchor condition and configuration on site."), "");
eq("a real anchor stands", gearFact("anchor", "2-bolt chains"), "2-bolt chains");
eq("a rope type that names the discipline", gearFact("ropeType", "sport"), "");
eq("a landing that names itself", gearFact("landing", "Boulder landing; pads recommended."), "Pads recommended.");
// Packing list.
eq("packing list", ["Ice axe", "Route-appropriate protection", "Crash pads"].filter((x) => fitsPackingList(x, "alpine")), ["Ice axe"]);
eq("no-rack class packs no 'none needed'", rackForNoRackClass(r("scrambling", "No technical rack needed. Bring a 30m rope.")), ["Bring a 30m rope."]);
// Climbers type this text, so a long run of joining words must not hang the page (CodeQL, #4693: exponential backtracking).
const t0 = Date.now(); rack("trad", "Cams " + "and ".repeat(5000) + "x sizes not recorded");
eq("a long run of 'and' sorts quickly", Date.now() - t0 < 2000, true);
// The cards.
const src = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
eq("RouteRackBox prints no bolt count", /route\.bolts/.test(src("src/components/RouteRackBox.tsx").replace(/bolts: number \| string;/, "")), false);
eq("CragRack prints no bolt count", /route\.bolts|facts/.test(src("src/components/CragRack.tsx").replace(/\/\*[\s\S]*?\*\//g, "")), false);
eq("Bolts is a GEAR & SAFETY row", /"GEAR & SAFETY",\["Bolts"/.test(src("src/components/TechStats.tsx")), true);
eq("off the crags the card is mounted", (src("src/components/RouteGearCheck.tsx").match(/<GearSafetyCard/g) || []).length, 2);

if (bad) { console.error(`check:gear-fit: ${bad} of ${n} FAILED`); process.exit(1); }
console.log(`check:gear-fit: ok (${n} cases)`);
