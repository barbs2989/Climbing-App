// count-0613-unwritten-approvals.mjs — READ-ONLY. How many approved route field edits (the latest approved edit per
// route and field) hold a value their routes column does not, by the conversion 0613's _route_field_to_column applies?
// That is the backlog a backfill (apply_approved_route_field per route and field) would write. Writes nothing.
// Service key (contributions is private to reviewers since 0530). Run under the dbslot gate:
//   node scripts/oneoff/count-0613-unwritten-approvals.mjs [--json]
import "../lib/load-env.mjs";
import { selectAll, requireServiceKey, SUPABASE_URL, headers } from "../lib/supabase-env.mjs";

const key = requireServiceKey();
const TEXT = ["name","fa","ffa","fwa","rock","aspect","season","protRating","aidGrade","ropeType","ropeNote","ascender","landing","startType","location","anchor","fixedGear","rockQuality","wet","crux","rockGrade","iceGrade","face","alpineGrade","commit","rap","rappelCountNote","outingShape","permit","comms","approach","descentText","overview","beta","bestSeason","sun","glacierTravel","snowInSeason","snowFreeFrom"];
const NUM = ["pitchCount","angle","pads","bolts","alpineDraws","highPointFt","length","gain","loss","dist"];
const COMMA = ["haz","objHaz","altNames"], LINES = ["whatToBring","watchOut","proTips"];
const WRITTEN = new Set([...TEXT, ...NUM, ...COMMA, ...LINES, "extraFacts"]);
const SKIP = Symbol("skip");
const jnum = (v) => typeof v === "number" ? v : (typeof v === "string" && /^-?[0-9]+(\.[0-9]+)?$/.test(v.trim()) ? +v.trim() : null);
// The JS twin of _route_field_to_column; SKIP = not written.
function toColumn(f, raw) {
  if (raw === undefined) return SKIP;
  if (TEXT.includes(f)) {
    if (raw !== null && typeof raw !== "string") return SKIP;
    const t = (raw || "").trim();
    if (!t) return f === "name" ? SKIP : null;
    return t;
  }
  if (NUM.includes(f)) {
    if (raw === null || (typeof raw === "string" && !raw.trim())) return null;
    const n = jnum(raw); if (n == null) return SKIP;
    if (f === "length") return Math.round(n * 0.3048);
    if (f === "gain" || f === "loss") return Math.round(n * 3.28084);
    if (f === "dist") return Math.round(n * 1000) / 1000;
    return Math.round(n);
  }
  if (COMMA.includes(f) || LINES.includes(f)) {
    let arr;
    if (Array.isArray(raw)) { if (raw.some((x) => typeof x !== "string")) return SKIP; arr = COMMA.includes(f) ? raw.map((x) => x.trim()).filter(Boolean) : raw; }
    else if (raw === null || typeof raw === "string") {
      const s = raw || "";
      arr = COMMA.includes(f) ? s.split(/,\s*/).map((x) => x.trim()).filter(Boolean)
        : s.split(/\n+/).map((x) => x.trim()).filter((x) => f === "proTips" ? x : x.replace(/[;,.\s—–-]/g, "").length);
    } else return SKIP;
    return arr.length ? arr : null;
  }
  if (f === "extraFacts") {
    if (Array.isArray(raw)) return raw.length ? raw : null;
    if (raw !== null && typeof raw !== "string") return SKIP;
    const arr = String(raw || "").split(/\n+/).map((s) => { const i = s.indexOf(":"); return i < 0 ? null : { label: s.slice(0, i).trim().slice(0, 60), value: s.slice(i + 1).trim().slice(0, 300) }; })
      .filter((x) => x && x.label && x.value).slice(0, 20);
    return arr.length ? arr : null;
  }
  return SKIP;
}
const norm = (v) => v == null ? "null" : JSON.stringify(typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) ? +v : v);

const fieldsRes = await fetch(`${SUPABASE_URL}/rest/v1/contribution_fields?select=form_key,column_name`, { headers: headers(key) });
const COL = Object.fromEntries((await fieldsRes.json()).map((r) => [r.form_key, r.column_name]));
const rows = await selectAll("contributions", "id,route_id,field,value,applied_value,reviewed_at,created_at",
  "kind=eq.field&status=eq.approved&route_id=not.is.null", { key, pageSize: 1000 });
const latest = new Map();
for (const r of rows) {
  const k = r.route_id + "\u0000" + r.field, cur = latest.get(k);
  const later = !cur || (r.reviewed_at || "") > (cur.reviewed_at || "") || ((r.reviewed_at || "") === (cur.reviewed_at || "") && r.created_at > cur.created_at);
  if (later) latest.set(k, r);
}
const ids = [...new Set([...latest.values()].map((r) => r.route_id))];
const cols = [...new Set(["id", "discipline", "grade", ...Object.values(COL).filter(Boolean)])];
const routes = {};
for (let i = 0; i < ids.length; i += 100) {
  const chunk = ids.slice(i, i + 100);
  const res = await fetch(`${SUPABASE_URL}/rest/v1/routes?select=${cols.join(",")}&id=in.(${chunk.map((x) => '"' + x.replace(/"/g, '\\"') + '"').join(",")})`, { headers: headers(key) });
  if (!res.ok) throw new Error(`routes read -> ${res.status} ${(await res.text()).slice(0, 200)}`);
  for (const r of await res.json()) routes[r.id] = r;
  await new Promise((s) => setTimeout(s, 250));
}
const out = { approvedRows: rows.length, latestPairs: latest.size, written: 0, differ: 0, unwritable: 0, overlayOnly: 0, byField: {}, gradeAlpineMtnDiffer: 0, gradeOtherDiffer: 0, missingRoute: 0 };
for (const r of latest.values()) {
  const row = routes[r.route_id]; if (!row) { out.missingRoute++; continue; }
  const raw = r.applied_value != null ? r.applied_value : r.value;
  if (r.field === "grade") {
    const g = typeof raw === "string" ? raw.trim() : null;
    if (g && g !== row.grade) { if (["alpine", "mountaineering"].includes(row.discipline)) out.gradeAlpineMtnDiffer++; else out.gradeOtherDiffer++; }
    continue;
  }
  if (!WRITTEN.has(r.field)) { out.overlayOnly++; continue; }
  out.written++;
  const v = toColumn(r.field, raw);
  if (v === SKIP) { out.unwritable++; continue; }
  if (norm(v) !== norm(row[COL[r.field]])) { out.differ++; out.byField[r.field] = (out.byField[r.field] || 0) + 1; }
}
console.log(JSON.stringify(out, null, 2));
