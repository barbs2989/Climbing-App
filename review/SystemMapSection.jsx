// THE SYSTEM MAP (review.html#system; owner 2026-12-26: "a chart that shows how everything interacts within the app
// so that i can tell if there's problems with things and you can automatically fix it ... it needs to cover
// everything in the app"). Admin only.
//
// WHAT IS DRAWN is "virtual:system-map": scripts/build-system-map.mjs reads it off the code when the desk is built
// (it is not a file), and `npm run check:system-map` fails the build when anything is on no part. Every screen,
// piece of app code, job, table, storage bucket, schedule, workflow and outside service is on a part, and a line
// "a needs b" is an import, a table read or a call found in the files. Nothing here lists the app by hand.
// WHAT IS COLOURED comes from lib/system-health.mjs, the same function the agent team's manager decides with
// (scripts/system-watch.mjs): the part a problem STARTED on, and every part that needs it ("Affected").
// WHAT IS WRITTEN: three functions, each the owner's alone (0694): approve a fix that waits, take a fix back,
// pause the team. Every other row here is written by the manager with the service key.
//
// A failed read never draws a healthy chart: with no health data the parts are drawn untested, and the page says so.
import { useMemo, useState, useEffect } from "react";
import { useSystemHealth, approveSystemIncident, takeBackSystemFix, setSystemTeamPaused } from "../lib/db";
import { healthOf, errorsByPart, stepsOf, reach, isFinding, foundByTesting, unconfirmed } from "../lib/system-health.mjs";
import MAP from "virtual:system-map";
import { C, DLOCALE } from "../ClimbMatchCore";
import { safeHref } from "../lib/safeUrl.js";
import SystemPage from "./SystemPage.jsx";

const NODE_W = 236, NODE_H = 34, PITCH = 40, HEAD = 54, GROUP_H = 30, GAP = 120;
const COLS = [
  { id: "screen", title: "SCREENS", sub: "What a climber opens" },
  { id: "code", title: "APP CODE AND JOBS", sub: "What reads, saves and runs on its own" },
  { id: "store", title: "DATABASE AND SERVICES", sub: "Where it is kept, and who the app relies on" },
];
const colX = (i) => i * (NODE_W + GAP);
const CHART_W = colX(COLS.length - 1) + NODE_W;

// where every part sits: the map's own order, a small heading where a column changes group
const LAYOUT = (() => {
  const pos = {}, heads = [];
  let height = 0;
  COLS.forEach((col, ci) => {
    let y = HEAD, last = null;
    const parts = MAP.parts.filter((p) => p.col === col.id);
    const groups = new Set(parts.map((p) => p.group));
    for (const p of parts) {
      if (p.group !== last) { if (groups.size > 1) { heads.push({ x: colX(ci), y, text: p.group }); y += GROUP_H; } last = p.group; }
      pos[p.id] = { x: colX(ci), y, ci };
      y += PITCH;
    }
    height = Math.max(height, y);
  });
  return { pos, heads, height };
})();
const SHIP = MAP.parts.filter((p) => p.col === "ship");

