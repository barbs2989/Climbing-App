import { nearbyPeaksBounds, nearbyPeaksRows } from "../../lib/nearbyPeaks.js";
import { useNearbyPeaks } from "../../lib/db";
import { useMemo } from "react";
import { SL } from "../../lib/areaBrowserParts.jsx";
import { clickable } from "../../lib/clickable";

import type { C as Palette } from "../../ClimbMatchCore.jsx";

export interface NearbyPeaksRow { a: { id: string; name: string; route_count?: number | null }; mi: number }
export interface NearbyPeaksProps {
  area: { id: string; lat?: number | null; lng?: number | null; area_type?: string | null } | null | undefined;
  onJumpToArea: (a: { id: string; name: string; route_count?: number | null }) => void;
  C: typeof Palette;
  /** Formats miles in the climber's units; absent falls back to miles. */
  uDistMi?: (mi: number) => string;
}
export default function NearbyPeaks({ area, onJumpToArea, C, uDistMi }: NearbyPeaksProps) {
  const bounds = nearbyPeaksBounds(area);
  // Called unconditionally — the hook is gated by `enabled: !!bounds`, not by a conditional
  // call, because a hook behind an `if` is the #377 shape check:hooks exists to catch.
  const { data } = useNearbyPeaks(bounds);
  const rows = useMemo(() => nearbyPeaksRows(area, data && data.rows, 6),
    [data, area && area.id, area && area.lat, area && area.lng, area && area.area_type]); // eslint-disable-line react-hooks/exhaustive-deps -- recompute when the area identity or position changes; area is a fresh parent object each render
  if (!rows.length) return null;
  return (
    <div style={{ marginBottom: 10 }}>
      <SL C={C}>Nearby peaks</SL>
      <div style={{ fontSize: 11.5, color: C.textMuted, margin: "-4px 0 9px", lineHeight: 1.5 }}>Straight-line distance from this summit.</div>
      {rows.map(({ a, mi }: NearbyPeaksRow) => (
        <div key={a.id} {...clickable(() => onJumpToArea(a))} style={{ background: C.card, borderRadius: 12, padding: "12px 16px", marginBottom: 9, border: "1px solid " + C.borderHi, cursor: "pointer" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <span style={{ fontWeight: 700, fontSize: 14.5, color: C.text, minWidth: 0, lineHeight: 1.3, overflowWrap: "anywhere" }}>{a.name}</span>
            <span style={{ fontSize: 12, color: C.blue, fontWeight: 600, flexShrink: 0 }}>{(uDistMi ? uDistMi(mi) : mi.toFixed(1) + " mi") + (typeof a.route_count === "number" ? " · " + a.route_count.toLocaleString() + " climb" + (a.route_count !== 1 ? "s" : "") : "") + " →"}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
