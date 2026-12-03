import { C, SUB_LABEL, ago } from "../../ClimbMatchCore.jsx";

/** One report as this line reads it: when, and the condition tags the climber picked. */
export interface IceFormationReport { date?: string | null; condTags?: string[] | null }
export interface IceFormationLineProps {
  activity: IceFormationReport[];
  /** The reports could not be read: say so, never "no recent report". */
  reportsUnavailable: boolean;
  /** Opens the Conditions tab, where the reports and the forecast are. */
  onSeeConditions: () => void;
}

/* The tags a climber picks under FORMATION and PROTECTION & STRUCTURE on an ice report (ClimbMatchCore.jsx, the ice
   condition groups), in the order they are offered. Each one answers "is it in?" on its own. */
export const FORMATION_TAGS = ["Fat/fully formed", "Touching down", "Thin", "Forming", "Not in", "Detached/dangerous"];
const GOOD = new Set(["Fat/fully formed", "Touching down"]);

/** The newest report that says how formed the ice is, with the formation tags it picked; null when none does. */
export function latestFormation(activity: IceFormationReport[]): { date: string; tags: string[] } | null {
  let best: { date: string; tags: string[] } | null = null;
  for (const a of activity || []) {
    const tags = (a.condTags || []).filter((t) => FORMATION_TAGS.includes(t));
    if (!tags.length || !a.date) continue;
    if (!best || a.date > best.date) best = { date: a.date, tags };
  }
  return best;
}

/* IS IT IN? (owner, 2026-12-02): the first question about any ice or mixed climb. ONE line on Overview, the newest report
   that says how formed it is and when, linking to the Conditions tab, where the reports and the forecast live. A value
   that links to its section, as the Season fact does; the reports themselves stay on Conditions. No stored formation
   field: a frozen flow changes week to week, so only a dated report can say it. */
export default function IceFormationLine({ activity, reportsUnavailable, onSeeConditions }: IceFormationLineProps) {
  const f = reportsUnavailable ? null : latestFormation(activity);
  const good = !!f && f.tags.some((t) => GOOD.has(t));
  const text = reportsUnavailable ? "Couldn’t load reports, so whether it is in is unknown"
    : f ? f.tags.join(", ") + " · reported " + ago(f.date)
    : "No report yet says how formed it is";
  const col = !f ? C.textMuted : good ? C.green : C.amber;
  return <div style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: "8px 14px", marginBottom: 12, display: "flex", alignItems: "center", gap: 10 }}>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ ...SUB_LABEL, marginBottom: 2 }}>Is it in?</div>
      <div style={{ fontSize: 13, fontWeight: f ? 700 : 400, color: col, lineHeight: 1.45 }}>{text}</div>
    </div>
    <button type="button" onClick={onSeeConditions} aria-label="See conditions and reports" style={{ minHeight: 44, background: "transparent", border: "none", color: C.blue, fontSize: 13, fontWeight: 700, cursor: "pointer", padding: "0 2px", fontFamily: "inherit", whiteSpace: "nowrap" }}>Conditions →</button>
  </div>;
}
