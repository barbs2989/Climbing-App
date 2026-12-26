import { useAreaLatestReports, useAreaLatestReportRows } from "../../lib/db";
import { tripRowToActivity } from "../../lib/tripReportRow.js";
import { areaHazards } from "../../lib/areaHazards.js";
import { shortDate, RECENT_DAYS } from "../../ClimbMatchCore.jsx";
import ActionIcon from "./ActionIcon.tsx";
import Chevron from "./Chevron.tsx";
import type { C as Palette } from "../../ClimbMatchCore.jsx";

export interface AreaReportsLineProps {
  area: { id: string };
  /** Takes the climber down to Latest from this area, with its whole list open. */
  onJump: () => void;
  C: typeof Palette;
}

/* ALL REPORTS FROM THIS AREA, near the top of an area page (owner, 2026-12-24: first only recent hazards, then "show all
   reports from the area"). Latest from this area sits at the foot, a long scroll away; this row counts every public
   report and logged climb under the area and opens the full list there. Under its name it gives the newest one's date,
   or, in red, the hazards reported in the last RECENT_DAYS days. It asks for the card's own first page (4 rows, no
   filter), so the two share their reads and one answer. Nothing while the area has neither, while loading, or on a
   failed read: the card itself reports the failure and offers Retry. */
export default function AreaReportsLine({ area, onJump, C }: AreaReportsLineProps) {
  const q = useAreaLatestReports(area.id, 4);
  const data = q.isPlaceholderData ? null : q.data;
  const ids = ((data && data.ids) || []) as string[];
  const rowsQ = useAreaLatestReportRows(ids);
  const all = (data && data.totalAll) || 0;
  const { count: haz, tags } = areaHazards(((data && data.recentTags) || []) as string[][]);
  if (!all && !haz) return null;
  const first = ids.length && !rowsQ.isPlaceholderData && rowsQ.data ? rowsQ.data[0] : null;
  const newest = first ? (tripRowToActivity(first, null) as { date?: string | null }).date : null;
  const sub = haz ? "Hazards in the last " + RECENT_DAYS + " days: " + tags.slice(0, 3).map(t => t[0]).join(", ") + (tags.length > 3 ? " and " + (tags.length - 3) + " more" : "")
    : newest ? "Newest: " + shortDate(newest) : "";
  return (
    <button onClick={onJump} style={{ width: "100%", minHeight: 52, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 12, marginBottom: 12, padding: "8px 16px", borderRadius: 12, border: "1px solid " + (haz ? C.red + "55" : "transparent"), background: haz ? C.redBg : C.card, color: C.text, textAlign: "left", cursor: "pointer" }}>
      {haz ? <span aria-hidden="true" style={{ display: "flex", flexShrink: 0, color: C.red }}><ActionIcon name="alert" size={17} color="currentColor" /></span> : null}
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 14, fontWeight: 700, lineHeight: 1.35 }}>{all ? "All reports from this area" : "Hazards reported in this area"}</span>
        {sub ? <span style={{ display: "block", fontSize: 12, fontWeight: 600, lineHeight: 1.4, marginTop: 1, color: haz ? C.text : C.textSub, overflowWrap: "anywhere" }}>{sub}</span> : null}
      </span>
      {all ? <span style={{ flexShrink: 0, fontSize: 14, fontWeight: 700 }}>{all.toLocaleString()}</span> : null}
      <span aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}><Chevron size={16} color="currentColor" /></span>
    </button>
  );
}
