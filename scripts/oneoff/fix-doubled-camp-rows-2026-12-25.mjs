// CAMPS LISTED TWICE ON ONE ROUTE, found by audit:log-camp-choices (2026-12-25, owner note: do the
// log form's "Where did you camp?" choices match each route's camps?). The log form's chips are the
// route's CAMPING & BIVY list, so a place stored under two names is two chips for one camp.
//
//   node scripts/oneoff/fix-doubled-camp-rows-2026-12-25.mjs            preview
//   node scripts/oneoff/fix-doubled-camp-rows-2026-12-25.mjs --apply    write (runDataJob: undo file, re-read)
//
// DROP  a bare row (a name and a night, no description) that is a second name for a described camp
//       at the same height on the same route. Its pin then lends the described camp its distance.
// HIDE  the same, where the two names share too few words for the pin to merge by itself.
// UNSTUB a `role:"hidden"` stub left behind under a name the list now carries as a real row: the stub
//       says "not a row of its own" and the row says the opposite. Nothing on screen changes.
import { selectAll, requireServiceKey } from "../lib/supabase-env.mjs";
import { runDataJob } from "../lib/data-job.mjs";

const lc = (v) => String(v == null ? "" : v).trim().toLowerCase();
const FIX = {
  wa_colchuck_peak_northeast_couloir: { name: "Northeast Couloir", drop: ["Colchuck Lake"], keep: "Colchuck Lake designated campsites" },
  wa_mount_steel_standard: { name: "Standard Scramble (Marmot Lake / Duckabush approach)", drop: ["Upper Duckabush Camp"], keep: "Upper Duckabush junction camp — the link between First Divide and the Duckabush head" },
  wa_northwest_arete: { name: "Northwest Arete", hide: ["Lower basin below Argonaut's north face"], keep: "Argonaut north basin bivies, below the Colchuck-Argonaut col" },
  wa_buckner_mountain_north_face: { name: "North Face", unstub: ["Sahale Glacier Camp"] },
  wa_lizard_mountain_south_route: { name: "South Route", unstub: ["Kool-Aid Lake", "Yang Yang Lakes"] },
  wa_wolframite_mountain_scramble: { name: "Standard Scramble", unstub: ["Tungsten Mine Camp / Boundary Trail #533 junction"] },
};
requireServiceKey();
const ids = Object.keys(FIX);
const rows = await selectAll("routes", "id,name,area_id,bivy", `id=in.(${encodeURIComponent(ids.map((x) => `"${x}"`).join(","))})`, { pageSize: 100 });
if (rows.length !== ids.length) throw new Error(`read ${rows.length} of ${ids.length} routes`);
const plan = rows.map((r) => {
  const f = FIX[r.id];
  if (r.name !== f.name) throw new Error(`${r.id} is "${r.name}", not "${f.name}"`);
  let bivy = r.bivy.slice();
  const isStub = (b) => lc(b.role) === "hidden";
  if (f.keep && !bivy.some((b) => !isStub(b) && b.name === f.keep)) throw new Error(`${r.id}: the camp to keep is not listed`);
  for (const n of f.drop || []) {
    const hit = bivy.filter((b) => !isStub(b) && b.name === n);
    if (hit.length !== 1 || String(hit[0].notes || "").trim()) throw new Error(`${r.id}: "${n}" is not one bare row`);
    bivy = bivy.filter((b) => b !== hit[0]);
  }
  for (const n of f.hide || []) {
    const hit = bivy.filter((b) => !isStub(b) && b.name === n);
    if (hit.length !== 1 || String(hit[0].notes || "").trim() || bivy.some((b) => isStub(b) && b.name === n)) throw new Error(`${r.id}: "${n}" is not one bare row`);
    bivy = bivy.map((b) => (b === hit[0] ? { name: n, role: "hidden" } : b));
  }
  for (const n of f.unstub || []) {
    const stub = bivy.filter((b) => isStub(b) && b.name === n), real = bivy.filter((b) => !isStub(b) && b.name === n);
    if (stub.length !== 1 || real.length !== 1) throw new Error(`${r.id}: "${n}" is not one stub beside one row`);
    bivy = bivy.filter((b) => b !== stub[0]);
  }
  return { id: r.id, expect: { name: r.name, area_id: r.area_id }, set: { bivy } };
});
await runDataJob({ job: "fix-doubled-camp-rows-2026-12-25", plan });
