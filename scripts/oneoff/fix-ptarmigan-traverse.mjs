// Ptarmigan Traverse audit repair (owner note 2026-12-17: "is the summit off? doesn't show all the waypoints?
// route breakdown doesn't show all? trip time consistent?"). Findings: the Dome Peak summit pin IS right (stored
// coordinate stands on 8,913 ft of USGS ground; the Wikipedia coordinate stands on 8,800), but it was typed Landmark
// so the route had NO summit pin; waypoints were out of order (Cub Lake second), glaciers/Spire Point/the exit
// trailhead were missing; ROUTE BREAKDOWN skipped the Spire Col -> Itswoot Ridge leg and the Downey Creek exit and
// put Dome before Spire Point; loss_ft (11,000) contradicted gain_ft + the 2,200 ft net drop trailhead-to-trailhead
// (and the itinerary's 13,780); "4-8 days" / "8,924 ft" disagreed with "4-7 days" / 8,920 elsewhere.
// Writes ONE row, saves the old values first. Run: node scripts/oneoff/fix-ptarmigan-traverse.mjs [--dry]
import fs from "fs";
import { SUPABASE_URL, requireServiceKey, headers, patchRow } from "../lib/supabase-env.mjs";
const DRY = process.argv.includes("--dry");
const ID = "wa_ptarmigan_traverse";
const H = headers(requireServiceKey());
const [row] = await (await fetch(`${SUPABASE_URL}/rest/v1/routes?select=waypoints,pitch_detail,itinerary,beta,loss_ft&id=eq.${ID}`, { headers: H })).json();
fs.writeFileSync(`scripts/rollback-ptarmigan-${Date.now()}.json`, JSON.stringify({ id: ID, ...row }, null, 1));

const by = (n) => { const w = row.waypoints.find((x) => x.name === n) || row.waypoints.find((x) => x.name.startsWith(n)); /* exact name first: "Cascade Pass" once matched its trailhead and the pass was lost */ if (!w) throw new Error("missing waypoint " + n); return w; };
const wp = (name, lat, lng, elev, type, note) => ({ name, lat, lng, elev, type, note });
const dome = { ...by("Dome Peak"), type: "Summit", note: "The highest ground near the traverse, climbed as an optional extra day from the Itswoot Ridge camp; the traverse itself does not cross it." };
const waypoints = [
  by("Cascade Pass Trailhead"),
  by("Cascade Pass"),
  by("Cache Col"),
  by("Kool-Aid Lake"),
  by("Red Ledges"),
  wp("Middle Cascade Glacier", 48.41972, -121.05444, 5748, "Landmark", "The roped glacier climb that leads up to Spider-Formidable Col; crevassed, with a bergschrund near the head."),
  by("Spider-Formidable Col"),
  by("Yang-Yang Lakes"),
  wp("Le Conte Glacier", 48.3636, -121.0356, 7434, "Landmark", "Crossed roped on the way to White Rock Lakes; often the most crevassed stretch of the traverse."),
  by("White Rock Lakes"),
  wp("Dana Glacier", 48.3192, -121.0514, 6735, "Landmark", "Roped climb at about 35 degrees toward Spire Col; watch the bergschrund near the head."),
  by("Spire Col"),
  wp("Spire Point", 48.3175653, -121.0717302, 8264, "Summit", "Optional summit just west of Spire Col, a class 3 scramble; most parties pass below it."),
  by("Itswoot Ridge camp"),
  dome,
  by("Cub Lake"),
  wp("Downey Creek Trailhead (south end)", 48.25875, -121.22311, 1480, "Trailhead", "The usual finish, on the Suiattle River Road; leave a car here or arrange a pickup. Check the road: it has been washed out."),
];
const pd = row.pitch_detail;
const g = (t) => { const r = pd.find((p) => p.pitch.startsWith(t)); if (!r) throw new Error("missing row " + t); return r; };
const pitch_detail = [
  g("Cascade Pass approach"), g("Cache Col"), g("Red Ledges"), g("Spider-Formidable"), g("Le Conte Ridge"),
  g("Dana Glacier"), g("Spire Point"),
  { pitch: "Spire Col to Itswoot Ridge camp", grade: "Class 2-3, snow and talus", notes: "From Spire Col, descend snow and talus south to Itswoot Ridge and the camps above Cub and Itswoot Lakes. Route-finding in the basin below the col is the main task. The fourth night is usually here." },
  g("Dome Peak summit"),
  { ...g("Bachelor Creek"), notes: "Steep descent from Itswoot Ridge through forest, about 5,000 ft of loss in all, with numerous log crossings; route-finding required. 2020 fire impact has improved visibility but fallen trees may block the path. Total descent 8-12 hours." },
  { pitch: "Downey Creek Trail to the trailhead", grade: "Class 1, trail", notes: "Join the maintained Downey Creek Trail near Bachelor Creek and follow it out to the Downey Creek Trailhead on the Suiattle River Road. About 6 miles of trail; add the road walk if the Suiattle River Road is washed out." },
];
const itinerary = { ...row.itinerary, cal: row.itinerary.cal.replace("8,924 ft", "8,920 ft") };
const beta = row.beta.replace("4-8 days", "4-7 days");
const body = { waypoints, pitch_detail, itinerary, beta, loss_ft: 13200 };
console.log("waypoints", waypoints.length, "rows", pitch_detail.length, "cal ok", itinerary.cal.includes("8,920"), "beta ok", beta.includes("4-7"));
if (DRY) process.exit(0);
const out = await patchRow("routes", ID, body);
console.log("written; re-read:", out.waypoints.length, out.pitch_detail.length, out.loss_ft);
