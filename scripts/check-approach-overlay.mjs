#!/usr/bin/env node
// check:approach-overlay — when a climb has more than one way in, the PICKED one drives the page,
// and nothing from the other way in leaks under its name.
//
// Why it exists: Mount Shuksan's Southeast Ridge is a summit-pyramid finish reached by the Sulphide
// Glacier or the Fisher Chimneys, and the row could describe only one: its pins, camps and numbers
// were the Sulphide's while its road prose named Lake Ann. lib/approaches.js lays the picked way in
// over the route; RouteDetail computes that overlaid `route` once and every panel reads it.
//
// Two halves:
//   1. BEHAVIOUR — applyApproach() on fixtures: a picked way in replaces EVERY key it owns (an
//      absent camp list is a fact about that way in, not a gap to fill from the other one), keeps
//      the climb's own fields, drops a sibling route's own summit/total times, and changes nothing
//      while the sibling it names has not loaded.
//   2. WIRING — RouteDetail derives `route` from applyApproach, and SuggestFix is handed the STORED
//      row: an edit seeded from the overlay would write the Fisher Chimneys pins into the Southeast
//      Ridge's own waypoints column.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { approachOptions, applyApproach, defaultApproachKey, APPROACH_OWNED_KEYS, wholeLine } from "../lib/approaches.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fails = [];
const check = (cond, msg) => { if (!cond) fails.push(msg); };

// ── 1. behaviour ─────────────────────────────────────────────────────────────────────────────
const route = {
  id: "r", name: "Ridge", gainFt: 6000, distKm: 20, pitches: 3, grade: "5.3",
  waypoints: [{ type: "Trailhead", name: "A TH", lat: 1, lng: 1 }, { type: "Campsite", name: "A camp", lat: 2, lng: 2 }, { type: "Summit", name: "Top", lat: 3, lng: 3 }],
  bivy: [{ name: "A camp" }], gpxPts: [[1, 1], [2, 2]], elevPts: [10, 20], road: { name: "A road" },
  approachLogistics: { trailhead: "A TH", trailheadLat: 1, trailheadLng: 1 },
  timing: { approachTimeHrs: 5, summitTimeHrs: 9 },
  approachVariants: [
    { name: "From A", primary: true },
    { name: "From B", trip: { approachLogistics: { trailhead: "B TH", trailheadLat: 5, trailheadLng: 5 }, gainFt: 7000, distKm: 25, timing: { approachTimeHrs: 7 } } },
    { name: "Snow variant of A" },
  ],
};
const opts = approachOptions(route);
check(opts.length === 3 && opts[2].described, `picker should offer every way in: the stored main one, the linked one and the described one (got ${opts.length})`);
check(opts[0] && opts[0].stored && defaultApproachKey(opts) === opts[0].key, "the default pick must be the stored main way in");
const a = applyApproach(route, opts[0], null);
check(a.gainFt === 6000 && a.waypoints.length === 3, "picking the stored main way in must change nothing");
const b = applyApproach(route, opts[1], null);
check(b.approachLogistics && b.approachLogistics.trailhead === "B TH", "the trailhead must follow the pick");
check(b.gainFt === 7000 && b.distKm === 25, "the picked way in's numbers must replace the stored ones");
check(b.waypoints.length === 2 && b.waypoints[0].name === "B TH" && /summit/i.test(b.waypoints[1].type), "the map must show B's trailhead + the shared summit, and not A's camp");
check(Array.isArray(b.bivy) && !b.bivy.length && Array.isArray(b.gpxPts) && !b.gpxPts.length, "A's camps and track must not render under B");
check(b.road === null && b.lossFt === null, "a key B leaves empty must be empty, not A's");
const bs = applyApproach({ ...route, dist_km: 7.7, gain_ft: 6000 }, approachOptions(route)[1], null);
check(bs.dist_km === 25 && bs.gain_ft === 7000, "the raw dist_km/gain_ft spellings must follow the pick too — lib/outing.js reads dist_km when distKm is null");
const bn = applyApproach({ ...route, dist_km: 7.7, approachVariants: [route.approachVariants[0], { name: "B", trip: { approachLogistics: { trailhead: "B" } } }] }, { key: "b", index: 1, variant: { name: "B", trip: { approachLogistics: { trailhead: "B" } } } }, null);
check(bn.dist_km === null && bn.distKm === null, "a way in with no distance must not show the stored one through dist_km");
check(b.timing.approachTimeHrs === 7 && b.timing.summitTimeHrs === 9, "approach hours follow B; the climb's own time stays");
// A way in that times NOTHING must not inherit the stored way's legs (Windy Peak's Iron Gate showed Long Swamp's).
const rt = { ...route, timing: { approachTimeHrs: 5, summitTimeHrs: 9, totalHrs: 14, recommendedStart: "5 AM", sectionBreakdown: [{ section: "Approach", fromTo: "A TH to camp", hrs: 5 }] } };
const bt = applyApproach(rt, { key: "b", index: 1, variant: { name: "B", trip: { approachLogistics: { trailhead: "B" } } } }, null);
check(bt.timing && bt.timing.summitTimeHrs === 9 && bt.timing.approachTimeHrs === undefined && bt.timing.totalHrs === undefined && bt.timing.recommendedStart === undefined && bt.timing.sectionBreakdown === undefined, "a trailhead way in with no times must drop the stored way's approach hours, total, start and legs — and keep the climb's own time");
check(b.pitches === 3 && b.grade === "5.3", "the climb itself must be untouched");
// The row's paragraph goes with the way in `longForm` says it describes, and with no other picked trailhead.
const lp = { ...route, approach: "ROW paragraph" }, tripB = { approachLogistics: { trailhead: "B" } };
const lfOf = (v) => applyApproach(lp, { key: "b", index: 1, variant: { name: "B", ...v } }, null);
check(lfOf({ trip: tripB, longForm: true }).approach === "ROW paragraph" && lfOf({ trip: tripB, longForm: true })._approach.lentProse === false, "the way in the row's paragraph describes must keep it when picked");
check(!lfOf({ trip: tripB }).approach, "a way in the paragraph does not describe must not show it");
check(lfOf({ trip: { ...tripB, approach: "B own" }, longForm: true }).approach === "B own", "a way in's own paragraph wins");
/* KNOWN HAZARDS follow the pick: a way in with its own hazard lists replaces the row's, a way in with
   none keeps the row's, and the stored main way in keeps its own. Sulphide's crevasses never show
   under a Fisher Chimneys pick (the Shuksan SE Ridge defect). */
