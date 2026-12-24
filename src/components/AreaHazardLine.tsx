import { useAreaLatestReports } from "../../lib/db";
import { isHazardTag, RECENT_DAYS } from "../../ClimbMatchCore.jsx";
import ActionIcon from "./ActionIcon.tsx";
import Chevron from "./Chevron.tsx";
import type { C as Palette } from "../../ClimbMatchCore.jsx";

export interface AreaHazardLineProps {
  area: { id: string };
  /** Takes the climber down to Latest from this area. */
  onJump: () => void;
  C: typeof Palette;
}

/* RECENT HAZARD REPORTS, near the top of an area page (owner, 2026-12-24). Latest from this area sits at the foot, so
   its red badge was a long scroll away; this line says the same count up top and jumps down to the card. It asks for
   the card's own first page (4 rows, no filter), so the two share one read and one answer. Nothing while there are no
   recent hazards, while loading, or on a failed read: the card itself reports the failure and offers Retry. */
export default function AreaHazardLine({ area, onJump, C }: AreaHazardLineProps) {
  const q = useAreaLatestReports(area.id, 4);
  const tags = (!q.isPlaceholderData && q.data && q.data.recentTags || []) as string[][];
  const n = tags.filter(ts => ts.some(t => isHazardTag(String(t)))).length;
  if (!n) return null;
  return (
    <button onClick={onJump} style={{ width: "100%", minHeight: 44, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 8, marginBottom: 12, padding: "8px 12px", borderRadius: 12, border: "1px solid " + C.red + "55", background: C.redBg, color: C.text, fontSize: 13, fontWeight: 700, textAlign: "left", cursor: "pointer" }}>
      <span aria-hidden="true" style={{ display: "flex", flexShrink: 0, color: C.red }}><ActionIcon name="alert" size={15} color="currentColor" /></span>
      <span style={{ flex: 1, minWidth: 0 }}>{n + " hazard report" + (n !== 1 ? "s" : "") + " in the last " + RECENT_DAYS + " days"}</span>
      <span aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}><Chevron open size={16} color="currentColor" /></span>
    </button>
  );
}
