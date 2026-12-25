import type { LogEntry } from "../types/app.ts";
import { NOT_A_COMPLETION } from "../../lib/ticks.js";
import { DLOCALE, summitedLog } from "../../ClimbMatchCore.jsx";
import type { C as Palette } from "../../ClimbMatchCore.jsx";
import { FONT_MONO } from "../../lib/fonts.js";

/** What the strip reads off a logged climb: its day, and how it ended. */
export type LogMonthStripLog = Pick<LogEntry, "date" | "tickType" | "summited">;

export interface LogMonthStripProps {
  /** The climbs the Completed list can show (a log whose climb did not load is left out by the caller). */
  logs: ReadonlyArray<LogMonthStripLog>;
  C: typeof Palette;
  /** The month the list is narrowed to, "YYYY-MM", or null for every month. */
  month: string | null;
  onPick: (month: string | null) => void;
}

/* THE MONTH STRIP (owner 2026-12-16, mock-up approved; "signature looks" round, third piece). The Logbook's
   Climbing days card as twelve months you can tap: the last twelve, this month on the right. Each climb is one
   mark stacked in its month, a triangle for a summit, a dot for a send and a ring for an attempt (a tick in
   NOT_A_COMPLETION that did not reach the top), read off the log's own date and tick and nothing else.
   Tapping a month narrows the Completed list under it to that month; tapping it again, or Show all, undoes it.
   A month with no climbs cannot be tapped. Month letters and names go through the climber's date preference
   (check:date-locale). The 52-week day grid (ClimbDaysHeatmap) stays on profiles and Year in Climbing.
   Nothing here moves. */
const STRIP_MARKS_MAX = 5;

export default function LogMonthStrip({ logs, C, month, onPick }: LogMonthStripProps) {
  const now = new Date();
  const months: { key: string; letter: string; name: string; kinds: ("summit" | "sent" | "attempt")[] }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getFullYear(), now.getMonth() - i, 1));
    months.push({
      key: d.toISOString().slice(0, 7),
      letter: d.toLocaleDateString(DLOCALE, { month: "narrow", timeZone: "UTC" }),
      name: d.toLocaleDateString(DLOCALE, { month: "long", year: "numeric", timeZone: "UTC" }),
      kinds: [],
    });
  }
  const byKey: Record<string, (typeof months)[number]> = {};
  months.forEach((m) => { byKey[m.key] = m; });
  for (const l of logs) {
    const k = String(l.date || "").slice(0, 7);
    const m = /^\d{4}-\d{2}$/.test(k) ? byKey[k] : undefined;
    if (!m) continue;
    m.kinds.push(summitedLog(l) ? "summit" : NOT_A_COMPLETION.includes(String(l.tickType || "")) ? "attempt" : "sent");
  }
  const rank = { summit: 0, sent: 1, attempt: 2 };
  months.forEach((m) => m.kinds.sort((a, b) => rank[a] - rank[b]));
  const mark = (kind: "summit" | "sent" | "attempt", size: number) =>
    kind === "summit" ? <span style={{ width: size, height: size, background: C.brand, clipPath: "polygon(50% 0, 100% 100%, 0 100%)", flexShrink: 0 }} />
    : kind === "sent" ? <span style={{ width: size, height: size, background: C.text, borderRadius: "50%", flexShrink: 0 }} />
    : <span style={{ width: size, height: size, boxSizing: "border-box", border: "2px solid " + C.textMuted, borderRadius: "50%", flexShrink: 0 }} />;
  const picked = month ? byKey[month] : undefined;
  return <div>
    {/* The twelve columns run to the card's own edges (the card pads 12px), so each stays wide enough to tap on a 320px phone. */}
    <div role="group" aria-label="Months" style={{ display: "grid", gridTemplateColumns: "repeat(12, minmax(0, 1fr))", margin: "0 -12px", borderBottom: "1px solid " + C.borderHi }}>
      {months.map((m) => {
        const n = m.kinds.length, on = m.key === month, over = n > STRIP_MARKS_MAX;
        const shown = over ? m.kinds.slice(0, STRIP_MARKS_MAX - 1) : m.kinds;
        return <button key={m.key} type="button" disabled={!n} aria-pressed={on} aria-label={m.name + ", " + n + (n === 1 ? " climb" : " climbs")} onClick={() => onPick(on ? null : m.key)}
          style={{ height: 84, padding: "0 0 6px", background: on ? C.blueBg : "transparent", border: "none", borderTop: "2px solid " + (on ? C.blue : "transparent"), borderRadius: 0, display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", gap: 3, cursor: n ? "pointer" : "default", color: on ? C.text : n ? C.textSub : C.textMuted, minWidth: 0 }}>
          {over ? <span aria-hidden="true" style={{ fontFamily: FONT_MONO, fontSize: 10, lineHeight: 1, color: C.textSub }}>{n}</span> : null}
          <span aria-hidden="true" style={{ display: "flex", flexDirection: "column-reverse", alignItems: "center", gap: 3 }}>{shown.map((k, i) => <span key={i} style={{ display: "flex" }}>{mark(k, 9)}</span>)}</span>
          <span aria-hidden="true" style={{ fontSize: 11, lineHeight: 1, fontWeight: on ? 700 : 600, marginTop: 2 }}>{m.letter}</span>
        </button>;
      })}
    </div>
    <div aria-hidden="true" style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", marginTop: 9, fontSize: 11.5, color: C.textMuted }}>
      {([["summit", "Summit"], ["sent", "Sent"], ["attempt", "Attempt"]] as const).map((x) => <span key={x[0]} style={{ display: "flex", alignItems: "center", gap: 6 }}>{mark(x[0], 9)}{x[1]}</span>)}
    </div>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 6, minHeight: 32, fontSize: 12.5, color: C.textSub }}>
      <span>{picked ? "Showing " + picked.name + "." : months.some((m) => m.kinds.length) ? "Tap a month to see only its climbs." : "No climbs in the last 12 months."}</span>
      {picked ? <button type="button" onClick={() => onPick(null)} style={{ minHeight: 32, padding: "5px 12px", borderRadius: 8, border: "1px solid " + C.border, background: C.surface, color: C.text, fontSize: 12.5, fontWeight: 700, cursor: "pointer", flexShrink: 0 }}>Show all</button> : null}
    </div>
  </div>;
}