const hz = { ...route, hazards: ["ROW crevasses"], objHaz: ["crevasses"], approachVariants: [{ name: "A", primary: true, trip: { approachLogistics: { trailhead: "A" } }, hazards: ["A rockfall"], objHaz: ["rockfall"] }, { name: "B", trip: { approachLogistics: { trailhead: "B" } }, hazards: ["B loose rock"], objHaz: [] }, { name: "C", trip: { approachLogistics: { trailhead: "C" } } }] };
const ho = approachOptions(hz);
const hb = applyApproach(hz, ho.find((o) => o.variant.name === "B"), null);
check(hb.hazards.join() === "B loose rock" && Array.isArray(hb.objHaz) && !hb.objHaz.length, "a picked way in's own hazards must replace the row's — no other way in's show");
const hc = applyApproach(hz, ho.find((o) => o.variant.name === "C"), null);
check(hc.hazards.join() === "ROW crevasses", "a way in with no hazard list of its own keeps the row's, unchanged");
const hA = applyApproach(hz, ho.find((o) => o.variant.name === "A"), null);
check(hA.hazards.join() === "A rockfall" && hA.objHaz.join() === "rockfall", "the stored main way in's own list must be read too");
/* THE CLIMB TO A VIA ROUTE'S START is named, not added: the sibling's approach hours (which already
   include it) stay the total, and the approach tile says how much of that walk is climbing. */
