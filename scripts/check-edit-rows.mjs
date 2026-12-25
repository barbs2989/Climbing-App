// check:edit-rows — an edit to a list on the route page's edit sheet must send back everything it did not change.
//
// An approved edit to a list field REPLACES the column. Until 2026-12-25 the waypoint editor never read `directions`,
// so approving any waypoint edit wiped the way to every pin (3,376 rows in Washington, Colorado and Wyoming alone);
// ways in lost their objective hazards, rappels their pull note, camps their coordinates; and tapping one hazard chip
// replaced the whole hazard list. Nothing failed: each edit said "sent for review". Runs lib/editRows.js on the
// shapes the catalog stores, then checks the sheet still wires it to all five row editors. No browser, no database.
import fs from "node:fs";
import { carriedKeys, lineItems, factLines, parseNights, coordProblem, ROW_KEYS } from "../lib/editRows.js";

let fails = 0;
const ok = (c, m, d) => { console.log((c ? "  ok    " : "  FAIL  ") + m + (c || d === undefined ? "" : " — " + JSON.stringify(d))); if (!c) fails++; };
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);

same(carriedKeys({ type: "Summit", name: "Top", lat: 1, lng: 2, elevFt: 9000, notes: "x", distFrom: "camp", _by: "me", gone: null }, "waypoints"), { distFrom: "camp" }, "a waypoint carries distFrom, and no older spelling of a box it has");
same(carriedKeys({ n: 1, lengthM: 30, pull: "Pull the left strand" }, "rappelDetail"), { pull: "Pull the left strand" }, "a rappel carries its pull note");
same(carriedKeys({ name: "Boston Basin", elevM: 1900, lat: 48.5, lng: -121 }, "bivy"), { lat: 48.5, lng: -121 }, "a camp carries its pin");
same(carriedKeys({ name: "Fisher Chimneys", objHaz: ["Rockfall"], climbToStartHrs: 3, trip: {} }, "approachVariants"), { objHaz: ["Rockfall"], climbToStartHrs: 3 }, "a way in carries its objective hazards and climb to the start");
same(carriedKeys(null, "bivy"), {}, "a missing row carries nothing");
same(lineItems("Direct finish, 5.9\n\n — \nLeft start"), ["Direct finish, 5.9", "Left start"], "one item per line; a comma inside an item stays");
same(factLines("Topout: walk off left\nnice ledge"), { rows: [{ label: "Topout", value: "walk off left" }], bad: ["nice ledge"] }, "an Other-details line with no label is reported, not dropped");
same([parseNights("1, 2"), parseNights("1-3"), parseNights("none"), parseNights("not sure"), parseNights("")], [[1, 2], [1, 2, 3], [], null, null], "nights: a list, a range, none, and saying nothing");
ok(!coordProblem("", "") && !coordProblem("48.5", "-121.1") && !!coordProblem("48.5", "") && !!coordProblem("148", "-121") && !!coordProblem("-", "2"), "half a coordinate and an impossible one are named");

const sf = fs.readFileSync(new URL("../src/components/SuggestFix.tsx", import.meta.url), "utf8");
for (const k of Object.keys(ROW_KEYS)) ok(new RegExp('_x:carriedKeys\\(\\w,"' + k + '"\\)').test(sf), `the ${k} editor reads what it has no box for`);
const sent = (sf.match(/\{\.\.\.\(\w\._x\|\|\{\}\),/g) || []).length;
ok(sent === 5, "all five row editors send it back", sent);
ok(/directions:w\.directions\|\|"",_x:/.test(sf), "the waypoint editor opens with the directions on file");
ok(/\(w\.lat\|\|w\.lng\?\{lat:/.test(sf), "a pin with no coordinate leaves lat and lng out (the database refuses a null pair)");
ok(/const arr=\(p\[k\]\|\|multiSeed\(k\)\)/.test(sf), "a chip field starts from the list on file");
ok(!/bolts:isFinite\(_bolts\)\?_bolts:0/.test(sf), "a blank bolt box is not sent as 0");

console.log(fails ? `\ncheck:edit-rows FAILED — ${fails}` : "\ncheck:edit-rows ok — an edit sends back what it did not change.");
process.exit(fails ? 1 : 0);
