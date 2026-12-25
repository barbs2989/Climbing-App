// One-off, 2026-12-25 (owner, 2026-12-24: "audit all fields for extra things that don't fit the section and see if it
// can move somewhere else"). Applies a plan built from the published state snapshot: [{table, col, from, to, ids}].
// A row changes only while it still holds `from`. Undo: the file it writes (same shape, ids that really changed).
//   node scripts/oneoff/apply-value-fields.mjs <plan.json> [--limit N] [--verify]
import fs from "node:fs";
import { SUPABASE_URL, requireServiceKey, headers } from "../lib/supabase-env.mjs";

const plan = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const arg = (n) => (process.argv.includes(n) ? Number(process.argv[process.argv.indexOf(n) + 1]) : null);
const limit = arg("--limit") ?? Infinity, verify = process.argv.includes("--verify");
const key = requireServiceKey();
const undoFile = "scripts/rollback-value-fields-2026-12-25.json";
const undo = fs.existsSync(undoFile) ? JSON.parse(fs.readFileSync(undoFile, "utf8")) : [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const quote = (s) => `"${String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const JSONB = new Set(["watch_out"]);
function holds(col, v) {
  if (v === null) return `${col}=is.null`;
  const t = JSONB.has(col) ? JSON.stringify(v) : Array.isArray(v) ? `{${v.map(quote).join(",")}}` : v;
  return `${col}=eq.${encodeURIComponent(t)}`;
}
async function call(g, ids, method, col, want, body) {
  const url = `${SUPABASE_URL}/rest/v1/${g.table}?select=id&id=in.(${ids.map((i) => encodeURIComponent(quote(i))).join(",")})&${holds(col, want)}`;
  const t = Date.now();
  const res = await fetch(url, { method, headers: headers(key, { "Content-Type": "application/json", Prefer: "return=representation" }), body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${res.status} ${text.slice(0, 300)}: STOPPED at ${g.table}.${col}`);
  const ms = Date.now() - t;
  if (ms > 8000) { console.log(`slow (${ms} ms), waiting a minute`); await sleep(60000); }
  return JSON.parse(text).map((r) => r.id);
}

let done = 0, asked = 0;
const missed = [];
for (const g of plan) {
  for (let i = 0; i < g.ids.length && asked < limit; i += 50) {
    const ids = g.ids.slice(i, i + Math.min(50, limit - asked));
    asked += ids.length;
    const got = verify ? await call(g, ids, "GET", g.col, g.to) : await call(g, ids, "PATCH", g.col, g.from, { [g.col]: g.to });
    if (!verify && got.length) { undo.push({ table: g.table, col: g.col, from: g.from, to: g.to, ids: got }); fs.writeFileSync(undoFile, JSON.stringify(undo)); }
    done += got.length;
    missed.push(...ids.filter((x) => !got.includes(x)).map((x) => `${g.col} ${x}`));
    await sleep(verify ? 100 : 400);
  }
  if (asked >= limit) break;
}
console.log(`${verify ? "holding the new value" : "changed"}: ${done} of ${asked}; not matched ${missed.length}`);
missed.slice(0, 60).forEach((m) => console.log("  " + m));
