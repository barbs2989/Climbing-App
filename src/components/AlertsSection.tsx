import ListState from "./ListState.tsx";
import { alertsForDay, normAlerts, alertLevel } from "../../lib/alpineConditions.js";
import { BOX, RETRY, MUTED, windowLabel } from "../../lib/alpineConditionsShared.js";
import DayHead from "./DayHead.tsx";
import type { DayHeadNav } from "./DayHead.tsx";
import type { ForecastBoxRead } from "./ForecastBox.tsx";
import { C } from "../../ClimbMatchCore.jsx";

/* WEATHER ALERTS for the selected day: each alert exactly as issued (its event name, severity and window), and
   its WHAT line verbatim in the units it was issued in -- not paraphrased, because a paraphrase of a wind speed
   is a wrong wind speed. Outside the US nothing is checked, and it says so; a failed read is "not measured";
   a day with no alert says that none is not an all-clear. */
export interface AlertsSectionProps {
  /** The card's per-day summary; only its date is read. */
  day: { date: string };
  dayLabel: string;
  nav: DayHeadNav;
  /** null while loading; `outside` marks a place the US alert service does not cover. */
  alerts: ForecastBoxRead<{ outside?: boolean }> | null;
  /** The raw forecast the alert windows are read in the clock of. */
  fc: object;
  onRetry: () => void;
}
type AlertsSectionAlert = ReturnType<typeof normAlerts>[number];
export default function AlertsSection({ day, dayLabel, nav, alerts, fc, onRetry }: AlertsSectionProps) {
  const list = alerts && alerts.data && !alerts.data.outside ? alertsForDay(normAlerts(alerts.data), day.date, fc) : [];
  return <div style={{...(BOX),border:"none",boxShadow:"none"}}>
    <DayHead title="WEATHER ALERTS" dayLabel={dayLabel} nav={nav} />
    <ListState C={C} loading={!alerts} loadingLabel="Loading weather alerts…" failed={!!alerts && !!alerts.error} whenFailed="Couldn’t load weather alerts, so they are not measured. This is not a report of none." onRetry={onRetry} retryStyle={RETRY} empty={!!alerts && !alerts.error && !!alerts.data.outside} whenEmpty={<div style={MUTED}>Weather alerts are only checked for places in the United States. Nothing was checked for this route.</div>}>{() => !list.length ? <div style={MUTED}>{"No weather alert is in effect for this area " + (dayLabel === "Today" ? "today" : "on " + dayLabel) + "."}</div>
      : <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>{list.map(function (a: AlertsSectionAlert, i: number) {
        const col = alertLevel(a) === "warn" ? C.red : C.amber;
        return <div key={a.id + i} style={{ background: C.surface, border: "1px solid " + col + "77", borderRadius: 12, padding: "8px 12px" }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: col }}>{a.event}</div>
          <div style={{ fontSize: 12, color: C.text, marginTop: 2 }}>{windowLabel(fc, a)}</div>
          <div style={{ fontSize: 12, color: C.textMuted, marginTop: 2 }}>{[a.severity + " severity", a.urgency, a.certainty].filter(Boolean).join(" · ")}</div>
          {a.what ? <div style={{ fontSize: 12, color: C.textSub, lineHeight: 1.5, marginTop: 4 }}>{"As issued: " + a.what}</div> : null}
        </div>;
      })}</div>}</ListState>
    <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.5, marginTop: 8 }}>Alerts cover a whole zone, not just this route. No alert is not an all-clear.</div>
  </div>;
}
