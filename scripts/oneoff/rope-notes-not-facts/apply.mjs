// Clear three rope notes that state no rope fact about their route (changes.json, exact before -> null): each says no
// route-specific report was found and infers from the class. ROPEWORK now prints a stored note where it used to say
// "No ropework notes yet" (audit, 2026-12-25), so these would have printed research talk. --apply writes; default is a dry run.
// Compare-and-swap on the exact old text at each path; one PATCH per route carrying only the columns that change; re-read.
import fs from "fs";
import { patchRow, requireServiceKey, selectAll } from "../../lib/supabase-env.mjs";

const APPLY = process.argv.includes("--apply");
if (APPLY) requireServiceKey();
const changes = JSON.parse(fs.readFileSync(new URL("changes.json", import.meta.url), "utf8"));
const byRoute = new Map();
for (const c of changes) byRoute.set(c.route, [...(byRoute.get(c.route) || []), c]);
const cols = [...new Set(changes.map((c) => c.path[0]))];
const ids = [...byRoute.keys()];
const read = () => selectAll("routes", "id," + cols.join(","), `id=in.(${ids.join(",")})`, { pageSize: 100 });
const at = (row, p) => p.reduce((o, k) => (o == null ? undefined : o[k]), row);

let ready = 0, done = 0, moved = 0;
const patches = [];
for (const row of await read()) {
  const body = {};
  for (const c of byRoute.get(row.id)) {
    const v = at(row, c.path);
    if (v === c.after) { done++; continue; }
    if (v !== c.before) { moved++; console.log("MOVED", row.id, c.path.join(".")); continue; }
    const [col, ...rest] = c.path;
    if (!rest.length) body[col] = c.after;
    else { body[col] ??= structuredClone(row[col]); const leaf = rest.pop(); at(body[col], rest)[leaf] = c.after; }
    ready++;
  }
  if (Object.keys(body).length) patches.push([row.id, body]);
}
console.log(`${changes.length} values on ${ids.length} routes: ${ready} to write, ${done} already written, ${moved} changed since`);
if (APPLY) {
  for (const [id, body] of patches) await patchRow("routes", id, body);
  const live = new Map((await read()).map((r) => [r.id, r]));
  const bad = changes.filter((c) => at(live.get(c.route), c.path) !== c.after);
  console.log(`re-read: ${changes.length - bad.length} of ${changes.length} hold the new text`);
  for (const c of bad) console.log("NOT LANDED", c.route, c.path.join("."));
  if (bad.length) process.exitCode = 1;
}
