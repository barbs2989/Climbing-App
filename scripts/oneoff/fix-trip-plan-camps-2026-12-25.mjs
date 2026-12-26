// Trip plans that named a camp parties cannot or do not use (found by the camp-nights round 3
// research, facts in enrichment-wip/camp-nights/r3/plan-fix-facts.md). Owner approved 2026-12-25.
//
//   node scripts/oneoff/fix-trip-plan-camps-2026-12-25.mjs            preview
//   node scripts/oneoff/fix-trip-plan-camps-2026-12-25.mjs --write    write (paced), rollback, re-read
//
// - Bear Mountain (both routes): the plan camped "near Brush Creek", beside the trail, where the park
//   allows no camping. The last open designated camp before the Bear Creek ford is Indian Creek.
// - Castle in the Sky: the second night is back at the Easy Peak bivy, not at Perfect Pass.
// - Mount Ferry: the last day is about 16 miles from Low Divide, not 5.
// - Phantom Peak South Route: Whatcom Camp is open; only Graybeal is closed.
import { writeFileSync } from "node:fs";
import { SUPABASE_URL, headers, requireServiceKey, patchRow } from "../lib/supabase-env.mjs";
import { itineraryShapeErrors } from "../../lib/itineraryShape.js";

const WRITE = process.argv.includes("--write");
const day = (it, n) => it.days.find(d => d.n === n);
const swap = (obj, field, from, to) => {
  if (!String(obj[field] || "").includes(from)) throw new Error(`"${from.slice(0, 50)}" not in ${field}`);
  obj[field] = obj[field].replace(from, to);
};

const FIXES = {
  wa_bear_mountain_chilliwack_north_buttress(it) {
    const d1 = day(it, 1), d2 = day(it, 2), d4 = day(it, 4), d5 = day(it, 5);
    d1.title = "Hannegan Pass to Indian Creek";
    d1.objective = "Reach Indian Creek Camp on the Chilliwack River Trail";
    swap(d1, "note", "Continue past U.S. Cabin camp, cross the Chilliwack River by the cable car, and camp near the Brush Creek junction, about 12 miles from the car.", "Continue past U.S. Cabin Camp, cross the Chilliwack River by the cable car, and keep down the valley to Indian Creek Camp, about 14 miles from the car. It is the last open camp before Bear Creek, and the park allows no camping beside the trail outside its camps; U.S. Cabin, about 10 miles in, is the shorter first day.");
    d1.miles = 14; d1.hours = 9; d1.lossFt = 2800;
    d1.schedule = d1.schedule.map(s => s.label === "Camp near Brush Creek" ? { ...s, time: "+9 hr total", label: "Indian Creek Camp", detail: "About 14 miles in, on the Chilliwack River Trail." } : s);
    d2.title = "Indian Creek to the high camp";
    swap(d2, "note", "Follow the Chilliwack River Trail about 5 more miles down-valley to the Bear Creek confluence (the camp there is closed).", "Follow the Chilliwack River Trail about 2.5 more miles down-valley to the Bear Creek confluence (the camp there is closed).");
    d2.miles = 7; d2.hours = 9; d2.lossFt = 300;
    d2.schedule = d2.schedule.map(s => s.label === "Leave Brush Creek" ? { ...s, label: "Leave Indian Creek" } : s.label === "Bear Creek confluence" ? { ...s, time: "+1.5 hr" } : s.label === "Arrive high camp" ? { ...s, time: "+9 hr total" } : s);
    d4.title = "High camp to Indian Creek";
    swap(d4, "note", "walk back up the Chilliwack River Trail to camp near Brush Creek (or push on toward U.S. Cabin or Copper Creek camp to shorten the last day).", "walk back up the Chilliwack River Trail to Indian Creek Camp (or push on to U.S. Cabin or Copper Creek Camp to shorten the last day).");
    d4.miles = 7; d4.hours = 7; d4.gainFt = 300;
    d5.miles = 14; d5.hours = 8; d5.gainFt = 2700;
  },
  wa_direct_north_buttress(it) {
    const d1 = day(it, 1), d5 = day(it, 5);
    d1.title = "Hannegan Pass to Indian Creek";
    d1.objective = "Camp at Indian Creek on the Chilliwack River Trail";
    swap(d1, "note", "to camp near Brush Creek, since the Bear Creek camp is closed.", "to Indian Creek Camp, about 14 miles in and the last open camp before Bear Creek, whose own camp is closed. The park allows no camping beside the trail outside its camps; U.S. Cabin, about 10 miles in, is the shorter first day.");
    d1.hours = 9;
    day(it, 2).hours = 6;
    swap(d5, "note", "Break camp and start the roughly 21-mile hike back out over Hannegan Pass.", "Break camp, drop to the Bear Creek ford and start the roughly 21-mile hike back out, stopping at Indian Creek Camp or, with time in hand, U.S. Cabin or Copper Creek.");
    d5.objective = "Reach a Chilliwack River Trail camp";
  },
  wa_castle_in_the_sky(it) {
    const d2 = day(it, 2), d3 = day(it, 3);
    d2.title = "Cross the Impasse, climb the route, return to the bivy";
    d2.objective = "Climb Castle in the Sky and get back to the Easy Peak bivy";
    swap(d2, "note", "to the base of the south buttress, about 45 minutes from a high camp.", "to the base of the south buttress. Leave the bivy set up and go light.");
    swap(d2, "note", "rather than rappelling the route.", "rather than rappelling the route, then back along Easy Ridge to the bivy. A party that carries its camp to Perfect Pass on day one starts about 45 minutes from the climb.");
    swap(it, "totalNote", "cross the Imperfect Impasse to Perfect Pass and climb the 12-pitch route on day two, then descend and hike out on day three.", "cross the Imperfect Impasse to Perfect Pass, climb the 12-pitch route and return to the bivy on day two, then hike out on day three.");
    swap(d3, "note", "Descend and hike all the way back out to Hannegan Trailhead.", "Pack up the bivy, descend Easy Ridge and hike all the way back out to Hannegan Trailhead.");
  },
  wa_mount_ferry_standard(it) {
    const d5 = day(it, 5);
    d5.miles = 16; d5.hours = 7.5;
    d5.objective = "Hike out by the North Fork Quinault trail";
    swap(d5, "note", "An easy, well-graded final day of maintained trail descending along the river to the trailhead, closing the loop/traverse.", "A long final day of maintained, well-graded trail down the North Fork Quinault, about 16 miles from Low Divide to the trailhead. A party short on daylight breaks it with a night at one of the river camps.");
    swap(it, "totalNote", "~44-mile", "~55-mile");
  },
  wa_phantom_peak_south_route(it) {
    const d1 = day(it, 1), d4 = day(it, 4);
    d1.objective = "Reach Whatcom Camp, just below Whatcom Pass";
    swap(d1, "note", "Whatcom Camp and Graybeal Camp below the pass are closed after fire damage, so the first night goes in a cross-country zone above the pass, such as Tapto Lakes; confirm current status with the park before the trip.", "Camp at Whatcom Camp, the last trail camp below the pass. Graybeal Camp, lower on Brush Creek, is closed after fire damage; confirm current status with the park before the trip.");
    swap(d4, "note", "back down to a cross-country camp above Whatcom Pass.", "back down to Whatcom Camp below the pass.");
  },
};

