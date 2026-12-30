// What the System map's colours mean, worked out ONCE: the Review desk draws from it (review/SystemMapSection.jsx)
// and the agent team's manager decides from it (scripts/system-watch.mjs), so the chart and the team cannot
// disagree about what is broken. Pure: no database, no clock of its own (the caller passes `now`).
//
//   map        what scripts/build-system-map.mjs reads off the code: parts and the lines between them ("a needs b")
//   incidents  rows of system_incidents (0694)
//   checks     rows of system_checks: the latest answer of each test
//   team       the one row of system_team (heartbeat, paused)
//
// A part is one of:
//   ok       nothing wrong
//   bad      one of its own tests is failing and no incident is open for it yet
//   fixing   a problem STARTED here and the team is on it
//   wait     a problem started here and its fix waits for the owner
//   hit      nothing wrong with it, but something it needs is broken ("affected")
//   (a part whose only open problems are FINDINGS is drawn as wait or fixing, but counts as working and affects nothing)
//   fixed    a problem here was fixed in the last day

/** How old the manager's last run may be before the chart says it does not know. */
export const STALE_MIN = 20;
const DAY = 864e5;

/** @param {{parts: any[], edges: any[]}} map */
export function graphOf(map) {
  /** @type {Record<string, any>} */ const byId = {};
  /** @type {Record<string, string[]>} */ const needs = {};
  /** @type {Record<string, string[]>} */ const users = {};
  for (const p of map.parts) byId[p.id] = p;
  const add = (a, b) => { if (!byId[a] || !byId[b] || a === b || (needs[a] || []).includes(b)) return; (needs[a] = needs[a] || []).push(b); (users[b] = users[b] || []).push(a); };
  for (const [a, b] of map.edges) add(a, b);
  return { byId, needs, users };
}

/** Everything reachable from `start` along `adj`, not counting `start`. @returns {Record<string, true>} */
export function reach(start, adj) {
  /** @type {Record<string, true>} */ const seen = {};
  const todo = [start];
  while (todo.length) { const k = todo.pop(); for (const x of adj[k] || []) if (!seen[x] && x !== start) { seen[x] = true; todo.push(x); } }
  return seen;
}

/** Still being worked: not fixed, not closed. */
export const isOpen = (i) => !i.resolved_at;
/** A FINDING: filed by reading the code (the reader, `system-incident.mjs found`), not by a failing test or a
 *  report from a phone. Nothing is measured broken. Told by its fingerprint, which both the desk and the manager read. */
export const isFinding = (i) => /^found:/.test((i && i.fingerprint) || "");
/** Was it seen by the Tester using the live app (`found … --seen`), rather than read in the code? The chart reads titles, not the evidence. */
export const foundByTesting = (i) => isFinding(i) && /^Found by testing: /.test((i && i.title) || "");
/** A finding NOBODY HAS CHECKED YET: a second reader looks at it before it is put to the owner. A finding is "noticed"
 *  only while that is so (once approved, it is never "noticed" again without a fix to correct). */
export const unconfirmed = (i) => isFinding(i) && i.state === "noticed" && !i.fix_url && !(i.attempts > 0);

/**
 * @param {any} map
 * @param {{ incidents?: any[], checks?: any[], team?: any }} data
 * @param {number} now
 */
