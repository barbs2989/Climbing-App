// One-off (2026-12-17): wa_clean_break stored pitches 13 -> 15. Mountain Project and Steph Abegg's report both say 15 pitches.
import { writeFileSync } from "node:fs";
import { requireServiceKey, SUPABASE_URL, headers, patchRow } from "./lib/supabase-env.mjs";
const k = requireServiceKey();
const get = async () => (await (await fetch(`${SUPABASE_URL}/rest/v1/routes?id=eq.wa_clean_break&select=id,pitches`, { headers: headers(k) })).json())[0];
const before = await get();
writeFileSync("audits/pitch-beta-2026-10-25/hold-research/rollback-wa_clean_break.json", JSON.stringify(before, null, 1));
if (before.pitches !== 13) throw new Error("unexpected " + before.pitches);
await patchRow("routes", "wa_clean_break", { pitches: 15 });
console.log("after", await get());
