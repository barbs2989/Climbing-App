// The Review desk's DATA TEAM section (owner, 2026-12-26: "add a dashboard of activities on the review desk").
//
// A team of agents researches and fills route and area data and re-checks what is live
// (docs/codebase/data-team.md). This section shows what it did: the week's totals, where each batch is, which
// publishers the facts rest on, the research log ("already looked at"), each finished step, what the team
// learned, and what it left for the owner. It reads one admin-only log table (data_team_activity, 0695) and has
// no buttons that change anything: the team never changes a fact already on a page, so a disagreement is listed
// here for the owner to settle on the climb itself.
import { useDataTeamActivity } from "../lib/db.js";
import { C, DLOCALE } from "../ClimbMatchCore";

const when = (iso) => { try { return new Date(iso).toLocaleString(DLOCALE, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); } catch (_e) { return String(iso || "").slice(0, 16); } };
const num = (n) => Number(n || 0).toLocaleString(DLOCALE);
const place = (s) => String(s || "").split("_").map((w) => (w.length <= 2 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
const LINE = { fill: "Fill", verify: "Re-check", audit: "Rules audit", proofread: "Live text" };
const STEP = { plan: "Planned", research: "Research", evidence: "Evidence check", review: "Review", copycheck: "Edit", publish: "Publish", proofread: "Read live text" };
// The step a batch is WAITING for, from the last step it finished.
const WAITING = { plan: "research", research: "evidence", evidence: "review", review: "copycheck", copycheck: "publish" };
const PIPE = [["research", "Researchers", "Research"], ["evidence", "Script", "Evidence check"], ["review", "Reviewer", "Review and write"], ["copycheck", "Editor", "Edit"], ["publish", "Publisher", "Publish"]];
const H2 = ({ children, color }) => <h2 style={{ margin: 0, fontSize: 15, color: color || C.text }}>{children}</h2>;
const Sub = ({ children }) => <div style={{ fontSize: 12.5, color: C.textSub }}>{children}</div>;
const Box = ({ children, edge }) => <div style={{ border: "1px solid " + (edge || C.borderLight), borderRadius: 8, padding: "4px 12px" }}>{children}</div>;
const Line = ({ children, last }) => <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "8px 0", borderBottom: last ? "none" : "1px solid " + C.borderLight }}>{children}</div>;

/** What one finished step did, in words, from its counts. */
function result(r) {
  const c = r.counts || {};
  if (r.line === "audit") return (r.status === "ok" ? "Passed. " : "Has findings. ") + num(c.lines) + " lines of output" + (c.lines_before ? " (" + num(c.lines_before) + " last time)." : ".");
  switch (r.stage) {
    case "plan": return num(c.climbs) + " climbs and " + num(c.areas) + " areas, " + num(c.fields) + " open fields. " + num(c.skipped_looked) + " skipped as already looked at.";
    case "research": return num(c.facts) + " facts found, " + num(c.dry) + " fields with nothing published.";
    case "evidence": return num(c.found) + " of " + num(c.pages_cited) + " citations found on the page. " + num(c.usable) + " facts usable, " + num(c.for_reviewer) + " for the Reviewer, " + num(c.disputed) + " disputed.";
    case "review": return "Reviewer read " + num(c.answered) + ": " + num(c.confirmed) + " confirmed, " + num(c.turned_down) + " turned down.";
    case "copycheck": return num(c.passed) + " of " + num(c.texts) + " texts passed" + (c.retry ? ", " + num(c.retry) + " being written again" : "") + (c.blank ? ", " + num(c.blank) + " left blank" : "") + ".";
    case "publish": return (r.status === "preview" ? "Preview only, nothing written: " : r.status === "failed" ? "Not clean: " : "") + num(c.written) + " fields" + (r.status === "ok" ? " written" : "") + ", " + num(c.locked) + " locked" + (c.confirmed_live ? ", " + num(c.confirmed_live) + " live values confirmed" : "") + (c.needs_you ? ", " + num(c.needs_you) + " for you" : "") + ".";
    case "proofread": return num(c.read) + " live texts read: " + num(c.ok) + " fine, " + num(c.reworded) + " reworded" + (c.kept ? ", " + num(c.kept) + " left as they were" : "") + (Number(c.conflict || 0) + Number(c.lifted || 0) ? ", " + num(Number(c.conflict || 0) + Number(c.lifted || 0)) + " for you" : "") + ".";
    default: return r.note || "";
  }
}