async function live(id) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id,itinerary&id=eq.${encodeURIComponent(id)}`, { headers: headers(requireServiceKey()) });
  if (!res.ok) throw new Error(`GET ${id} -> ${res.status}`);
  return (await res.json())[0];
}
const canon = v => Array.isArray(v) ? v.map(canon) : (v && typeof v === "object") ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const rollback = [], done = [];
for (const [id, fix] of Object.entries(FIXES)) {
  const row = await live(id);
  if (!row || !row.itinerary) throw new Error(`${id}: no plan`);
  const next = JSON.parse(JSON.stringify(row.itinerary));
  fix(next);
  const errs = itineraryShapeErrors(next, { complete: true });
  if (errs.length) throw new Error(`${id}: ${errs.join("; ")}`);
  console.log(`${id}: ${next.days.map(d => `D${d.n} ${d.title} ${d.miles ?? "-"}mi ${d.hours}h`).join(" | ")}`);
  if (WRITE) {
    rollback.push({ id, itinerary: row.itinerary });
    writeFileSync("records/undo/fix-trip-plan-camps-2026-12-25.json", JSON.stringify(rollback));
    await patchRow("routes", id, { itinerary: next });
    done.push([id, next]);
  }
  await new Promise(r => setTimeout(r, 1000));
}
let bad = 0;
for (const [id, want] of done) {
  const row = await live(id);
  if (JSON.stringify(canon(row.itinerary)) !== JSON.stringify(canon(want))) { bad++; console.log(`  NOT LANDED ${id}`); }
}
console.log(WRITE ? `wrote ${done.length}, re-read ${done.length - bad}/${done.length}` : "preview only (--write to apply)");
if (bad) process.exit(1);
