// Read-only: print every rope-bearing field of the routes whose name or area matches argv[2].
import { selectAll, requireServiceKey } from "../../lib/supabase-env.mjs";
const q = process.argv[2];
const COLS = "id,area_id,name,discipline,grade,pitches,length_m,rope_type,rope_length_m,rope_note,rappels,rappel_detail,rappel_count_note,gear,detailed_rack,what_to_bring,pro_tips,watch_out,descent,descent_text,overview,beta,description,bail,pitch_detail,partner_requirements,itinerary,rack,rack_items,assumed_gear,pro_needs,approach,extra_facts,seasonal_guidance";
const rows = await selectAll("routes", COLS, q, { key: requireServiceKey(), pageSize: 1000 });
for (const r of rows) {
  console.log("=====", r.id, "|", r.name, "|", r.area_id, "| rope_length_m", r.rope_length_m, "| type", r.rope_type);
  for (const [k, v] of Object.entries(r)) {
    if (v == null) continue;
    const s = typeof v === "string" ? v : JSON.stringify(v);
    const re = /[^.!?\n"]*\b(ropes?|\d{2}\s?-?\s?(m|meter|metre)s?\b)[^.!?\n"]*/gi;
    const hits = [...s.matchAll(re)].map((m) => m[0].trim()).filter((h) => /rope|rap/i.test(h));
    if (hits.length) console.log(`  [${k}]`, [...new Set(hits)].join("\n      | "));
  }
}