export function healthOf(map, data, now) {
  const g = graphOf(map);
  const incidents = (data.incidents || []).filter((i) => g.byId[i.part] && !unconfirmed(i));   // one reader's claim marks nothing on the chart
  const checks = (data.checks || []).filter((c) => g.byId[c.part]);
  /** @type {Record<string, any[]>} */ const openBy = {}, fixedBy = {}, failing = {}, passing = {};
  for (const i of incidents) {
    if (isOpen(i)) (openBy[i.part] = openBy[i.part] || []).push(i);
    else if (i.state === "fixed" && now - Date.parse(i.resolved_at) < DAY) (fixedBy[i.part] = fixedBy[i.part] || []).push(i);
  }
  for (const c of checks) ((c.ok === false ? failing : passing)[c.part] = (c.ok === false ? failing : passing)[c.part] || []).push(c);
  // A finding does not make its part a place where a problem STARTED: nothing there is measured broken, so nothing
  // that needs the part is "affected" by it and the part still counts as working. It only shows that it waits.
  const measured = (id) => (openBy[id] || []).some((i) => !isFinding(i));
  const roots = new Set([...Object.keys(openBy).filter(measured), ...Object.keys(failing)]);
  const hit = new Set();
  for (const r of roots) for (const u of Object.keys(reach(r, g.users))) if (!roots.has(u)) hit.add(u);
  /** @type {Record<string, { state: string, open: any[], fixed: any[], failing: any[], passing: any[] }>} */ const status = {};
  for (const p of map.parts) {
    const open = openBy[p.id] || [];
    const state = open.length ? (open.some((i) => i.state === "waiting_owner") ? "wait" : "fixing")
      : failing[p.id] ? "bad" : hit.has(p.id) ? "hit" : fixedBy[p.id] ? "fixed" : "ok";
    // found: every open problem here is a finding, no test of its own fails, and nothing it needs is broken
    const found = open.length > 0 && !measured(p.id) && !failing[p.id] && !hit.has(p.id);
    status[p.id] = { state, found, open, fixed: fixedBy[p.id] || [], failing: failing[p.id] || [], passing: passing[p.id] || [] };
  }
  const beat = data.team && data.team.heartbeat_at ? Date.parse(data.team.heartbeat_at) : null;
  const stale = beat == null ? "never" : now - beat > STALE_MIN * 60000 ? "stale" : null;
  const broken = map.parts.filter((p) => ["bad", "fixing", "wait", "hit"].includes(status[p.id].state) && !status[p.id].found).length;
  return { graph: g, status, roots: [...roots], hit: [...hit], stale, beat, working: map.parts.length - broken, total: map.parts.length };
}

/** Which part a report from a climber's device belongs to: the read it names, else the screen it happened on. */
export function partOfError(map, e) {
  if (e.kind === "read" && e.op && map.queryKeys[e.op]) return map.queryKeys[e.op];
  const s = e.screen || "";
  return map.screenKeys[s] || (s.startsWith("route:") ? map.screenKeys.route : null) || null;
}

/** Reports of the last day, counted per part. @returns {Record<string, { crashes: number, reads: number, saves: number, last: string }>} */
export function errorsByPart(map, errors) {
  /** @type {Record<string, { crashes: number, reads: number, saves: number, last: string }>} */ const out = {};
  for (const e of errors || []) {
    const id = partOfError(map, e);
    if (!id) continue;
    const o = (out[id] = out[id] || { crashes: 0, reads: 0, saves: 0, last: "" });
    if (e.kind === "read") o.reads++; else if (e.kind === "save") o.saves++; else o.crashes++;
    if (!o.last || e.created_at > o.last) o.last = e.created_at;
  }
  return out;
}

/** The steps a fix goes through, in the order the chart draws them. `waiting_owner` appears only when a fix waits. */
export const STEPS = [
  ["noticed", "Noticed"], ["confirmed", "Checked twice"], ["cause_found", "Cause found"], ["fix_written", "Fix written"], ["reviewed", "Reviewed"],
  ["approved", "You approved"], ["checks", "Checks"], ["live", "Live"], ["fixed", "Confirmed fixed"],
];

/** One incident's steps for the chart: each done step with its time, the one in progress, and what is left. */
export function stepsOf(incident) {
  /** @type {Record<string, { at: string, note?: string }>} */ const done = {};
  // a second attempt starts the steps again: only what happened since the last "retry" counts, and "noticed" always does
  const all = (incident.steps || []).filter((s) => s && s.step), cut = all.map((s) => s.step).lastIndexOf("retry");
  for (const s of cut < 0 ? all : all.slice(cut + 1)) done[s.step] = s;
  const first = all.find((s) => s.step === "noticed"); if (first) done.noticed = first;
  const waiting = incident.state === "waiting_owner";
  const out = [];
  let reachedNow = false;
  for (const [k, label] of STEPS) {
    if (k === "approved" && !done.approved && !waiting) continue;
    if (k === "confirmed" && !done.confirmed && !unconfirmed(incident)) continue;   // only a finding is checked by a second reader
    if (done[k]) { out.push({ k, label, state: "done", at: done[k].at, note: done[k].note || "" }); continue; }
    if (waiting) { out.push(k === "approved" ? { k, label: "Your approval", state: "wait", at: null, note: "" } : { k, label, state: "todo", at: null, note: "" }); continue; }
    if (!isOpen(incident)) continue;   // settled: what never happened is not "next"
    if (!reachedNow) { reachedNow = true; out.push({ k, label, state: "now", at: null, note: "" }); }
    else out.push({ k, label, state: "todo", at: null, note: "" });
  }
  return out;
}
