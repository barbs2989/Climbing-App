// areaEditsFrom / areaDraftLabel / areaOfRoute (lib/areaFields.js): what the two edit sheets would SEND for an
// area, from what was typed. Pure; needs no database.  node scripts/oneoff/verify-area-edits-from.mjs
import { areaEditsFrom, areaDraftLabel, areaOfRoute, AREA_EDIT_FIELDS } from "../../lib/areaFields.js";
let fails = 0, n = 0;
const eq = (name, got, want) => { n++; const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) { fails++; console.log("  FAIL  " + name + "\n        got  " + a + "\n        want " + b); } };
const F = (k) => AREA_EDIT_FIELDS.find((f) => f.k === k);
const area = { id: "x", name: "Main Wall", area_type: "crag", lat: 40, lng: -105.3, blurb: "The biggest face on the rock, with long sport lines.", approach: "", approach_min: 15, parking_note: null, parking_lat: 40.001, parking_lng: -105.301, parking_name: "Trailhead", rock: "granite", aspect: "S", season_months: [4, 5, 6], elevation_ft: 6500 };
const E = (vals, a = area, imp = true) => areaEditsFrom(vals, a, imp);

eq("nothing typed", E({}), { edits: [], problems: {} });
eq("null vals", areaEditsFrom(null, area, true), { edits: [], problems: {} });
eq("null area", areaEditsFrom({ rock: "basalt" }, null, true), { edits: [{ field: "rock", value: "basalt", wasEmpty: true }], problems: {} });
// months
eq("months: new set", E({ season_months: [10, 9, 9] }).edits, [{ field: "season_months", value: [9, 10], wasEmpty: false }]);
eq("months: same as on file is skipped", E({ season_months: [6, 5, 4] }).edits, []);
eq("months: emptied is skipped, not a removal", E({ season_months: [] }).edits, []);
eq("months: empty area", E({ season_months: [1] }, { ...area, season_months: null }).edits, [{ field: "season_months", value: [1], wasEmpty: true }]);
// int
eq("walk-in: change", E({ approach_min: " 20 " }).edits, [{ field: "approach_min", value: 20, wasEmpty: false }]);
eq("walk-in: same", E({ approach_min: "15" }).edits, []);
eq("walk-in: not a whole number", Object.keys(E({ approach_min: "1.5" }).problems), ["approach_min"]);
eq("walk-in: 0 refused", Object.keys(E({ approach_min: "0" }).problems), ["approach_min"]);
eq("walk-in: 601 refused", Object.keys(E({ approach_min: "601" }).problems), ["approach_min"]);
eq("walk-in: blank skipped", E({ approach_min: "  " }), { edits: [], problems: {} });
// elevation
eq("elev: feet", E({ elevation_ft: "6,800" }).edits, [{ field: "elevation_ft", value: 6800, wasEmpty: false }]);
eq("elev: metres converted to feet", E({ elevation_ft: "2000" }, area, false).edits, [{ field: "elevation_ft", value: 6562, wasEmpty: false }]);
eq("elev: same", E({ elevation_ft: "6500" }).edits, []);
eq("elev: words refused", Object.keys(E({ elevation_ft: "high" }).problems), ["elevation_ft"]);
eq("elev: out of range refused", Object.keys(E({ elevation_ft: "30000" }).problems), ["elevation_ft"]);
eq("elev: metric problem names metres", /metres/.test(E({ elevation_ft: "99999" }, area, false).problems.elevation_ft), true);
// text / long / aspect
eq("rock: change", E({ rock: " basalt " }).edits, [{ field: "rock", value: "basalt", wasEmpty: false }]);
eq("rock: same", E({ rock: "granite" }).edits, []);
eq("rock: too long", Object.keys(E({ rock: "x".repeat(41) }).problems), ["rock"]);
eq("about: too short", Object.keys(E({ blurb: "short" }).problems), ["blurb"]);
eq("walk in: was empty", E({ approach: "Follow the trail." }).edits, [{ field: "approach", value: "Follow the trail.", wasEmpty: true }]);
eq("aspect: pick", E({ aspect: "NW" }).edits, [{ field: "aspect", value: "NW", wasEmpty: false }]);
eq("aspect: un-picked is skipped", E({ aspect: "" }).edits, []);
eq("aspect: not a direction", Object.keys(E({ aspect: "up" }).problems), ["aspect"]);
// pin
eq("pin: untouched draft of the pin on file is skipped", E({ parking_pin: { lat: "40.001", lng: "-105.301", name: "" } }).edits, []);
eq("pin: moved", E({ parking_pin: { lat: "40.0025004", lng: "-105.3", name: "" } }).edits, [{ field: "parking_pin", value: { lat: 40.0025, lng: -105.3 }, wasEmpty: false }]);
eq("pin: named", E({ parking_pin: { lat: "40.001", lng: "-105.301", name: " Main lot " } }).edits, [{ field: "parking_pin", value: { lat: 40.001, lng: -105.301, name: "Main lot" }, wasEmpty: false }]);
eq("pin: both blank skipped", E({ parking_pin: { lat: "", lng: " ", name: "x" } }), { edits: [], problems: {} });
eq("pin: one blank refused", Object.keys(E({ parking_pin: { lat: "40", lng: "", name: "" } }).problems), ["parking_pin"]);
eq("pin: off the map refused", Object.keys(E({ parking_pin: { lat: "95", lng: "10", name: "" } }).problems), ["parking_pin"]);
// several at once, with one problem: the good ones are still listed, the sheet holds Submit on the problem
const multi = E({ rock: "basalt", approach_min: "abc", season_months: [1, 2] });
eq("several: edits", multi.edits.map((e) => e.field), ["rock", "season_months"]);
eq("several: problems", Object.keys(multi.problems), ["approach_min"]);
// summary line
eq("draft: months", areaDraftLabel(F("season_months"), [4, 5, 6, 9], true), "Apr–Jun, Sep");
eq("draft: nothing", areaDraftLabel(F("rock"), undefined, true), "");
eq("draft: minutes", areaDraftLabel(F("approach_min"), "20", true), "20 min");
eq("draft: metres", areaDraftLabel(F("elevation_ft"), "2000", false), "2000 m");
eq("draft: half a pin", areaDraftLabel(F("parking_pin"), { lat: "40", lng: "", name: "" }, true), "");
eq("draft: never [object Object]", /object/.test(areaDraftLabel(F("parking_pin"), { lat: "40", lng: "-105", name: "Lot" }, true)), false);
// the area a route hands the sheet
const r = { _dbArea: { id: "a1", name: "Wall", areaType: "crag", lat: 1, lng: 2, blurb: "b", approach: "ap", approachMin: 5, parkingNote: "pn", parkingLat: 3, parkingLng: 4, parkingName: "Lot", rock: "granite", aspect: "N", seasonMonths: [1], elevation: 5000 } };
const a = areaOfRoute(r);
eq("areaOfRoute: every editable field reads its value", AREA_EDIT_FIELDS.map((f) => !!f.cur(a)), AREA_EDIT_FIELDS.map(() => true));
eq("areaOfRoute: no area", areaOfRoute({}), null);
console.log(fails ? `\nFAILED — ${fails} of ${n}` : `\nPASSED — ${n} checks`);
process.exit(fails ? 1 : 0);