const LOOK = {
  ok: { bc: C.border, bg: C.card, dot: C.green, mark: "", word: "working" },
  untested: { bc: C.border, bg: C.card, dot: C.textMuted, mark: "", word: "not tested" },
  bad: { bc: C.red, bg: C.redBg, dot: C.red, mark: "Problem", word: "has a problem" },
  fixing: { bc: C.red, bg: C.redBg, dot: C.red, mark: "Fixing", word: "being fixed" },
  wait: { bc: C.red, bg: C.redBg, dot: C.red, mark: "Needs you", word: "needs you" },
  hit: { bc: C.amber, bg: C.amberBg, dot: C.amber, mark: "Affected", word: "affected" },
  fixed: { bc: C.green, bg: C.greenBg, dot: C.green, mark: "Fixed", word: "fixed" },
};
const SENTENCE = {
  ok: "Working. Nothing is wrong here.",
  untested: "Not tested yet: the agent team has not reported.",
  bad: "A test of this part is failing. The team's manager opens a problem for it once it has failed twice in a row.",
  fixing: "A problem started here. The team is on it.",
  wait: "A problem started here. It is set aside, and nothing is asked of you.",
  fixed: "A problem here was fixed in the last day.",
};
const cap = { fontSize: 11, fontWeight: 700, color: C.textMuted, letterSpacing: 0.3 };
const ago = (ms) => { if (ms == null) return "never"; const m = Math.max(0, (Date.now() - ms) / 60000); return m < 1 ? "under a minute ago" : m < 90 ? Math.round(m) + " min ago" : m < 48 * 60 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago"; };
const clock = (iso) => { try { const d = new Date(iso); return d.toLocaleDateString(DLOCALE, { month: "short", day: "numeric" }) + ", " + d.toLocaleTimeString(DLOCALE, { hour: "numeric", minute: "2-digit" }); } catch (_e) { return String(iso || "").slice(0, 16); } };
const names = (ids) => ids.map((id) => (MAP.parts.find((p) => p.id === id) || {}).label).filter(Boolean);
// a long list of names, shortened: the chart marks every one of them
const few = (list) => (list.length <= 6 ? list.join(", ") : list.slice(0, 5).join(", ") + " and " + (list.length - 5) + " more (marked on the chart)");
const AGENT = { screens: "Screens agent", database: "Database agent", jobs: "Jobs agent", services: "Outside services agent", release: "Release agent", senior: "Senior engineer" };
// who works on it next: its area's specialist, or the Senior engineer once the team was stuck (workerOf in scripts/system-watch.mjs)
const agentOf = (inc) => AGENT[(inc.evidence || {}).senior ? "senior" : inc.agent];

function Dot({ col }) { return <span aria-hidden="true" style={{ flexShrink: 0, width: 8, height: 8, borderRadius: 4, background: col, display: "inline-block" }} />; }

// ── one problem ──────────────────────────────────────────────────────────────────────────────────────────────
// WHO HAS AN OPEN PROBLEM NOW, AND WHAT HAPPENS NEXT: the handoff, in one line, so the owner never has to guess
// whether a problem is being worked on, waiting its turn, or waiting for them.
function nextOf(inc) {
  const who = agentOf(inc) || "team", back = !!inc.fix_url && (inc.steps || []).some((x) => x && x.step === "sent_back");
  switch (inc.state) {
    case "noticed": return unconfirmed(inc) ? (foundByTesting(inc) ? "Nothing for you to do yet. The Tester saw this in the live app." : "Nothing for you to do yet. One reader claims this.") + " A second reader checks it next, and the team fixes it if it holds." : back ? "Nothing for you to do. The fix was sent back; the " + who + " that wrote it corrects it next." : "Nothing for you to do. Waiting for the " + who + ": one problem at a time per area, and at most 4 new problems a day.";
    case "assigned": case "cause_found": return (inc.evidence || {}).usage_limit ? "Nothing for you to do. A usage limit stopped the " + who + ". The manager continues its session when the limit lifts; this is not counted as an attempt." : "Nothing for you to do. With the " + who + " now" + (inc.fix_url ? ", correcting its fix" : "") + ". Next: a pull request whose own checks are green, then the Reviewer.";
    case "fix_written": return "Nothing for you to do. The fix is written. Next: the Reviewer reads it.";
    case "in_review": return (inc.evidence || {}).usage_limit ? "Nothing for you to do. A usage limit stopped the Reviewer. The manager continues its session when the limit lifts; nothing is merged until it has given its verdict." : "Nothing for you to do. With the Reviewer now. Next: if it agrees and every check is green, the manager merges the fix.";
    case "approved": return "Nothing for you to do. Accepted. The team takes it up on its next run, or as soon as the " + who + " is done with the problem it is on.";
    case "checks": return "Nothing for you to do. Reviewed. Next: the manager merges it once every check is green, then waits for the deploy.";
    case "live": return "Nothing for you to do. The fix is live. Next: what failed is tested again to confirm it.";
    default: return "Nothing for you to do. The fix goes through the Reviewer and every check before it goes live.";
  }
}
function Incident({ inc, health, onPick }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const open = !inc.resolved_at, waiting = inc.state === "waiting_owner";
  const tone = !open ? (inc.state === "fixed" ? [C.green, C.greenBg, "Fixed by the team"] : [C.textSub, C.surface, "Closed"])
    : waiting ? ((inc.evidence || {}).kept ? [C.textSub, C.surface, "Set aside"] : [C.amber, C.amberBg, "Being accepted"]) : unconfirmed(inc) ? [C.blue, C.blueBg, "Being checked"] : inc.state === "noticed" ? [C.red, C.redBg, "Waiting for an agent"] : [C.red, C.redBg, "The team is fixing this"];
  // The Reviewer blocked the fix and the manager sent it back: the verdict is cleared for the next reading, but what
  // the Reviewer said stays on the row until a corrected fix is recorded, and the owner should be able to read it.
  const sentBack = open && !inc.review_verdict && !!inc.review_note && !!inc.fix_url && ["noticed", "assigned", "cause_found"].includes(inc.state);
  const hitIds = open && health ? Object.keys(reach(inc.part, health.graph.users)).filter((id) => health.status[id] && health.status[id].state === "hit") : [];
  const screens = names(hitIds.filter((id) => health.graph.byId[id].col === "screen")), between = names(hitIds.filter((id) => health.graph.byId[id].col !== "screen"));
  const rejected = ((inc.steps || []).filter((x) => x && x.step === "rejected").pop() || {}).note || "";
  // what the button does: a fix that is written is applied; a finding has no fix yet; a fix the Reviewer blocked is not applied
  const approve = (inc.evidence || {}).handed ? "Give it to the Senior engineer" : !inc.fix_url ? "Approve: have it fixed" : inc.review_verdict === "block" ? "Give it another try" : "Approve and apply";
  const notBack = ((inc.steps || []).filter((x) => x && x.step === "take_back_failed").pop() || {}).note || "";
  const act = async (fn) => { setBusy(true); setErr(null); try { await fn(inc.id); } catch (e) { setErr(e.message || String(e)); } setBusy(false); };
  const stepLook = { done: [C.green, C.greenDim, C.greenBg], now: [C.blue, C.blue, C.blueBg], wait: [C.amber, C.amber, C.amberBg], todo: [C.textMuted, C.borderLight, "transparent"] };
  const part = health ? health.graph.byId[inc.part] : null;
  return <section style={{ border: "1px solid " + tone[0], background: C.card, borderRadius: 12, padding: "14px 16px", marginBottom: 10 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
      <span style={{ fontSize: 11.5, fontWeight: 700, borderRadius: 12, padding: "3px 9px", border: "1px solid " + tone[0], background: tone[1], color: tone[0] }}>{tone[2]}</span>
      <h3 style={{ fontSize: 15.5, margin: 0 }}>{inc.title}</h3>
    </div>
    <p style={{ fontSize: 13, lineHeight: 1.5, color: C.textSub, margin: "8px 0 0", maxWidth: 900, overflowWrap: "anywhere" }}>{inc.detail}</p>
    <p style={{ fontSize: 13, lineHeight: 1.5, color: C.text, margin: "6px 0 0", maxWidth: 900 }}>
      Started in: {part ? <button className="rd-btn" style={{ minHeight: 0, padding: "2px 8px" }} onClick={() => onPick(inc.part)}>{part.label}</button> : inc.part}{unconfirmed(inc) || rejected ? "." : isFinding(inc) && inc.state === "waiting_owner" ? (inc.evidence || {}).kept ? "." : ". Next it goes to the " + (agentOf(inc) || inc.agent) + "." : <>, handed to the {agentOf(inc) || inc.agent}.</>}
      {!open ? "" : foundByTesting(inc) ? " Found by using the live app: the Tester saw it on the screen, and no test is failing." : isFinding(inc) ? " Found by reading the code: no test is failing and no screen is measured broken." : (screens.length ? " Screens affected: " + few(screens) + "." : " No screen is affected.") + (between.length ? " On the way there: " + few(between) + "." : "")}
    </p>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>{stepsOf(inc).map((s) => { const k = stepLook[s.state]; return (
      <div key={s.k} title={s.note || ""} style={{ flex: "1 1 120px", border: "1px solid " + k[1], background: k[2], borderRadius: 8, padding: "8px 10px" }}>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: k[0] }}>{s.label}</div>
        <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 2 }}>{s.state === "done" ? clock(s.at) : s.state === "now" ? "Now" : s.state === "wait" ? "Waiting" : "Next"}</div>
      </div>); })}</div>
    {inc.review_verdict || sentBack ? <p style={{ fontSize: 12.5, lineHeight: 1.5, color: C.textSub, margin: "10px 0 0", overflowWrap: "anywhere" }}><b style={{ color: inc.review_verdict === "agree" ? C.green : C.amber }}>Reviewer {inc.review_verdict === "agree" ? "agreed" : sentBack ? "sent the fix back to be corrected" : "blocked it"}.</b> {inc.review_note || ""}</p> : null}
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
      <span style={{ flex: "1 1 320px", fontSize: 12.5, lineHeight: 1.5, color: C.textSub, overflowWrap: "anywhere" }}>
        {waiting ? (inc.owner_reason || "This fix waits for you.") : open ? nextOf(inc) : inc.taken_back_at ? "Taken back " + clock(inc.taken_back_at) + "." : inc.take_back_at ? "Take-back asked " + clock(inc.take_back_at) + ". The team reverts it on its next run." : "Settled " + clock(inc.resolved_at) + "." + (rejected ? " A second reader checked it and it does not hold: " + rejected : "") + (notBack ? " It could not be taken back: " + notBack : "") + (inc.agent === "database" && inc.fix_url ? " A database change is undone with a new change, not a revert: ask for one." : "")}
      </span>
      {inc.fix_url ? <a className="rd-btn" href={safeHref(inc.fix_url)} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center" }}>Read the fix</a> : null}
      {waiting && (inc.evidence || {}).kept ? <button className="rd-btn" disabled={busy} onClick={() => act(approveSystemIncident)}>{busy ? "Approving…" : approve}</button> : null}
      {!open && inc.fix_url && !inc.take_back_at && inc.state === "fixed" && inc.agent !== "database" ? <button className="rd-btn" disabled={busy} onClick={() => act(takeBackSystemFix)}>{busy ? "Asking…" : "Take back"}</button> : null}
    </div>
    {err ? <div role="alert" style={{ color: C.red, fontSize: 12.5, marginTop: 8 }}>That did not go through — {err}</div> : null}
  </section>;
}