const sibC = { id: "s", name: "Sibling", timing: { approachTimeHrs: 7.5, summitTimeHrs: 5, descentTimeHrs: 6 } };
const vc = applyApproach({ ...route, timing: { summitTimeHrs: 5.5 } }, { key: "s", index: 0, variant: { name: "Via", viaRouteId: "s", climbToStartHrs: 5 } }, sibC);
check(vc.timing.climbToStartHrs === 5 && vc.timing.approachTimeHrs === 7.5, "a via way in names its climb to start and keeps the sibling's approach hours (no double count)");
const vn = applyApproach({ ...route, timing: { summitTimeHrs: 5.5 } }, { key: "s", index: 0, variant: { name: "Via", viaRouteId: "s" } }, sibC);
check(vn.timing.climbToStartHrs === undefined, "a via way in with no climb-to-start figure must not show one");
for (const k of APPROACH_OWNED_KEYS) check(k in b, `owned key ${k} must be set (to a value or empty) by every linked pick`);
const rc = { ...route, bivy: [{ name: "A camp" }, { name: "B camp" }, { name: "Shared camp" }], approachVariants: [{ name: "From A", primary: true, camps: ["A camp", "Shared camp"] }, route.approachVariants[1]] };
const ac = applyApproach(rc, approachOptions(rc)[0], null);
check(ac.bivy.map((c) => c.name).join() === "A camp,Shared camp", "the stored way in must show only the camps it names — not the other way in's");
const so = approachOptions({ approachVariants: [{ name: "Most used", primary: true, trip: { approachLogistics: { trailhead: "P" } } }, { name: "Row's own", storedRow: true }, { name: "Card only" }] });
check(so.length === 3 && so.find((o) => o.stored) && so.find((o) => o.stored).variant.name === "Row's own", "storedRow must name the way in whose data the row holds, even when another is primary");
check(defaultApproachKey(so) === so.find((o) => !o.stored).key, "the page must still open on the most-used way in");
// EVERY way in is an option (owner, 2026-12-25): the APPROACH section draws only the picked one, so a way in
// the picker did not offer would be unreachable.
const po = approachOptions({ approachVariants: [{ name: "x" }, { name: "y" }, { name: "z", sameStart: true }] });
check(po.length === 3 && po[0].stored && po[1].described && !po[1].sameStart && po[2].described && po[2].sameStart && po[1].mainIndex === 0, "ways in with no data of their own are all offered: the main one stored, the rest described");
check(so.length === 3 && so.find((o) => o.described) && so.find((o) => o.described).variant.name === "Card only", "...also beside linked ones");
check(approachOptions({ approachVariants: [{ name: "only" }] }).length === 0, "one way in and nothing linked is still no picker");
const pr = { id: "p", approach: "row text", gainFt: 100, approachLogistics: { trailhead: "Row TH" }, bivy: [{ name: "Camp A" }, { name: "Camp B" }], hazards: ["row hazard"], approachVariants: [{ name: "x" }, { name: "y", camps: ["Camp B"], hazards: ["y hazard"] }] };
const pd2 = applyApproach(pr, approachOptions(pr)[1], null);
check(pd2._approach.described && pd2._approach.mainIndex === 0 && pd2.approachLogistics.trailhead === "Row TH" && pd2.gainFt === 100, "a described way in keeps the row's data and is labelled as described");
check(pd2.bivy.length === 1 && pd2.bivy[0].name === "Camp B" && pd2.hazards[0] === "y hazard", "...with its own camps and hazards");
const sib = { name: "Sib", gainFt: 5100, waypoints: [{ type: "Trailhead", name: "S TH", lat: 9, lng: 9 }], timing: { approachTimeHrs: 7.5, summitTimeHrs: 14.5, totalHrs: 22 } };
const rv = { ...route, approachVariants: [{ name: "via Sib", viaRouteId: "sib" }] };
const vo = approachOptions(rv)[0];
const c = applyApproach(rv, vo, sib);
const sibMulti = { ...sib, bivy: [{ name: "Sib north camp" }, { name: "Sib south camp" }], approachVariants: [{ name: "North", primary: true, camps: ["Sib north camp"] }, { name: "South", trip: { approachLogistics: { trailhead: "S2" } } }] };
const cv = applyApproach(rv, vo, sibMulti);
check(cv.bivy.map((c) => c.name).join() === "Sib north camp", "a linked route lends only the way in its own page opens on — not its other way in's camps");
check(c.gainFt === 5100 && c.waypoints[0].name === "S TH", "a via route must supply the way in");
check(c.timing.summitTimeHrs === undefined && c.timing.totalHrs === undefined && c.timing.approachTimeHrs === 7.5, "a via route's own summit/total times time ITS finish and must be dropped");
check(applyApproach(rv, vo, null) === rv, "with the via route not loaded nothing may be half-applied");
// A VARIATION (Boving Roofs on the Southwest Rib): the parent's walk, but this route's OWN trip plan, and the whole line in climbing order.
const sibItin = { ...sib, itinerary: { days: [{ note: "Climb Sib's 7 pitches" }] }, pitch_detail: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ pitch: n, grade: "5." + n })) };
const varV = { name: "via Sib", viaRouteId: "sib", viaPitches: { before: [1, 3], after: [6, 7] } };
const rvar = { ...route, itinerary: { days: [{ note: "Own 8-pitch day" }] }, pitchDetail: [{ pitch: 1, grade: "5.2" }, { pitch: 2, grade: "5.10b" }, { pitch: 3, grade: "5.9" }], approachVariants: [varV] };
const cvar = applyApproach(rvar, approachOptions(rvar)[0], sibItin);
check(cvar.itinerary.days[0].note === "Own 8-pitch day" && cvar.waypoints[0].name === "S TH", "a variation must keep its OWN trip plan (the parent's narrates the parent's pitches) and still take the parent's walk");
check(applyApproach({ ...rvar, approachVariants: [{ name: "via Sib", viaRouteId: "sib" }] }, approachOptions({ ...rvar, approachVariants: [{ name: "via Sib", viaRouteId: "sib" }] })[0], sibItin).itinerary.days[0].note === "Climb Sib's 7 pitches", "a plain via route (no viaPitches) still lends its trip plan");
const wl = wholeLine(rvar, varV, sibItin);
check(wl && wl.rows.map((r) => r.src + r.pitch).join() === "via1,via2,via3,own1,own2,own3,via6,via7" && wl.rows[7].n === 8, "the whole line must run parent 1–3, this route's 3, parent 6–7, numbered 1–8");

