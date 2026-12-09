// "How N points add up" (0357): the climbs behind one climber's number on one Ranks board.
//
// Opened from the value column of a ranking row. Reads rank_breakdown(), which since 0599 returns ONLY the logs the
// viewer may read, each scored by leaderboard()'s own SQL rules. A private log never reaches this file: what private
// climbs add is the row's number (totalNum, re-read from the board as the sheet opens) minus what these lines add up
// to, shown as one line and never named. Following 8a.nu's scorecard (the ascents a score is summed from) and theCrag's
// CPR timeline (the ascent list under a column).
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { C, shortDate, uElev } from "../ClimbMatchCore.jsx";
import { POP_CLOSE } from "./popupChrome.js";
import { useRankBreakdown } from "./db";
import LoadingRows from "../src/components/LoadingRows.tsx";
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
};

// One line per scoring item for this board: {key, r | day, val}. Since 0599 every row is one the viewer may read;
// private logs never reach the client, and what they add is the board's number minus these lines (below).
function itemsFor(board, rows) {
  const sent = rows.filter((r) => r.sent);
  const bestPer = (list, score) => { const m = new Map(); list.forEach((r) => { const o = m.get(r.route_key); if (!o || score(r) > score(o)) m.set(r.route_key, r); }); return [...m.values()]; };
  const one = (r, val) => ({ key: r.log_id, r, val });
  if (board === "points") return bestPer(sent, (r) => +r.send_pts).filter((r) => +r.send_pts > 0).map((r) => one(r, +r.send_pts)).sort((a, b) => b.val - a.val);
  if (board === "onsight") return rows.filter((r) => +r.onsight_pts > 0).map((r) => one(r, +r.onsight_pts)).sort((a, b) => b.val - a.val);
  if (board === "sendsYr") return bestPer(sent.filter((r) => r.recent), (r) => r.date_climbed || "").map((r) => one(r, 1));
  if (board === "classics_b") return bestPer(sent.filter((r) => r.classic), (r) => r.date_climbed || "").map((r) => one(r, 1));
  if (board === "vert") return sent.filter((r) => r.recent && +r.climb_ft > 0).map((r) => one(r, +r.climb_ft));
  if (board === "peaksYr" || board === "peaksLife") { const m = new Map(); rows.filter((r) => r.peak_key && (board === "peaksLife" || r.recent)).forEach((r) => { if (!m.has(r.peak_key)) m.set(r.peak_key, r); }); return [...m.values()].map((r) => one(r, 1)); }
  if (board === "days") {
    const m = new Map(); rows.filter((r) => r.recent).forEach((r) => { const o = m.get(r.day_key) || { key: r.day_key, rs: [] }; o.rs.push(r); m.set(r.day_key, o); });
    return [...m.values()].map((o) => ({ key: o.key, day: o, val: 1 }));
  }
  return [];
}