// ── the side panel: one part ─────────────────────────────────────────────────────────────────────────────────
function Panel({ part, health, errs, onPick }) {
  if (!part) return <div>
    <h3 style={{ fontSize: 16, margin: 0 }}>Pick a part</h3>
    <p style={{ fontSize: 13, lineHeight: 1.5, color: C.textSub, margin: "8px 0 0" }}>Tap any box in the chart. This panel then says what it is, what it needs, what needs it, and what is tested about it.</p>
  </div>;
  const st = health ? health.status[part.id] : null;
  const state = !health || health.stale === "never" ? "untested" : st.state;
  const look = LOOK[state];
  const g = health ? health.graph : null;
  const uniq = (a) => [...new Set(a || [])];
  const needs = g ? uniq(g.needs[part.id]) : uniq(MAP.edges.filter((e) => e[0] === part.id).map((e) => e[1]));
  const users = g ? uniq(g.users[part.id]) : uniq(MAP.edges.filter((e) => e[1] === part.id).map((e) => e[0]));
  const m = part.members || {};
  const row = (id) => { const p = MAP.parts.find((x) => x.id === id); if (!p) return null; const s = health && health.stale !== "never" ? LOOK[health.status[id].state] : LOOK.untested; return (
    <button key={id} className="rd-btn" onClick={() => onPick(id)} style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 40, textAlign: "left", background: C.card, color: C.text, width: "100%" }}>
      <Dot col={s.dot} /><span style={{ flex: 1, minWidth: 0 }}>{p.label}</span><span style={{ flexShrink: 0, fontSize: 11.5, fontWeight: 400, color: C.textMuted }}>{p.group}</span>
    </button>); };
  const hitBy = state === "hit" && health ? names(needsBroken(part.id, health)) : [];
  const e = errs[part.id];
  const tests = st ? st.failing.concat(st.passing) : [];
  const list = (label, items) => items && items.length ? <p style={{ fontSize: 12.5, lineHeight: 1.5, color: C.textSub, margin: "6px 0 0", overflowWrap: "anywhere" }}><b style={{ color: C.text }}>{label}:</b> {items.join(", ")}</p> : null;
  return <div>
    <div style={cap}>{String(part.group).toUpperCase()}</div>
    <h3 style={{ fontSize: 18, margin: "2px 0 0" }}>{part.label}</h3>
    <p style={{ fontSize: 12.5, lineHeight: 1.5, color: C.textMuted, margin: "4px 0 0" }}>{part.about}</p>
    <p style={{ fontSize: 13, lineHeight: 1.5, fontWeight: 700, color: state === "untested" ? C.textSub : look.dot, margin: "12px 0 0" }}>
      {state === "hit" ? "Affected. It needs " + (hitBy.join(", ") || "a part") + ", which " + (hitBy.length > 1 ? "have" : "has") + " a problem. Nothing is wrong with this part itself." : SENTENCE[state]}
    </p>
    {m.files ? <p style={{ fontSize: 12.5, color: C.textSub, margin: "10px 0 0", overflowWrap: "anywhere" }}><b style={{ color: C.text }}>Code:</b> {m.fileList ? m.fileList.join(", ") : m.files + " files"}</p> : null}
    {list("Tables", m.tables)}{list("Files kept in", m.buckets)}{list("Background functions", m.functions)}{list("Database schedules", m.crons)}{list("Runs from", m.scripts)}{list("Checks", m.workflows)}{list("Relies on", m.hosts)}
    {m.launchd ? <p style={{ fontSize: 12.5, color: C.textSub, margin: "6px 0 0" }}><b style={{ color: C.text }}>Runs on the owner’s Mac</b>{m.everyMin ? ", every " + (m.everyMin >= 60 ? m.everyMin / 60 + " h" : m.everyMin + " min") : ""}.</p> : null}

    <div style={{ ...cap, marginTop: 16 }}>IT NEEDS</div>
    {needs.length ? <div style={{ display: "grid", gap: 6, marginTop: 6 }}>{needs.map(row)}</div> : <p style={{ fontSize: 12.5, color: C.textSub, margin: "6px 0 0" }}>Nothing further. This is the end of the line.</p>}
    {part.needsWhy ? <p style={{ fontSize: 12, lineHeight: 1.5, color: C.textMuted, margin: "6px 0 0" }}>{part.needsWhy}</p> : null}
    <div style={{ ...cap, marginTop: 16 }}>NEEDED BY</div>
    {users.length ? <div style={{ display: "grid", gap: 6, marginTop: 6 }}>{users.map(row)}</div> : <p style={{ fontSize: 12.5, color: C.textSub, margin: "6px 0 0" }}>{part.col === "screen" ? "Nothing else. Climbers use this directly." : "Nothing on the chart."}</p>}

    <div style={{ ...cap, marginTop: 16 }}>WHAT IS TESTED</div>
    {tests.length ? <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0, display: "grid", gap: 4 }}>{tests.map((c) =>
      <li key={c.check_key} style={{ fontSize: 12.5, lineHeight: 1.45, color: C.textSub, display: "flex", gap: 8, alignItems: "baseline" }}>
        <Dot col={c.ok ? C.green : C.red} /><span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{c.label}{c.ok ? "" : " — failing since " + clock(c.since) + (c.detail ? ": " + c.detail : "")}</span>
        <span style={{ flexShrink: 0, fontSize: 11.5, color: C.textMuted }}>{ago(Date.parse(c.checked_at))}</span>
      </li>)}</ul>
      : <p style={{ fontSize: 12.5, lineHeight: 1.5, color: C.textSub, margin: "6px 0 0" }}>{part.col === "screen" || part.group === "App code" || part.id === "r_frame" ? "No test of its own. It is judged by what climbers’ devices report: crashes, and reads and saves that fail here." : "No test of its own yet. A fault here shows through the parts that need it."}</p>}
    {part.col === "screen" || part.group === "App code" || part.id === "r_frame" ? <p style={{ fontSize: 12.5, lineHeight: 1.5, color: C.textSub, margin: "8px 0 0" }}>
      <b style={{ color: C.text }}>Last 24 hours, from devices:</b> {e ? e.crashes + " crash" + (e.crashes === 1 ? "" : "es") + ", " + e.reads + " failed read" + (e.reads === 1 ? "" : "s") + ", " + e.saves + " failed save" + (e.saves === 1 ? "" : "s") + " (latest " + clock(e.last) + ")" : "nothing reported"}.</p> : null}
    <SystemPage partId={part.id} label={part.label} />
  </div>;
}
// the broken parts a "hit" part depends on, nearest first
function needsBroken(id, health) {
  const down = Object.keys(reach(id, health.graph.needs));
  return down.filter((x) => ["bad", "fixing", "wait"].includes(health.status[x].state));
}