export default function DataTeamSection() {
  const q = useDataTeamActivity(true);
  if (q.isLoading) return <div style={{ fontSize: 13, color: C.textMuted }}>Loading what the data team did…</div>;
  if (q.error) return <div role="alert" style={{ color: C.red, fontSize: 13, margin: "8px 0" }}>Could not load the data team’s activity — {q.error.message}. This is not a report that it did nothing.</div>;
  const { rows, board, missing } = q.data || { rows: [], board: null, missing: false };
  if (missing) return <div style={{ fontSize: 13, color: C.textSub, maxWidth: 640 }}>The activity table is not in the database yet. It arrives with migration 0695; until then the team keeps its log on the machine that runs it and sends it here afterwards.</div>;
  const steps = rows.filter((r) => r.kind === "stage");
  if (!steps.length) return <div style={{ fontSize: 13, color: C.textSub, maxWidth: 640 }}>The data team has not run a batch yet. When it does, each finished step shows here.</div>;

  // A step may be run again (a preview, then the publish; evidence after a new source is known). Each batch counts ONCE
  // for a step, by its latest run: rows come newest first.
  const seen = new Set(), once = (r) => { if (!r.batch) return true; const k = r.batch + "|" + r.stage; if (seen.has(k)) return false; seen.add(k); return true; };
  const weekAgo = Date.now() - 7 * 864e5, week = steps.filter((r) => Date.parse(r.at) >= weekAgo).filter(once);
  const sum = (stage, key, ok) => week.filter((r) => r.stage === stage && (!ok || ok(r))).reduce((s, r) => s + Number((r.counts || {})[key] || 0), 0);
  const written = (r) => r.status === "ok", done = week.filter((r) => r.stage === "publish" && written(r));
  const usable = [...new Set(week.map((r) => r.batch).filter(Boolean))].reduce((s, id) => { const rv = week.find((r) => r.batch === id && r.stage === "review"), evd = week.find((r) => r.batch === id && r.stage === "evidence"); return s + Number(((rv || evd || {}).counts || {}).usable || 0); }, 0);
  const found = sum("research", "facts");
  const tiles = [
    ["BATCHES FINISHED", num(new Set(done.map((r) => r.batch)).size), num(new Set(done.map((r) => r.state).filter(Boolean)).size) + " states and provinces"],
    ["FACTS FOUND", num(found), "by the researchers"],
    ["HELD UP WHEN CHECKED", num(usable), found ? Math.round((usable / found) * 100) + "% of what was found" : "nothing found yet"],
    ["FIELDS PUBLISHED", num(sum("publish", "written", written)), num(sum("publish", "written", (r) => r.status === "preview")) + " more waiting to be written", "green"],
    ["LOCKED", num(sum("publish", "locked", written)), "not researched again"],
    ["LIVE TEXT READ", num(sum("proofread", "read")), num(sum("proofread", "reworded")) + " reworded, same facts"],
    ["LEFT BLANK BY THE EDITOR", num(sum("publish", "blank", written)), "not good enough after two tries"],
    ["NEEDS YOU", num(sum("publish", "needs_you", written) + sum("proofread", "conflict") + sum("proofread", "lifted")), "listed at the bottom", "amber"],
  ];

  // Where each batch of the last three days is: the step after the last one it finished.
  const latest = new Map();
  for (const r of steps) if (r.batch && Date.now() - Date.parse(r.at) < 3 * 864e5 && !latest.has(r.batch)) latest.set(r.batch, r);
  const waiting = {};
  for (const r of latest.values()) { const k = r.stage === "publish" ? (r.status === "ok" ? null : "publish") : WAITING[r.stage]; if (k) waiting[k] = (waiting[k] || 0) + 1; }

  const bc = (board && board.counts) || {}, pubs = (board && board.detail && board.detail.publishers) || [], lessons = (board && board.detail && board.detail.lessons) || [];
  const confirmedAll = Number(bc.confirmed || 0) || pubs.reduce((s, p) => s + Number(p.confirmed || 0), 0); // every publisher, not only the ones listed
  const parked = steps.filter((r) => (r.stage === "proofread" || (r.stage === "publish" && r.status === "ok")) && r.detail && Array.isArray(r.detail.parked) && Date.now() - Date.parse(r.at) < 14 * 864e5).flatMap((r) => r.detail.parked.map((p) => ({ ...p, at: r.at, where: place(r.state) })));
  const log = [["Found and published", bc.log_published, C.green], ["Ready, waiting to be written", bc.log_held], ["Looked, nothing published", bc.log_dry, null, "Tried again after 6 months"], ["Found, could not be confirmed", bc.log_unconfirmed, null, "Tried again after 3 months"], ["Site would not load for a script", bc.log_unread, C.amber, "Waiting for a browser pass"], ["Text left blank by the editor", bc.log_blank], ["Publishers disagree", bc.log_disputed, C.amber, "Listed for you"]].filter((l) => Number(l[1] || 0) > 0);

  return <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
    <p style={{ margin: 0, maxWidth: 760, color: C.textMuted, fontSize: 12.5 }}>What the research team did, where each batch is, which sites the facts came from, and what it left for you. The team fills blanks and locks what it confirms. It never changes a fact already on a page: a disagreement comes to you. The live editor may reword a badly written text, with the same facts in it.</p>

    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.3, color: C.textMuted }}>LAST 7 DAYS</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
        {tiles.map(([label, value, sub, tone]) => { const col = tone === "green" ? C.green : tone === "amber" ? C.amber : null; return <div key={label} style={{ border: "1px solid " + (tone === "green" ? C.greenDim : tone === "amber" ? C.amber : C.border), background: tone === "green" ? C.greenBg : tone === "amber" ? C.amberBg : "transparent", borderRadius: 8, padding: "8px 12px" }}>
          <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: 0.3, color: col || C.textMuted }}>{label}</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: col || C.text, fontVariantNumeric: "tabular-nums" }}>{value}</div>
          <div style={{ fontSize: 12, color: col ? C.textSub : C.textMuted }}>{sub}</div>
        </div>; })}
      </div>
    </div>

    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <H2>Where each batch is now</H2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
        {PIPE.map(([k, who, label], i) => <div key={k} style={{ background: C.surface, border: "1px solid " + (waiting[k] ? C.blue : C.borderLight), borderRadius: 8, padding: "8px 12px" }}>
          <div style={{ fontSize: 11, color: C.textMuted }}>{i + 1} · {who}</div>
          <div style={{ fontWeight: 700, fontSize: 13 }}>{label}</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: waiting[k] ? C.blue : C.textMuted, fontVariantNumeric: "tabular-nums" }}>{waiting[k] ? waiting[k] + " waiting" : "0"}</div>
        </div>)}
      </div>
      <div style={{ fontSize: 12, color: C.textMuted }}>Batches from the last three days. A finished batch is not counted.</div>
    </div>

    <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
      <div style={{ flex: "3 1 520px", minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        <H2>Sources</H2>
        {pubs.length ? <>
          <Sub>{num(bc.publishers)} publishers have supplied a confirmed fact. The most used supplies <b style={{ color: Number(bc.top_share) > 50 ? C.amber : C.text }}>{num(bc.top_share)}%</b>{Number(bc.top_share) > 50 ? ", so researchers are being sent to the others first." : "."}</Sub>
          <div style={{ overflowX: "auto", border: "1px solid " + C.borderLight, borderRadius: 8 }}>
            <table className="rd-table" style={{ minWidth: 520 }}>
              <thead><tr><th scope="col">PUBLISHER</th><th scope="col">CITED</th><th scope="col">FOUND ON PAGE</th><th scope="col">CONFIRMED</th><th scope="col">SHARE</th></tr></thead>
              <tbody>{pubs.map((p) => { const share = confirmedAll ? Math.round((Number(p.confirmed || 0) / confirmedAll) * 100) : 0; return <tr key={p.name}>
                <td>{p.name}</td><td>{num(p.cited)}</td><td>{num(p.found)}{p.unread ? <span style={{ color: C.textMuted }}> · {num(p.unread)} unread</span> : null}</td><td>{num(p.confirmed)}</td>
                <td><div style={{ display: "flex", alignItems: "center", gap: 8 }}><div style={{ height: 8, width: Math.max(2, share) + "%", maxWidth: 160, background: share > 50 ? C.amber : C.blue, borderRadius: 4 }} /><span>{share}%</span></div></td>
              </tr>; })}</tbody>
            </table>
          </div>
        </> : <Sub>No batch has been recorded yet, so there is no source count.</Sub>}
      </div>
      <div style={{ flex: "2 1 340px", minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        <H2>Already looked at</H2>
        <Sub>The research log. A climb and field on this list is not researched again until its date comes up.</Sub>
        {log.length ? <Box>{log.map(([label, n, col, sub], i) => <Line key={label} last={i === log.length - 1}><span>{label}{sub ? <div style={{ fontSize: 12, color: C.textMuted }}>{sub}</div> : null}</span><b style={{ color: col || C.text, fontVariantNumeric: "tabular-nums" }}>{num(n)}</b></Line>)}</Box> : <Sub>Nothing recorded yet.</Sub>}
      </div>
    </div>

    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <H2>Recent activity</H2>
      <div style={{ overflowX: "auto", border: "1px solid " + C.borderLight, borderRadius: 8 }}>
        <table className="rd-table" style={{ minWidth: 820 }}>
          <thead><tr><th scope="col">WHEN</th><th scope="col">LINE</th><th scope="col">STEP</th><th scope="col">WHERE</th><th scope="col">RESULT</th></tr></thead>
          <tbody>{steps.slice(0, 40).map((r) => <tr key={r.id}>
            <td style={{ whiteSpace: "nowrap" }}>{when(r.at)}</td><td>{LINE[r.line] || r.line || ""}</td>
            <td style={{ fontWeight: r.stage === "publish" ? 700 : 400, color: r.status === "failed" ? C.red : r.status === "parked" ? C.amber : r.stage === "publish" && r.status === "ok" ? C.green : C.text }}>{r.line === "audit" ? String(r.stage || "").replace(/^audit:/, "").replace(/-/g, " ") : r.stage === "publish" ? (r.status === "ok" ? "Published" : r.status === "preview" ? "Previewed" : "Publish failed") : STEP[r.stage] || r.stage}</td>
            <td>{r.line === "audit" ? "Every state and province" : place(r.state) + (r.stage === "plan" && r.note ? " · " + r.note : "")}</td><td>{result(r)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </div>

    <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
      <div style={{ flex: "1 1 380px", minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        <H2>What the team learned</H2>
        {lessons.length ? <Box>{lessons.map((l, i) => <div key={i} style={{ padding: "8px 0", borderBottom: i === lessons.length - 1 ? "none" : "1px solid " + C.borderLight }}>{l.text}<div style={{ fontSize: 12, color: C.textMuted }}>For the {l.role}</div></div>)}</Box> : <Sub>No lesson recorded yet. A lesson is kept when the same cause shows up three times.</Sub>}
      </div>
      <div style={{ flex: "1 1 380px", minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        <H2 color={parked.length ? C.amber : C.text}>Needs you{parked.length ? " · " + parked.length : ""}</H2>
        {parked.length ? <Box edge={C.amber}>{parked.slice(0, 12).map((p, i, a) => <div key={i} style={{ padding: "8px 0", borderBottom: i === a.length - 1 ? "none" : "1px solid " + C.borderLight }}><b>{p.name}</b> · {String(p.field || "").replace(/_/g, " ")}<div style={{ color: C.textSub }}>{p.why}</div><div style={{ fontSize: 12, color: C.textMuted }}>{p.where} · {when(p.at)}</div></div>)}</Box> : <Sub>Nothing in the last two weeks. The team lists a value here when publishers disagree with each other or with the page, or a live text contradicts its page.</Sub>}
      </div>
    </div>
  </div>;
}
