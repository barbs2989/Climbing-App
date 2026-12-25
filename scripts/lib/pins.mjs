// The ONE check a changed pin list (`routes.waypoints`) goes through before a job may save it.
//
// The Ptarmigan Traverse lost its Cascade Pass pin to a small script that never compared the list before
// and after. So: no pin on the list twice, and none dropped unless the plan names it.

const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
const label = (p) => String((p && p.name) || (p && p.type) || "unnamed pin").trim();
const spot = (p) => (Number.isFinite(p && p.lat) && Number.isFinite(p && p.lng) ? `${p.lat.toFixed(5)},${p.lng.toFixed(5)}` : null);
const same = (p) => `${norm(p.type)}|${norm(p.name)}|${spot(p)}`;

/**
 * Every reason `after` may not replace `before`, as short sentences; [] when it may.
 * `opts.drop`: names of pins the plan means to remove. A pin that was renamed OR moved (not both) still counts as kept.
 * A pin already stored twice is not this change's fault, so only a NEW second copy is refused.
 */
export function pinErrors(before, after, opts) {
  const was = Array.isArray(before) ? before : [], now = after == null ? [] : after;
  if (!Array.isArray(now)) return ["the pin list is not a list"];
  const out = [];
  now.forEach((p, i) => {
    if (!p || typeof p !== "object" || Array.isArray(p)) out.push(`pin ${i + 1} is not a pin`);
    else for (const k of ["lat", "lng"]) if (p[k] != null && !(Number.isFinite(p[k]) && Math.abs(p[k]) <= (k === "lat" ? 90 : 180))) out.push(`${label(p)}: ${k} ${JSON.stringify(p[k])} is not a coordinate`);
  });
  if (out.length) return out;
  const count = (list) => { const m = new Map(); for (const p of list) m.set(same(p), (m.get(same(p)) || 0) + 1); return m; };
  const had = count(was);
  for (const [k, n] of count(now)) if (n > 1 && n > (had.get(k) || 0)) out.push(`${label(now.find((p) => same(p) === k))} is on the list ${n} times`);

  // match each old pin to one new pin: exactly, then by name, then by place
  const left = new Set(now), missing = new Set(was);
  for (const test of [(a, b) => same(a) === same(b), (a, b) => norm(a.name) && norm(a.name) === norm(b.name), (a, b) => spot(a) && spot(a) === spot(b)])
    for (const a of [...missing]) for (const b of left) if (test(a, b)) { left.delete(b); missing.delete(a); break; }
  const may = ((opts && opts.drop) || []).map(norm);
  for (const p of missing) {
    const i = may.indexOf(norm(label(p)));
    if (i >= 0) may.splice(i, 1); else out.push(`${label(p)} would be dropped, and the plan does not say so`);
  }
  for (const n of may) out.push(`the plan drops "${n}", but no pin of that name goes`);
  return out;
}
