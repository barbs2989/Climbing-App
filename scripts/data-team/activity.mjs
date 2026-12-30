// THE ACTIVITY LOG behind the Review desk's Data team tab (review.html#datateam, table data_team_activity, 0695).
//
// Every step a batch finishes writes one row: which batch, which step, where, how it went and the counts. A row is
// first appended to a local file (so nothing is lost when the table is not there yet, or the database is slow) and
// then sent with the service key; `sync` sends whatever is still unsent. Counts only: no page text, no URLs.
import fs from "node:fs";
import path from "node:path";
import { SUPABASE_URL, headers, requireServiceKey } from "../lib/supabase-env.mjs";
import { dir } from "./batch.mjs";
import { withLock } from "./lock.mjs";

const file = () => path.join(dir("state"), "activity.jsonl");
const read = () => (fs.existsSync(file()) ? fs.readFileSync(file(), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const write = (rows) => fs.writeFileSync(file(), rows.map((r) => JSON.stringify(r)).join("\n") + (rows.length ? "\n" : ""));

export const KINDS = ["stage", "scoreboard", "lesson"];
export const STATUSES = ["ok", "preview", "parked", "failed"];

/** A row for one finished step. `counts` is a flat object of numbers the dashboard adds up. */
export function stageRow(b, stage, status, counts, note) {
  const t = (b.targets || []).find((x) => x.kind === "route") || (b.targets || [])[0] || {};
  return { kind: "stage", at: new Date().toISOString(), batch: b.id, line: b.line, stage, status, state: b.state || t.state || null, discipline: b.discipline || t.discipline || null, counts: counts || {}, note: note ? String(note).slice(0, 600) : null };
}

async function send(row) {
  const { sent: _s, ...body } = row;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/data_team_activity`, { method: "POST", headers: headers(requireServiceKey(), { "Content-Type": "application/json", Prefer: "return=minimal" }), body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  if (res.ok) return { ok: true };
  const text = await res.text();
  return { ok: false, missing: res.status === 404 || /PGRST205|does not exist|Could not find the table/.test(text), why: `${res.status} ${text.slice(0, 160)}` };
}

/** Append a row locally, then try to send it. Never throws: the batch does not fail because the log could not be sent. */
export async function logActivity(row, { online = true } = {}) {
  const rows = withLock("activity", () => { const all = read(); all.push({ ...row, sent: false }); write(all); return all; });
  return online ? syncActivity() : { sent: 0, waiting: rows.filter((r) => !r.sent).length };
}

/** Send every unsent row, oldest first, a second apart. Stops at the first refusal. */
export const syncActivity = () => withLock("activity", sendWaiting);
async function sendWaiting() {
  const rows = read();
  let sent = 0, why = null;
  for (const r of rows) {
    if (r.sent) continue;
    let res;
    try { res = await send(r); } catch (e) { res = { ok: false, why: e.message }; }
    if (!res.ok) { why = res.missing ? "the data_team_activity table is not there yet (migration 0695 applies when its PR merges)" : res.why; break; }
    r.sent = true; sent++;
    await new Promise((s) => setTimeout(s, 1000));
  }
  write(rows);
  return { sent, waiting: rows.filter((r) => !r.sent).length, why };
}
