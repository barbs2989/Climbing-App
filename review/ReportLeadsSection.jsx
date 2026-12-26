// FROM TRIP REPORTS (owner, 2026-12-25: "Is there any data or info that we can capture from trip reports that would
// feed into my admin page so that we can review and possibly add permanently to route sections?").
//
// A log already feeds its climb's page live (camps slept at, rappels, rack notes, hazards), and all of that fades with
// the report. This section lists what climbers reported that the page's own permanent sections do not hold at all:
// lib/reportLeads.js works each lead out, here in the owner's browser, from the reports every climber can read. Nothing
// here writes to a climb: the owner opens the climb, checks the fact, writes it into the page in our own words, and
// taps Done. Done and Ignore are remembered as review_worklist rows (audit "trip-reports", file_worklist_item, 0692),
// so they also show on the Worklist, where either can be reopened. A lead goes away by itself once the page has the fact.
import { useMemo, useState } from "react";
import { usePublicReportsForLeads, useReviewWorklist, fileWorklistItem, dbRouteToCamel } from "../lib/db";
import { tripRowToActivity } from "../lib/tripReportRow.js";
import { reportLeads } from "../lib/reportLeads.js";
import { C } from "../ClimbMatchCore";
import { safeHref } from "../lib/safeUrl.js";

const BASE = import.meta.env.BASE_URL;
const REPORT_LEADS_AUDIT = "trip-reports";
const KINDS = [["all", "Every kind"], ["camp", "Camps"], ["rappels", "Rappels"], ["plan", "Day-by-day plans"], ["gear", "Gear"], ["hazard", "Hazards"], ["writeup", "Missing approach or descent"]];

export default function ReportLeadsSection() {
  const q = usePublicReportsForLeads(true);
  const wl = useReviewWorklist(true, "all");
  const [kind, setKind] = useState("all");
  const [busy, setBusy] = useState(null), [msg, setMsg] = useState(null);
  const [notes, setNotes] = useState({});
  const leads = useMemo(() => {
    if (!q.data) return [];
    const by = new Map();
    q.data.logs.forEach((l) => { if (l.route_id && q.data.routes[l.route_id]) by.set(l.route_id, (by.get(l.route_id) || []).concat([l])); });
    const out = [];
    by.forEach((rows, id) => {
      const route = dbRouteToCamel(q.data.routes[id]);
      reportLeads(route, rows.map((r) => tripRowToActivity(r, null))).forEach((ld) => out.push({ ...ld, routeId: id, itemKey: id + ":" + ld.key, kind: ld.key.split(":")[0], reports: rows.length }));
    });
    return out.sort((a, b) => b.reports - a.reports || a.title.localeCompare(b.title));
  }, [q.data]);
  // what the owner already settled: a lead with a done or ignored row is not asked again
  const settled = useMemo(() => new Set((wl.data || []).filter((r) => r.audit === REPORT_LEADS_AUDIT && r.status !== "open").map((r) => r.item_key)), [wl.data]);
  const shown = leads.filter((l) => !settled.has(l.itemKey) && (kind === "all" || l.kind === kind));
  const unread = q.data ? q.data.routeCount - Object.keys(q.data.routes).length : 0;
  const settle = async (l, status) => {
    setBusy(l.itemKey); setMsg(null);
    try {
      await fileWorklistItem({ audit: REPORT_LEADS_AUDIT, itemKey: l.itemKey, routeId: l.routeId, title: l.title, detail: l.detail, status, note: notes[l.itemKey] });
      setMsg({ ok: true, text: status === "done" ? "Marked done. It is on the Worklist under Done if you need it back." : "Ignored. It will not be raised again; the Worklist can reopen it." });
      wl.refetch();
    } catch (e) { setMsg({ ok: false, text: (e && e.message) || "That did not go through." }); } finally { setBusy(null); }
  };
  const err = q.error || wl.error;
  return <div>
    <p style={{ fontSize: 12.5, color: C.textMuted, lineHeight: 1.5, marginTop: 0 }}>What climbers reported that the climb’s page does not hold: a camp the list lacks, rappels where the page says nothing, a logged day-by-day plan, gear notes, a hazard two parties met, or a full write-up on a climb with no approach or descent. Worked out from the reports everyone can read; a report its climber kept private is never read here. Open the climb, check the fact, write it into the page in our own words, then mark it done. A lead clears itself once the page has the fact.</p>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
      <select aria-label="Kind of lead" className="rd-sel" value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>
      <span style={{ fontSize: 12.5, color: C.textSub, alignSelf: "center" }}>{q.data ? shown.length + " lead" + (shown.length === 1 ? "" : "s") + " from " + q.data.logs.length + " public report" + (q.data.logs.length === 1 ? "" : "s") + (q.data.capped ? " (the newest " + q.data.logs.length + "; older ones are not read)" : "") : ""}</span>
    </div>
    {msg ? <div role={msg.ok ? "status" : "alert"} style={{ background: msg.ok ? C.greenBg : C.redBg, color: msg.ok ? C.green : C.red, border: "1px solid " + (msg.ok ? C.greenDim : C.red), borderRadius: 8, padding: "8px 12px", fontSize: 12.5, margin: "8px 0" }}>{msg.text}</div> : null}
    {err ? <div role="alert" style={{ color: C.red, fontSize: 13, margin: "8px 0" }}>Could not load {q.error ? "the trip reports" : "what you already settled"} — {err.message}. This is not a report that there are none.</div> : null}
    {unread > 0 ? <div role="status" style={{ color: C.amber, fontSize: 12.5, margin: "8px 0" }}>{unread} climb{unread === 1 ? "" : "s"} with reports could not be read, so {unread === 1 ? "it is" : "they are"} not checked here.</div> : null}
    {err ? null : (q.isLoading || wl.isLoading) ? <p style={{ color: C.textMuted }}>Loading…</p> : !shown.length ? <p style={{ color: C.textMuted }}>{leads.length ? "Nothing left to look at here." : "No public trip report holds anything its climb’s page lacks."}</p>
      : <table className="rd-table"><thead><tr><th>LEAD</th><th></th></tr></thead><tbody>{shown.map((l) =>
        <tr key={l.itemKey}>
          <td><b>{l.title}</b> <a href={safeHref(BASE + "?route=" + encodeURIComponent(l.routeId))} target="_blank" rel="noopener noreferrer" style={{ color: C.blue, fontWeight: 700, textDecoration: "none" }}>open ↗</a>
            <div style={{ color: C.textSub, fontSize: 12, whiteSpace: "pre-wrap" }}>{l.detail}</div></td>
          <td style={{ minWidth: 180 }}><div style={{ display: "grid", gap: 4 }}>
            <input className="rd-in" aria-label="Note (optional)" placeholder="Note (optional)" value={notes[l.itemKey] || ""} onChange={(e) => setNotes({ ...notes, [l.itemKey]: e.target.value })} />
            <div style={{ display: "flex", gap: 8 }}><button className="rd-btn rd-ok" disabled={!!busy} onClick={() => settle(l, "done")}>Done</button>
              <button className="rd-btn" disabled={!!busy} onClick={() => settle(l, "ignored")}>Ignore</button></div></div></td>
        </tr>)}</tbody></table>}
  </div>;
}