// ── 2. wiring ────────────────────────────────────────────────────────────────────────────────
const rd = fs.readFileSync(path.join(ROOT, "RouteDetail.jsx"), "utf8");
check(/function RouteDetail\(\{route:routeRow,/.test(rd), "RouteDetail must receive the stored row as `routeRow`");
// withRecordedTrackOnly wraps the overlay since 2026-10-25 (the route line is a recorded track or
// nothing); it only drops a pin-join gpx, so `route` is still the applyApproach overlay. withCragWalkIn
// (0397) wraps that: it only fills an EMPTY line with the crag's walk in, never touches the overlay's fields.
check(/const route=useMemo\(function\(\)\{return (?:withCragWalkIn\()?(?:withRecordedTrackOnly\()?applyApproach\(routeRow,/.test(rd), "RouteDetail's `route` must be the applyApproach overlay");
const sf = rd.match(/<SuggestFix route=\{(\w+)\}/g) || [];
check(sf.length >= 1 && sf.every((m) => m === "<SuggestFix route={routeRow}"), `SuggestFix must be handed the STORED row (found ${sf.join(", ") || "no mount"})`);
check(/<ApproachPicker /.test(rd), "the approach picker must be mounted");

if (fails.length) {
  console.error(`check:approach-overlay FAILED — ${fails.length}:\n` + fails.map((f) => "  - " + f).join("\n"));
  process.exit(1);
}
console.log(`check:approach-overlay: ok — ${APPROACH_OWNED_KEYS.length} owned keys follow the pick, nothing leaks, SuggestFix edits the stored row`);
