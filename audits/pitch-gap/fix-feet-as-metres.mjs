// 11 routes whose pitch lengths this job wrote in FEET as metres (lists b178-b181; found by feet-as-metres.mjs, each
// read against its text). Changes lengthM on the named pitches only, and only where the live value is still the wrong one.
// Usage (DB slot held): node audits/pitch-gap/fix-feet-as-metres.mjs [--apply]
import { runDataJob } from "../../scripts/lib/data-job.mjs";
import { requireServiceKey, selectAllIn } from "../../scripts/lib/supabase-env.mjs";
const WRONG = {
  nv_ten_minute_shift: { 1: 80, 2: 80, 3: 50, 4: 70, 5: 70 }, nv_the_gobbler: { 1: 100, 2: 90, 3: 80 },
  nv_texanephrine: { 1: 120, 2: 120, 3: 120, 4: 160, 5: 160, 6: 90, 7: 120, 8: 80, 9: 80, 10: 120, 11: 160, 12: 140, 13: 150 },
  nv_mustang_cracks: { 1: 90, 2: 90, 3: 80, 4: 70 }, nv_requiem_for_a_tadpole: { 1: 120, 2: 120, 5: 125 },
  nv_the_nightcrawler: { 1: 150, 4: 80, 5: 80 }, nv_the_regatta: { 4: 90, 5: 100 }, nv_marijuana: { 2: 100 },
  nv_levitation_29: { 1: 100 }, nv_lone_star: { 1: 100, 12: 100, 18: 100 }, nv_sweet_thin: { 1: 100 },
};
const rows = await selectAllIn("routes", "id,name,area_id,pitch_detail", "id", Object.keys(WRONG), { key: requireServiceKey() });
const plan = [];
for (const r of rows) {
  let n = 0;
  const pd = (r.pitch_detail || []).map((p) => {
    const ft = WRONG[r.id][p.pitch];
    if (!ft || Number(p.lengthM) !== ft) return p;
    n++; return { ...p, lengthM: Math.round(ft * 0.3048) };
  });
  console.log(`${r.id}: ${n} of ${Object.keys(WRONG[r.id]).length} pitches  ${(r.pitch_detail || []).map((p) => p.lengthM ?? "-").join("/")} -> ${pd.map((p) => p.lengthM ?? "-").join("/")}`);
  if (n) plan.push({ id: r.id, expect: { name: r.name, area_id: r.area_id, pitch_detail: r.pitch_detail }, set: { pitch_detail: pd } });
}
await runDataJob({ job: "fix-pitch-feet-as-metres", plan });
