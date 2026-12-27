// Green Dihedral: list b127 copied "A single 50 m rope is enough" beside a 27 m (90 ft) rappel, which needs 54 m.
// Removes that sentence only; the 90 ft figure stays. Found while drafting d650; the other 430 tables were scanned.
// Usage (DB slot held): node audits/pitch-gap/fix-green-dihedral-rope.mjs [--apply]
import { runDataJob } from "../../scripts/lib/data-job.mjs";
import { requireServiceKey, selectAllIn } from "../../scripts/lib/supabase-env.mjs";
const BAD = " A single 50 m rope is enough.";
const rows = await selectAllIn("routes", "id,name,area_id,rappel_detail", "id", ["co_green_dihedral"], { key: requireServiceKey() });
const plan = rows.filter((r) => (r.rappel_detail || []).some((x) => (x.notes || "").includes(BAD))).map((r) => ({
  id: r.id, expect: { name: r.name, area_id: r.area_id, rappel_detail: r.rappel_detail },
  set: { rappel_detail: r.rappel_detail.map((x) => ({ ...x, notes: (x.notes || "").replace(BAD, "") })) },
}));
await runDataJob({ job: "fix-green-dihedral-rope", plan });