// ── the section ──────────────────────────────────────────────────────────────────────────────────────────────
export default function SystemMapSection() {
  const q = useSystemHealth(true);
  const [sel, setSel] = useState(null);
  const [hov, setHov] = useState(null);
  const [pauseBusy, setPauseBusy] = useState(false);
  const [pauseErr, setPauseErr] = useState(null);
  // A refresh that FAILED leaves the last good answer in q.data. It is not shown: figures from before the failure
  // beside "could not load" would read as today's health. And "how long since the manager ran" is judged against the
  // clock now (`tick`), not against the moment of the last read.
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setTick(Date.now()), 30000); return () => clearInterval(t); }, []);
  const d = q.error ? null : q.data || null;
  // While this page is refreshing (its last read is under three minutes old), the manager's silence is measured
  // against the clock now. A tab left in the background stops refreshing, and then the clock would run on against
  // an old reading and call a manager that is running "2 h quiet": there it is measured at the last read instead,
  // and the page reads again the moment it is looked at.
  const health = useMemo(() => (d ? healthOf(MAP, d, tick - d.at < 180000 ? Math.max(d.at, tick) : d.at) : null), [d, tick]);
  const errs = useMemo(() => (d ? errorsByPart(MAP, d.errors) : {}), [d]);
  const tested = !!health && health.stale !== "never";
  const stateOf = (id) => (tested ? health.status[id].state : "untested");
  const focus = hov || sel;
  const chain = useMemo(() => {
    if (!focus) return null;
    const needs = {}, users = {};
    for (const [a, b] of MAP.edges) { (needs[a] = needs[a] || []).push(b); (users[b] = users[b] || []).push(a); }
    return { up: reach(focus, users), down: reach(focus, needs) };
  }, [focus]);
  const inUp = (id) => id === focus || !!(chain && chain.up[id]), inDown = (id) => id === focus || !!(chain && chain.down[id]);
  const pick = (id) => { setSel((cur) => (cur === id ? null : id)); setHov(null); };

  // the lines, in four weights: quiet, faded (a part is in focus and this line is not its), lit, and a problem's path
  const paths = useMemo(() => {
    const out = { idle: "", faint: "", hot: "", bad: "" };
    const live = (id) => ["bad", "fixing", "wait"].includes(stateOf(id)), touched = (id) => live(id) || stateOf(id) === "hit";
    for (const [a, b] of MAP.edges) {
      const pa = LAYOUT.pos[a], pb = LAYOUT.pos[b];
      if (!pa || !pb) continue;
      const y1 = pa.y + NODE_H / 2, y2 = pb.y + NODE_H / 2, x1 = pa.x + NODE_W;
      const dd = pa.ci === pb.ci
        ? `M${x1} ${y1} C${x1 + 54} ${y1} ${x1 + 54} ${y2} ${x1} ${y2} `           // a call inside one column: an arc on its right
        : `M${x1} ${y1} C${x1 + GAP / 2} ${y1} ${pb.x - GAP / 2} ${y2} ${pb.x} ${y2} `;
      const bad = touched(a) && stateOf(a) === "hit" && touched(b);
      const hot = focus && ((inUp(a) && inUp(b)) || (inDown(a) && inDown(b)));
      if (bad) out.bad += dd; else if (hot) out.hot += dd; else if (focus) out.faint += dd; else out.idle += dd;
    }
    return out;
  }, [health, focus, chain, tested]); // eslint-disable-line react-hooks/exhaustive-deps -- stateOf, inUp and inDown are rebuilt from health, focus and chain, which are listed

  const open = d ? d.incidents.filter((i) => !i.resolved_at) : [];
  const waiting = open.filter((i) => i.state === "waiting_owner"), working = open.filter((i) => i.state !== "waiting_owner"), checking = working.filter(unconfirmed), queued = working.filter((i) => i.state === "noticed" && !unconfirmed(i));   // checking: a claim nobody has confirmed, so not a problem yet; queued: no agent has started on it yet
  const problems = open.length - checking.length, fixing = working.length - queued.length - checking.length;
  const settled = d ? d.incidents.filter((i) => i.resolved_at && Date.now() - Date.parse(i.resolved_at) < 864e5) : [];
  const untracked = tested ? health.roots.filter((id) => health.status[id].state === "bad") : [];
  const team = d ? d.team : null;
  const togglePause = async () => { setPauseBusy(true); setPauseErr(null); try { await setSystemTeamPaused(!(team && team.paused)); } catch (e) { setPauseErr(e.message || String(e)); } setPauseBusy(false); };
  const cell = (label, value, col, bc) => <div style={{ flex: "1 1 170px", border: "1px solid " + (bc || C.border), borderRadius: 8, padding: "10px 12px" }}>
    <div style={cap}>{label}</div><div style={{ fontSize: 17, fontWeight: 700, marginTop: 2, color: col || C.text }}>{value}</div></div>;
  const selPart = sel ? MAP.parts.find((p) => p.id === sel) : null;
  const node = (p, style) => { const st = stateOf(p.id), L = LOOK[st], lit = !focus || inUp(p.id) || inDown(p.id); return (
    <button key={p.id} type="button" aria-pressed={sel === p.id} aria-label={p.label + ", " + p.group + ", " + L.word} onClick={() => pick(p.id)} onMouseEnter={() => setHov(p.id)} onMouseLeave={() => setHov(null)}
      style={{ boxSizing: "border-box", display: "flex", alignItems: "center", gap: 8, padding: "0 10px", height: NODE_H, borderRadius: 8, border: "1px solid " + L.bc, background: L.bg, color: C.text, opacity: lit ? 1 : 0.3, boxShadow: sel === p.id ? "0 0 0 2px " + C.text : "none", textAlign: "left", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", ...style }}>
      <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.label}</span>
      {L.mark ? <span style={{ flexShrink: 0, fontSize: 11, fontWeight: 700, color: L.dot }}>{L.mark}</span> : null}
      <Dot col={L.dot} />
    </button>); };

  return <div>
    {q.error ? <div role="alert" style={{ color: C.red, fontSize: 13, marginBottom: 12 }}>Could not load the app’s health — {q.error.message}. The chart below shows how the parts connect, but none of it is tested. This is not a report that nothing is wrong.</div> : null}
    {q.isLoading ? <p style={{ color: C.textMuted, fontSize: 13 }}>Loading the app’s health…</p> : null}
    {d && health.stale === "never" ? <div role="status" style={{ border: "1px solid " + C.amber, background: C.amberBg, color: C.amber, borderRadius: 10, padding: "10px 12px", fontSize: 13, lineHeight: 1.5, marginBottom: 12 }}>The agent team has not run yet. Until it does, the chart shows the app’s parts and how they connect, and none of them has been tested. This is not a report that all is well.</div> : null}
    {d && health.stale === "stale" ? <div role="status" style={{ border: "1px solid " + C.amber, background: C.amberBg, color: C.amber, borderRadius: 10, padding: "10px 12px", fontSize: 13, lineHeight: 1.5, marginBottom: 12 }}>The team’s manager last ran {ago(health.beat)}; it should run every 5 minutes. What is below may be out of date.</div> : null}

    {d ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
      {cell("PARTS WORKING", tested ? health.working + " of " + health.total : "not tested yet")}
      {cell("PROBLEMS NOW", tested ? (problems + untracked.length ? String(problems + untracked.length) : "None") : "unknown", problems + untracked.length ? C.red : null, problems + untracked.length ? C.red : null)}
      {cell("THE TEAM", team && team.paused ? "Paused" : fixing ? "Fixing " + fixing + (queued.length ? ", " + queued.length + " queued" : "") : queued.length ? queued.length + " waiting for an agent" : checking.length ? "Checking " + checking.length + " finding" + (checking.length === 1 ? "" : "s") : waiting.length ? "Watching, " + waiting.length + " set aside" : "Watching", team && team.paused ? C.amber : working.length ? C.blue : null)}
      {cell("LAST CHECKED", ago(health.beat))}
    </div> : null}

    {d ? <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", border: "1px solid " + C.borderLight, borderRadius: 10, padding: "10px 12px", marginBottom: 12 }}>
      <span style={{ flex: "1 1 320px", fontSize: 12.5, lineHeight: 1.5, color: C.textSub, whiteSpace: "pre-line" }}>
        {team && team.paused ? <b style={{ color: C.amber }}>Paused {team.paused_at ? clock(team.paused_at) : ""}. The manager still measures and this chart still updates; no agent is started. </b> : null}
        {team && team.summary ? <><b style={{ color: C.text }}>Daily summary, {clock(team.summary_at)}.</b> {team.summary}</> : "The manager writes a summary here once a day."}
      </span>
      <button className="rd-btn" disabled={pauseBusy} onClick={togglePause}>{pauseBusy ? "Saving…" : team && team.paused ? "Resume the team" : "Pause the team"}</button>
      {pauseErr ? <span role="alert" style={{ color: C.red, fontSize: 12.5 }}>That did not go through — {pauseErr}</span> : null}
    </div> : null}

    {tested && !problems && !untracked.length ? <div role="status" style={{ border: "1px solid " + C.greenDim, background: C.greenBg, color: C.green, borderRadius: 12, padding: "14px 16px", fontSize: 14, fontWeight: 700, marginBottom: 12 }}>Nothing is wrong. Every test passed on the manager’s last run.</div> : null}
    {waiting.concat(working).map((i) => <Incident key={i.id} inc={i} health={health} onPick={pick} />)}
    {untracked.length ? <p style={{ fontSize: 13, lineHeight: 1.5, color: C.textSub, margin: "0 0 12px" }}><b style={{ color: C.red }}>A test is failing and no problem is open for it yet:</b> {untracked.map((id, i) => <span key={id}>{i ? ", " : ""}<button className="rd-btn" style={{ minHeight: 0, padding: "2px 8px" }} onClick={() => pick(id)}>{(MAP.parts.find((p) => p.id === id) || {}).label}</button></span>)}. The manager opens one after a second failure in a row.</p> : null}
    {settled.length ? <details style={{ marginBottom: 12 }}><summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 700, color: C.textSub }}>Settled in the last day ({settled.length})</summary><div style={{ marginTop: 10 }}>{settled.map((i) => <Incident key={i.id} inc={i} health={health} onPick={pick} />)}</div></details> : null}

    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
      <span style={cap}>FROM CODE TO THE LIVE SITE</span>
      {SHIP.map((p, i) => <span key={p.id} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>{i ? <span aria-hidden="true" style={{ color: C.textMuted }}>›</span> : null}{node(p, { minWidth: 0, minHeight: 36 })}</span>)}
    </div>

    <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
      <div style={{ flex: "999 1 560px", minWidth: 0, border: "1px solid " + C.border, borderRadius: 12, padding: 16, boxSizing: "border-box", overflowX: "auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
          <h2 style={{ fontSize: 16, margin: 0 }}>How it fits together</h2>
          <span style={{ flex: "1 1 300px", fontSize: 12.5, color: C.textMuted, lineHeight: 1.5 }}>Each part needs the parts its lines lead to. Tap a part to trace everything it needs and everything that needs it. {MAP.counts.parts} parts, {MAP.counts.lines} lines, read from the code.</span>
          {sel ? <button className="rd-btn" onClick={() => setSel(null)}>Show everything</button> : null}
        </div>
        <div style={{ position: "relative", width: CHART_W, height: LAYOUT.height }}>
          <svg aria-hidden="true" width={CHART_W} height={LAYOUT.height} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none", fill: "none" }}>
            <path d={paths.faint || "M0 0"} stroke={C.textMuted} strokeWidth="1" opacity="0.07" />
            <path d={paths.idle || "M0 0"} stroke={C.textMuted} strokeWidth="1" opacity="0.22" />
            <path d={paths.hot || "M0 0"} stroke={C.text} strokeWidth="1.75" />
            <path d={paths.bad || "M0 0"} stroke={C.amber} strokeWidth="2" />
          </svg>
          {COLS.map((c, i) => <div key={c.id} style={{ position: "absolute", left: colX(i), top: 0, width: NODE_W }}><div style={{ ...cap, color: C.text }}>{c.title}</div><div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 2 }}>{c.sub}</div></div>)}
          {LAYOUT.heads.map((h) => <div key={h.text} style={{ ...cap, position: "absolute", left: h.x, top: h.y + 10, width: NODE_W }}>{h.text.toUpperCase()}</div>)}
          {MAP.parts.filter((p) => LAYOUT.pos[p.id]).map((p) => node(p, { position: "absolute", left: LAYOUT.pos[p.id].x, top: LAYOUT.pos[p.id].y, width: NODE_W }))}
        </div>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 12, fontSize: 12, color: C.textSub }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Dot col={C.green} />Working</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Dot col={C.red} />Where a problem started</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Dot col={C.amber} />Affected by it, not broken itself</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Dot col={C.textMuted} />Not tested</span>
        </div>
      </div>
      <aside style={{ flex: "1 1 300px", minWidth: 0, border: "1px solid " + C.border, borderRadius: 12, padding: 16, boxSizing: "border-box", background: C.surface, position: "sticky", top: 12, maxHeight: "calc(100vh - 24px)", overflowY: "auto" }}>
        <Panel part={selPart} health={health} errs={errs} onPick={pick} />
      </aside>
    </div>

    <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 16 }}>
      {[["The team fixes on its own", "A fault in the app’s code, a job that stopped, a failed deploy. A specialist writes the fix, the Reviewer reads it, and it passes every check before it goes live. At most 4 a day."],
        ["Nothing waits for you", "The team accepts its own work once the Reviewer agrees and every check is green, live database changes included. It never deletes climbers’ data, spends money, or changes sign-in, legal text or its own rules: those are set aside, and you can ignore them."],
        ["Nothing is hidden", "Every fix stays on this page for a day with what was changed, and each one can be taken back. Pause stops any new agent from starting."]].map(([t, b]) =>
        <div key={t} style={{ flex: "1 1 240px", border: "1px solid " + C.borderLight, borderRadius: 10, padding: "12px 14px" }}>
          <div style={{ fontSize: 13, fontWeight: 700 }}>{t}</div><div style={{ fontSize: 12.5, lineHeight: 1.5, color: C.textSub, marginTop: 4 }}>{b}</div>
        </div>)}
    </div>
  </div>;
}
