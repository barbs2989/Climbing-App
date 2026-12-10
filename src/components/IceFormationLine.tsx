import { C, SUB_LABEL, ago, isRecent, normTag } from "../../ClimbMatchCore.jsx";

/** One report as this line reads it: when, and the condition tags the climber picked. */
export interface IceFormationReport { date?: string | null; condTags?: string[] | null }
export interface IceFormationLineProps {
  activity: IceFormationReport[];
  /** The reports could not be read: say so, never "no recent report". */
  reportsUnavailable: boolean;
  /** Opens the Conditions tab (the forecast and the flags). */
  onSeeConditions: () => void;
}

/* The tags that answer "is it in?", as a climber picks them on a report (ClimbMatchCore.jsx, the condition groups):
   on ICE, FORMATION and PROTECTION & STRUCTURE; on MIXED, its own Ice group ("Ice formed", "Thin ice", "Verglas",
   "No ice"). A mixed report never carries the ice tags, so reading only those left every mixed route at "no report"
   (review of #4197). */
export const FORMATION_TAGS = ["Fat/fully formed", "Touching down", "Thin", "Forming", "Not in", "Detached/dangerous", "Ice formed", "Thin ice", "Verglas", "No ice"];
const GOOD = new Set(["Fat/fully formed", "Touching down", "Ice formed"]);
/* A report that says the ice is dangerous, not there, or only thin or still forming, is never green, whatever else it
   says beside it: "Ice formed, Thin ice" drew green (second review of #4213). */
const DANGER = new Set(["Detached/dangerous"]);
const NOT_GOOD = new Set(["Not in", "No ice", "Thin", "Thin ice", "Forming", "Verglas"]);

/** The newest report that says how formed the ice is, with the formation tags it picked; null when none does. */
export function latestFormation(activity: IceFormationReport[]): { date: string; tags: string[] } | null {
  let best: { date: string; tags: string[] } | null = null;
  for (const a of activity || []) {
    /* normTag, as buildConsensus reads every tag: a tag stored in another case still counts. */
    const tags = (a.condTags || []).map((t) => normTag(t)).filter((t) => FORMATION_TAGS.includes(t));
    if (!tags.length || !a.date) continue;
    if (!best || a.date > best.date) best = { date: a.date, tags };
  }
  return best;
}

/* IS IT IN? (owner, 2026-12-02): the first question about any ice or mixed climb. ONE line on Overview, the newest report
   that says how formed it is and when, linking to the Conditions tab. A value that links to its section, as the Season
   fact does. No stored formation field: a frozen flow changes week to week, so only a dated report can say it.
   COLOUR: red when the report says the ice is detached or dangerous, amber when it is not in or only thin, green only
   when it is formed and nothing in the same report says otherwise. A report older than RECENT_DAYS keeps its words and
   age but loses the colour, and says it may have changed: a green "Touching down · 2y ago" read as in condition. A
   DANGER report keeps its red however old: a warning must not fade into the page. */
export default function IceFormationLine({ activity, reportsUnavailable, onSeeConditions }: IceFormationLineProps) {
  const f = reportsUnavailable ? null : latestFormation(activity);
  const fresh = !!f && isRecent(f.date);
  const danger = !!f && f.tags.some((t) => DANGER.has(t));
  const good = !!f && !danger && !f.tags.some((t) => NOT_GOOD.has(t)) && f.tags.some((t) => GOOD.has(t));
  const text = reportsUnavailable ? "Couldn’t load reports, so whether it is in is unknown"
    : f ? f.tags.join(", ") + " · reported " + ago(f.date) + (fresh ? "" : ", may have changed since")
    : "No report yet says how formed it is";
  const col = !f ? C.textMuted : danger ? C.red : !fresh ? C.textSub : good ? C.green : C.amber;
  return <div style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: "8px 16px", marginBottom: 12, display: "flex", alignItems: "center", gap: 12 }}>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ ...SUB_LABEL, marginBottom: 2 }}>Is it in?</div>
      <div style={{ fontSize: 13, fontWeight: f && fresh ? 700 : 400, color: col, lineHeight: 1.45 }}>{text}</div>
    </div>
    <button type="button" onClick={onSeeConditions} aria-label="Open the Conditions tab" style={{ minHeight: 44, background: "transparent", border: "none", color: C.blue, fontSize: 13, fontWeight: 700, cursor: "pointer", padding: "0 2px", fontFamily: "inherit", whiteSpace: "nowrap" }}>Conditions →</button>
  </div>;
}
