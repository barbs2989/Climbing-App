// "How N points add up" (0357): the climbs behind one climber's number on one Ranks board.
//
// Opened from the value column of a ranking row. Reads rank_breakdown(), which since 0599 returns ONLY the logs the
// viewer may read, each scored by leaderboard()'s own SQL rules, and since 0601 one summary row holding every board's
// number and what those lines add, from the same snapshot. A private log never reaches this file: what private climbs
// add is the summary's total minus its vis, shown as one line and never named. Each opening reads afresh. Following 8a.nu's scorecard (the ascents a score is summed from) and theCrag's
// CPR timeline (the ascent list under a column).
import ListState from "../src/components/ListState.tsx";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { C, shortDate, uElev } from "../ClimbMatchCore.jsx";
import { POP_CLOSE } from "./popupChrome.js";
import { useRankBreakdown } from "./db";
import EmptyState from "../src/components/EmptyState.tsx";

// What backs a climb on Send and Onsight points (0568): a partner or a GPS recording, in full; nothing else.
const TIER = { confirmed: "Partner confirmed · ×1", gps: "GPS recorded · ×1", photo: "Photo only · not counted here", self: "Self-logged · not counted here" };
// The keys a log ranks under, as leaderboard()'s vkeys: sport and trad also rank as rock.
const keysOf = (d) => (d === "sport" || d === "trad") ? [d, "rock"] : [d];
// How each board scores, in a sentence; the rows say how much each climb gave.
const HOW = {
  points: "Only climbs a tagged partner confirmed, or that you recorded with GPS, score here. Each different climb sent scores once, from its best log: 8 + grade² × 0.35 (5.10a counts as 10, each letter a quarter; V, WI and M grades are converted to the same scale). Top rope and Follow score one letter lower.",
  onsight: "An Onsight or Flash that was the first log on the climb scores 10 + grade² × 0.3. As with Send points, only a climb a partner confirmed or a GPS recording backs counts. Sport, trad and bouldering only.",
  sendsYr: "Different climbs sent in the last 12 months.",
  vert: "For each climb finished in the last 12 months: a peak’s gain from the trailhead, else the climb’s length.",
  days: "Different days with a logged climb in the last 12 months.",
  peaksYr: "Different summits in the last 12 months: a Summit tick, or a climb you topped out on.", peaksLife: "Different summits: a Summit tick, or a climb you topped out on.",
  classics_b: "Different classic climbs sent.",
  /* 0663: the month boards start again on the 1st, and count every logged climb, as Days and Vert do. */
  sendsMo: "Different climbs sent since the 1st of this month.",
  vertMo: "For each climb finished since the 1st of this month: a peak’s gain from the trailhead, else the climb’s length.",
  daysMo: "Different days with a logged climb since the 1st of this month.",
};

// One line per scoring item for this board: {key, r | day, val}. Since 0599 every row is one the viewer may read;
// private logs never reach the client, and what they add comes from the summary row (0601, below).
function itemsFor(board, rows) {
  const sent = rows.filter((r) => r.sent);
  const bestPer = (list, score) => { const m = new Map(); list.forEach((r) => { const o = m.get(r.route_key); if (!o || score(r) > score(o)) m.set(r.route_key, r); }); return [...m.values()]; };
  const one = (r, val) => ({ key: r.log_id, r, val });
  if (board === "points") return bestPer(sent, (r) => +r.send_pts).filter((r) => +r.send_pts > 0).map((r) => one(r, +r.send_pts)).sort((a, b) => b.val - a.val);
  if (board === "onsight") return rows.filter((r) => +r.onsight_pts > 0).map((r) => one(r, +r.onsight_pts)).sort((a, b) => b.val - a.val);
  if (board === "sendsYr") return bestPer(sent.filter((r) => r.recent), (r) => r.date_climbed || "").map((r) => one(r, 1));
  if (board === "sendsMo") return bestPer(sent.filter((r) => r.this_mo), (r) => r.date_climbed || "").map((r) => one(r, 1));
  if (board === "vertMo") return sent.filter((r) => r.this_mo && +r.climb_ft > 0).map((r) => one(r, +r.climb_ft));
  if (board === "classics_b") return bestPer(sent.filter((r) => r.classic), (r) => r.date_climbed || "").map((r) => one(r, 1));
  if (board === "vert") return sent.filter((r) => r.recent && +r.climb_ft > 0).map((r) => one(r, +r.climb_ft));
  if (board === "peaksYr" || board === "peaksLife") { const m = new Map(); rows.filter((r) => r.peak_key && (board === "peaksLife" || r.recent)).forEach((r) => { if (!m.has(r.peak_key)) m.set(r.peak_key, r); }); return [...m.values()].map((r) => one(r, 1)); }
  if (board === "days" || board === "daysMo") {
    const m = new Map(); rows.filter((r) => board === "daysMo" ? r.this_mo : r.recent).forEach((r) => { const o = m.get(r.day_key) || { key: r.day_key, rs: [] }; o.rs.push(r); m.set(r.day_key, o); });
    return [...m.values()].map((o) => ({ key: o.key, day: o, val: 1 }));
  }
  return [];
}

