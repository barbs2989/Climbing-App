import { useEffect, useSyncExternalStore } from "react";
import { listPeakFaces, loadRosters, onRosters, rostersState } from "./lists.js";

/**
 * The face areas that hold a list peak's climbs (lib/lists.js listPeakFaces), once the rosters have loaded. The
 * rosters load on their own after the first screen, so this asks for them and redraws when they land; a failed load
 * leaves null, and the page simply draws without the extra list.
 * @param {string | number | null | undefined} areaId
 * @returns {string[] | null}
 */
export function usePeakFaces(areaId) {
  const state = useSyncExternalStore(onRosters, rostersState, rostersState);
  useEffect(() => { loadRosters().catch(() => { /* the page draws without the list */ }); }, []);
  return state === "ready" ? listPeakFaces(areaId) : null;
}