export default function RankBreakdown({ target, onClose }) {
  const q = useRankBreakdown({ userId: target && target.userId, areaId: target && target.areaId, enabled: !!target, version: target && target.version });
  /* Re-read the climbs as the sheet opens too: rows cached from an earlier opening may hold a log since made private. */
  const openedAt = target && target.openedAt, refetchRows = q.refetch;
  useEffect(() => { if (openedAt) refetchRows({ cancelRefetch: false }); }, [openedAt, refetchRows]);
  if (!target) return null;
  const { board, disc, name, isMe, label, total, fmt, totalNum, boardFresh } = target;
  /* both reads must postdate the opening: the board (boardFresh) and these rows (not still fetching, not failed, updated
     since the sheet opened) */
  const rowsUnavailable = q.isError;
  const rowsFresh = !q.isFetching && !rowsUnavailable && (!openedAt || q.dataUpdatedAt >= openedAt);
  const rows = (q.data || []).filter((r) => disc === "all" || keysOf(r.disc).includes(disc));
  const items = itemsFor(board, rows);
  /* Send points: the climbs sent that scored nothing here (no partner confirmation and no GPS track), named so a climber sees why. */
  const unscored = board === "points" ? (() => { const m = new Map(); rows.filter((r) => r.sent && !(+r.send_pts > 0)).forEach((r) => { if (!m.has(r.route_key) && !items.some((x) => x.r && x.r.route_key === r.route_key)) m.set(r.route_key, r); }); return [...m.values()]; })() : [];
  /* WHAT PRIVATE CLIMBS ADD (0599): the board's number for this row minus what the visible lines add up to. No private
     log is sent, so nothing here can tie one to a visible climb; the value is what the board and the lines already imply.
     Points show to a tenth, so a rounding gap under half a point is not a private line. */
  /* Summed in whole thousandths: a float sum like 92.49999999999999 must round as Postgres' exact numeric 92.5 does. */
  const sumMilli = (list) => list.reduce((s, x) => s + Math.round(Number(x.val) * 1000), 0) / 1000;
  const visSum = sumMilli(items);
  /* The board's points are a rounded whole number, so they are compared with the visible lines ROUNDED: a remainder is
     shown only when it is a whole point or more, never a half point that rounding made. While the board is being
     re-read (the sheet just opened), no private line is drawn from a number that may be stale. */
  /* Rounded the way the BOARD rounds: one round per key, so Onsight on All (rock + bouldering, rounded apart, 0568)
     rounds the two sums apart too, never a phantom 1 point. */
  const sumOf = (pred) => sumMilli(items.filter((x) => x.r && pred(x.r)));
  const roundsTo = board === "onsight" && disc === "all"
    ? Math.round(sumOf((r) => r.disc === "sport" || r.disc === "trad" || r.disc === "rock")) + Math.round(sumOf((r) => r.disc === "bouldering"))
    : (board === "points" || board === "onsight") ? Math.round(visSum) : visSum;
  const known = boardFresh !== false && rowsFresh && typeof totalNum === "number" && isFinite(totalNum);
  const privVal = known ? Math.max(0, Math.round(totalNum - roundsTo)) : 0;
  /* shown to a tenth (points, onsight) so the column adds up to the Total exactly; drawn only when it is a whole unit */
  const privTenth = totalNum - visSum;
  const privShown = (board === "points" || board === "onsight") ? (privTenth >= 0.5 ? privTenth : privVal) : privVal;
  /* The private line is HELD BACK (not known) while a read runs, after one failed, or when the climber has left the board.
     Then the gap between the visible lines and the Total is still SAID, never left as a column that does not add up, and
     never shown as an empty account. */
  const coveredBy = (board === "points" || board === "onsight") ? Math.round(visSum) : visSum;
  const gapUnknown = !known && typeof totalNum === "number" && isFinite(totalNum) && totalNum > coveredBy;
  const checking = gapUnknown && !target.gone && !target.boardError && !rowsUnavailable && (q.isFetching || q.isPending || !!target.boardChecking);
  const countBoard = board !== "points" && board !== "onsight" && board !== "vert";
  const valText = (v) => v == null ? "" : board === "points" || board === "onsight" ? (Math.round(v * 10) / 10).toLocaleString() + " pts" : board === "vert" ? uElev(v) : "";
  const title = "How " + (isMe ? "you got " : name + " got ") + total + " " + label.toLowerCase();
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
        {q.isError ? <div style={{ fontSize: 13, color: C.amber, padding: "16px 0" }}>Couldn’t load the climbs behind this number. Try again in a moment.</div>
          : q.isPending ? <LoadingRows C={C} label="Loading climbs…" style={{padding: "16px 0"}}/>
          : !items.length && !unscored.length && !privVal && !gapUnknown ? <EmptyState C={C} icon="chart">No logged climb counts toward this board yet.</EmptyState>
          : <div>
            {items.map(line)}
            {gapUnknown ? <div style={{ padding: "8px 0", borderTop: "1px solid " + C.borderLight, fontSize: 13, color: C.textMuted, lineHeight: 1.45 }}>{target.gone ? "No longer on this board — these numbers are from when you opened it." : checking ? "Checking what private climbs add…" : "Couldn’t check what private climbs add. Try again in a moment."}</div> : null}
            {privVal > 0 ? <div style={{ display: "flex", gap: 12, padding: "8px 0", borderTop: "1px solid " + C.borderLight }}><div style={{ flex: 1, fontSize: 13, color: C.textMuted, lineHeight: 1.45 }}>{countBoard ? privVal + " more " + (board === "days" ? (privVal === 1 ? "day" : "days") : (privVal === 1 ? "climb" : "climbs")) + (isMe ? " you keep private." : " they keep private — counted, but not shown to you.") : (isMe ? "Climbs you keep private add the rest." : "Climbs they keep private add the rest — counted, but not shown to you.")}</div>{countBoard ? null : <div style={{ flexShrink: 0, fontSize: 13.5, fontWeight: 700, color: C.textMuted, fontVariantNumeric: "tabular-nums" }}>{valText(privShown)}</div>}</div> : null}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0 0", borderTop: "2px solid " + C.border, fontSize: 14, fontWeight: 800, color: C.text }}><span>Total</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{fmt}</span></div>
            {unscored.length ? <div style={{ marginTop: 16 }}><div style={{ fontSize: 11, fontWeight: 700, color: C.label, letterSpacing: 0.4, textTransform: "uppercase" }}>Not counted here</div><div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.45, marginTop: 3 }}>No partner confirmed these logs and no GPS track backs them, so they score nothing on Send points. They still count on the other boards.</div>{unscored.map((r) => line({ key: "u" + r.log_id, r, val: null, hidden: false }))}</div> : null}
          </div>}
      </div>
    </div>
  </div>, document.body);
}