export default function RankBreakdown({ target, onClose, boardBehind }) {
  /* This opening's own id: one per target (a tap makes a new target object), made HERE so no caller can leave it out and
     put every opening back on one shared query. A caller's openedAt is used when given (tests seed by it). */
  /* Held in a ref keyed by the target object: React may drop a useMemo value, and a new id mid-opening would start a new read. */
  const openRef = useRef({ target: null, id: null });
  if (openRef.current.target !== target) openRef.current = { target, id: target ? (target.openedAt || Date.now() + Math.random()) : null };
  const opening = openRef.current.id;
  const q = useRankBreakdown({ userId: target && target.userId, areaId: target && target.areaId, enabled: !!target, version: target && target.version, opening });
  /* The server's number for this board and type, once this opening's read has landed; when it differs from the number
     the board showed at the tap, the board is asked to re-read so the row behind the sheet catches up. */
  /* The query is this opening's alone (its key holds the opening's time; nothing is cached between openings), so any data
     is this opening's read. */
  const fresh = !!q.data;
  const sumNow = fresh && q.data ? q.data.find((r) => r.hidden && r.summary) : null;
  const serverTotal = sumNow && target && sumNow.summary[target.disc] && sumNow.summary[target.disc][target.board] ? Number(sumNow.summary[target.disc][target.board].total) : null;
  const tapped = target ? target.totalNum : null, onNewer = target ? target.onNewer : null;
  /* the sheet's number differs from the row and the board's re-read failed: say the row may be behind (it keeps its rows) */
  const rowBehind = serverTotal != null && typeof tapped === "number" && Math.round(serverTotal) !== Math.round(tapped) && !!boardBehind;
  /* at most ONCE per opening (target is one object per tap): a lasting difference must not re-read the board on every refetch */
  const askedFor = useRef(null);
  useEffect(() => { if (serverTotal != null && typeof tapped === "number" && Math.round(serverTotal) !== Math.round(tapped) && onNewer && askedFor.current !== target) { askedFor.current = target; onNewer(); } }, [serverTotal, tapped, onNewer, target]);
  if (!target) return null;
  const { board, disc, name, isMe, label, total, fmt, suffix } = target;
  /* 0601: the server sends, with the lines, ONE summary row (hidden) holding every board's number and what the visible
     lines add, from the same snapshot with exact numerics. The Total, the title and the private line all come from it,
     so the sheet adds up whatever the board on screen last read; a private log itself is never sent (0599). */
  const data = fresh ? (q.data || []) : [];
  const sumRow = data.find((r) => r.hidden && r.summary);
  const S = sumRow && sumRow.summary && sumRow.summary[disc] ? sumRow.summary[disc][board] : null;
  const rows = data.filter((r) => !r.hidden && (disc === "all" || keysOf(r.disc).includes(disc)));
  const items = itemsFor(board, rows);
  /* Send points: the logs sent that scored nothing here (no partner confirmation and no GPS track), named so a climber sees why. */
  const unscored = board === "points" ? (() => { const m = new Map(); rows.filter((r) => r.sent && !(+r.send_pts > 0)).forEach((r) => { if (!m.has(r.route_key) && !items.some((x) => x.r && x.r.route_key === r.route_key)) m.set(r.route_key, r); }); return [...m.values()]; })() : [];
  const vertBoard = board === "vert" || board === "vertMo";
  const countBoard = board !== "points" && board !== "onsight" && !vertBoard;
  const valText = (v) => v == null ? "" : board === "points" || board === "onsight" ? (Math.round(v * 10) / 10).toLocaleString() + " pts" : vertBoard ? uElev(v) : "";
  /* What private climbs add = the board's number minus what the visible lines add, both from the server's one snapshot.
     A points remainder under a twentieth of a point is the board's own rounding, not a private climb. */
  const privAdd = S && S.priv ? Number(S.total) - Number(S.vis) : 0;
  const showPriv = countBoard ? privAdd >= 1 : privAdd >= 0.05;
  const totalNum = S ? Number(S.total) : null;
  const totalText = totalNum == null ? total : vertBoard ? uElev(totalNum) : countBoard ? String(totalNum) : totalNum.toLocaleString();
  const totalFmt = totalNum == null ? fmt : totalText + (suffix ? " " + suffix : "");

  const title = "How " + (isMe ? "you got " : name + " got ") + totalText + " " + label.toLowerCase();
  const line = (x) => {
    if (x.day) { const rs = x.day.rs; return <div key={x.key} style={{ padding: "8px 0", borderTop: "1px solid " + C.borderLight }}><div style={{ fontSize: 13.5, fontWeight: 700, color: C.text }}>{shortDate(rs[0].date_climbed)}</div><div style={{ fontSize: 12, color: C.textMuted, marginTop: 2 }}>{rs.map((r) => r.route_name).join(" · ")}</div></div>; }
    const r = x.r;
    return <div key={x.key} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "8px 0", borderTop: "1px solid " + C.borderLight }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 700, color: C.text }}>{r.route_name}{r.grade ? <span style={{ fontWeight: 600, color: C.textSub }}>{" · " + r.grade}</span> : null}</div>
        <div style={{ fontSize: 12, color: C.textMuted, marginTop: 2, lineHeight: 1.4 }}>{[r.date_climbed ? shortDate(r.date_climbed) : "", r.tick_type, r.area_name].filter(Boolean).join(" · ")}</div>
        {(board === "points" || board === "onsight") ? <div style={{ fontSize: 11.5, color: (r.tier === "confirmed" || r.tier === "gps") ? C.green : C.amber, marginTop: 2 }}>{TIER[r.tier] || ""}</div> : null}
      </div>
      {valText(x.val) ? <div style={{ flexShrink: 0, fontSize: 13.5, fontWeight: 700, color: C.blue, fontVariantNumeric: "tabular-nums" }}>{valText(x.val)}</div> : null}
    </div>;
  };
  return createPortal(<div onClick={onClose} tabIndex={-1} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }} role="dialog" aria-modal="true" aria-label={title} style={{ position: "fixed", inset: 0, background:C.scrimStrong, zIndex: 100001, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "72px 12px 32px", overflowY: "auto", overscrollBehavior: "contain" }}>
    <div onClick={(e) => e.stopPropagation()} style={{ background: C.surface, borderRadius: 18, width: "100%", maxWidth: 460, border: "1px solid " + C.border, overflow: "hidden" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "16px 16px", borderBottom: "1px solid " + C.border }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: C.text }}>{title}</div>
        <button onClick={onClose} aria-label="Close" style={POP_CLOSE}>{"✕"}</button>
      </div>
      <div style={{ padding: "12px 16px 16px" }}>
        {HOW[board] ? <div style={{ fontSize: 12, color: C.textSub, lineHeight: 1.55, marginBottom: 6 }}>{HOW[board]}</div> : null}
        {rowBehind ? <div style={{ fontSize: 12, color: C.amber, lineHeight: 1.45, marginBottom: 6 }}>This number has changed since the board loaded, and the board couldn’t refresh: its row may be behind.</div> : null}
        <ListState C={C} loading={!fresh} loadingLabel="Loading climbs…" failed={!!(q.isError && !q.data && !q.isFetching)} style={{padding: "16px 0"}} whenFailed={<div style={{ fontSize: 13, color: C.amber, padding: "16px 0" }}>Couldn’t load the climbs behind this number.{" "}<button onClick={() => q.refetch()} style={{ minHeight: 44, padding: "0 4px", background: "none", border: "none", color: C.blue, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Try again</button></div>} empty={!items.length && !unscored.length && !showPriv} whenEmpty={<EmptyState C={C} icon="chart">No logged climb counts toward this board yet.</EmptyState>}>{() => <div>
            {items.map(line)}
            {showPriv ? <div style={{ display: "flex", gap: 12, padding: "8px 0", borderTop: "1px solid " + C.borderLight }}><div style={{ flex: 1, fontSize: 13, color: C.textMuted, lineHeight: 1.45 }}>{countBoard ? privAdd + " more " + (board === "days" || board === "daysMo" ? (privAdd === 1 ? "day" : "days") : (privAdd === 1 ? "climb" : "climbs")) + (isMe ? " you keep private." : " they keep private — counted, but not shown to you.") : (isMe ? "Climbs you keep private add the rest." : "Climbs they keep private add the rest — counted, but not shown to you.")}</div>{countBoard ? null : <div style={{ flexShrink: 0, fontSize: 13.5, fontWeight: 700, color: C.textMuted, fontVariantNumeric: "tabular-nums" }}>{valText(privAdd)}</div>}</div> : null}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0 0", borderTop: "2px solid " + C.border, fontSize: 14, fontWeight: 800, color: C.text }}><span>Total</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{totalFmt}</span></div>
            {unscored.length ? <div style={{ marginTop: 16 }}><div style={{ fontSize: 11, fontWeight: 700, color: C.label, letterSpacing: 0.4, textTransform: "uppercase" }}>Not counted here</div><div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.45, marginTop: 3 }}>No partner confirmed these logs and no GPS track backs them, so they score nothing on Send points. They still count on the other boards.</div>{unscored.map((r) => line({ key: "u" + r.log_id, r, val: null, hidden: false }))}</div> : null}
          </div>}</ListState>
      </div>
    </div>
  </div>, document.body);
}
