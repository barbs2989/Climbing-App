import { tx } from "../../lib/tapWords.js";
import { useContext } from "react";
import { ClimberCtx } from "../../lib/climberCtx.js";
import { useScopedWishlistRoutes } from "../../lib/db";
import { ScreenHero } from "../../lib/ScreenHero";
import LoadingRows from "./LoadingRows.tsx";
import EmptyState from "./EmptyState.tsx";
import RouteRow from "./RouteRow.tsx";
import type { RouteRowRoute } from "./RouteRow.tsx";
import type { C as Palette } from "../../ClimbMatchCore.jsx";
import { placeOf } from "../../lib/areaBrowserShared.js";

// ── Objectives: your wishlisted routes that fall within the current area ──
export interface ObjectivesPanelProps {
  area: { name: string } | null | undefined;
  onOpen: (r: RouteRowRoute) => void;
  C: typeof Palette;
}
export default function ObjectivesPanel({ area, onOpen, C }: ObjectivesPanelProps) {
  const { wishlist, wishlistState } = useContext(ClimberCtx);
  const { data, isLoading: rowsLoading, error: rowsError, refetch } = useScopedWishlistRoutes(area, wishlist);
  // The saved list itself may still be on its way, or have failed: neither is "No objectives here yet".
  const isLoading = rowsLoading || wishlistState === "loading", error = rowsError || (wishlistState === "failed" && !wishlist.length);
  return (
    <div>
      <ScreenHero C={C} title={"My objectives" + (area ? " · " + area.name : "")} />
      {isLoading && <LoadingRows C={C} label="Loading…"/>}
      {error && !(data && data.length) ? <div style={{ color: C.red, fontSize: 12.5 }}>Couldn't load your objectives — check your connection and try again.{rowsError ? <button onClick={() => { void refetch(); }} style={{ display: "block", marginTop: 9, minHeight: 44, padding: "8px 14px", background: C.surface, color: C.blue, border: "1px solid " + C.border, borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Try again</button> : null}</div> : null}
      {error && data && data.length ? <div style={{ color: C.textMuted, fontSize: 12.5 }}>Couldn't refresh just now — showing the list from your last load.</div> : null}
      {!isLoading && !error && (!data || !data.length) && (
        <EmptyState C={C} icon="target">{tx("No objectives here yet. Open a climb and tap to add it to your objectives.")}</EmptyState>
      )}
      {(data || []).map(r => <RouteRow key={r.id} r={r} onOpen={onOpen} C={C} areaName={placeOf(r)} savedMark={false} />)}
    </div>
  );
}
