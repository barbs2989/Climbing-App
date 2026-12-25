// EXPORT MY DATA (privacy audit, 2026-12-25): a copy of what the account holds, downloaded at once as one JSON
// file. It was a request form, and nobody was ever shown the requests.
//
// Every read runs as the climber, under the same row policies as the app, so the file can only hold what they may
// already read. ONE FAILED READ FAILS THE EXPORT: a file missing its climb logs looks exactly like a climber who
// never logged one.
import { supabase } from "./supabase.js";
import { EXPORT_TABLES, EXPORT_FUNCTIONS } from "./dataExportTables.js";

const PAGE = 500;
// A chat photo is stored inside its message, so a page of messages can be hundreds of times a page of anything else.
const SMALL_PAGE = { messages: 50, crews_messages: 50, climb_logs: 100 };

async function readAll([table, owner, sort, cols], uid, email) {
  const byEmail = owner[0] === "climber_email";
  if (byEmail && !email) return [];
  const size = SMALL_PAGE[table] || PAGE, rows = [];
  for (let from = 0; ; from += size) {
    let q = supabase.from(table).select(cols || "*");
    q = owner.length === 1 ? q.eq(owner[0], byEmail ? email : uid) : q.or(owner.map((c) => c + ".eq." + uid).join(","));
    for (const c of sort) q = q.order(c, { ascending: true });
    const { data, error } = await q.range(from, from + size - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < size) return rows;
  }
}

export async function buildMyDataExport(uid, email) {
  if (!supabase || !uid) throw new Error("Sign in to download your data.");
  const { data: profile, error } = await supabase.rpc("my_profile").single();
  if (error) throw error;
  const tables = {};
  let next = 0;
  // Four at a time: quick for the climber, and never sixty reads at once on the database.
  const worker = async () => { while (next < EXPORT_TABLES.length) { const t = EXPORT_TABLES[next++]; tables[t[0]] = await readAll(t, uid, email); } };
  await Promise.all([worker(), worker(), worker(), worker()]);
  for (const [as, fn, arg] of EXPORT_FUNCTIONS) {
    const { data, error: e } = await supabase.rpc(fn, arg ? { [arg]: uid } : undefined);
    if (e) throw e;
    tables[as] = data || [];
  }
  const out = { about: "Your ClimbMatch data. Photos and videos are listed by address or file name, not included.", exported_at: new Date().toISOString(), account: { id: uid, email: email || null }, profile };
  for (const t of Object.keys(tables).sort()) if (tables[t].length) out[t] = tables[t];
  return out;
}

export async function downloadMyData(uid, email) {
  const out = await buildMyDataExport(uid, email);
  const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = "climbmatch-my-data-" + out.exported_at.slice(0, 10) + ".json";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
