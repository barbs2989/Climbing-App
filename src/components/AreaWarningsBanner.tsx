import { useAreaWarnings } from "../../lib/db";
import { USE_DB } from "../../lib/supabase";
import { areaWarningLabel, activeAreaWarnings } from "../../lib/areaWarnings.js";
import { localYmd, shortDate } from "../../ClimbMatchCore.jsx";
import type { C as Palette } from "../../ClimbMatchCore.jsx";
import ActionIcon from "./ActionIcon.tsx";

/** One row of area_warnings_at (0662). There is NO contributor field: the read never returns who raised it. */
export interface AreaWarningRow { id: string; area_id: string; area_name?: string | null; kind: string; text: string; starts?: string | null; ends: string; created_at: string }
export interface AreaWarningsBannerProps {
  /** The area whose warnings are read: the area page's own, or the climb's area on a route page. Its ancestors' come with it. */
  areaId: string | null | undefined;
  /** The area the PAGE is: a warning raised on it is not labelled with a place; one from an area above it is. Null on a route page, where every warning names its area. */
  pageAreaId?: string | null;
  C: typeof Palette;
  /** Space below the banner when it draws. */
  mb?: number;
}

// AREA WARNINGS (0662, owner-approved 2026-12-09): the time-limited access and hazard warnings climbers raised on this
// area or any area above it, while they run. Each is "Reported by a climber" with its date and end date -- never a
// name: area_warnings_at returns no contributor column. Drawn under the area page's hero and near the top of a
// climb's Overview. A FAILED read is said as a failed read ("Couldn't check for access warnings"), never as none.
export default function AreaWarningsBanner({ areaId, pageAreaId = null, C, mb = 12 }: AreaWarningsBannerProps) {
  const q = useAreaWarnings(USE_DB && areaId ? String(areaId) : null);
  if (!USE_DB || !areaId) return null;
  if (q.error) return <div role="status" style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.5, margin: "0 0 " + mb + "px" }}>{"Couldn't check for access warnings"}</div>;
  const rows: AreaWarningRow[] = activeAreaWarnings((q.data as AreaWarningRow[] | undefined) || [], localYmd());
  if (!rows.length) return null;
  return <section aria-label={rows.length === 1 ? "Access or hazard warning" : rows.length + " access or hazard warnings"} style={{ background: C.amberBg, border: "1px solid " + C.amber, borderRadius: 12, padding: "12px 13px", margin: "0 0 " + mb + "px" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
      <span aria-hidden="true" style={{ display: "inline-flex", flexShrink: 0 }}><ActionIcon name="alert" size={17} color={C.amber} /></span>
      <span style={{ fontSize: 13, fontWeight: 800, color: C.amber, lineHeight: 1.35 }}>{rows.length === 1 ? "Access & hazard warning" : rows.length + " access & hazard warnings"}</span>
    </div>
    {rows.map((w, i) => {
      const elsewhere = !pageAreaId || String(w.area_id) !== String(pageAreaId);
      return <div key={w.id} style={{ paddingTop: i ? 9 : 2, marginTop: i ? 9 : 0, borderTop: i ? "1px solid " + C.amber + "44" : "none" }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: C.text, lineHeight: 1.4 }}>{areaWarningLabel(w.kind)}{elsewhere && w.area_name ? <span style={{ fontWeight: 600, color: C.textSub }}>{" · on " + w.area_name}</span> : null}</div>
        <div style={{ fontSize: 13, color: C.text, lineHeight: 1.5, marginTop: 2, overflowWrap: "anywhere" }}>{w.text}</div>
        <div style={{ fontSize: 11.5, color: C.textSub, lineHeight: 1.45, marginTop: 3 }}>{"Reported by a climber · " + shortDate(w.created_at) + " · until " + shortDate(w.ends)}</div>
      </div>;
    })}
  </section>;
}
