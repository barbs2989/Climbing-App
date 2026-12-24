import { MOUNTAINS } from "../ClimbMatchCore.jsx";

/** The names above a place, the STATE or province first, its own parent last (`searchCatalogAreas`' trail). */
export type PlaceTrail = ReadonlyArray<string>;

/* WHERE A PLACE IS, ENDING WITH ITS STATE OR PROVINCE (owner note 2026-12-24: "Saved areas and peaks should also name the
   state or province they are in"). "Index, Washington": the nearest `keep` levels above it, then the state. A place directly
   in a state says the state once; a state, which has nothing above it but its country, says nothing. */
export function placeWhere(trail: PlaceTrail | null | undefined, keep = 1): string {
  const [state, ...below] = trail || [];
  const near = below.slice(-keep).join(" › ");
  return near && state ? near + ", " + state : state || "";
}

/** The same trail for a place of the demo's own tree. */
export function seedTrail(id: string): string[] {
  const out: string[] = [];
  let at = MOUNTAINS.find((m) => m.id === id);
  if (!at || at.areaType === "state") return out;
  for (let guard = 0; at && guard < 12; guard++) {
    const upId: string | null | undefined = at.parentId;
    at = MOUNTAINS.find((m) => m.id === upId);
    if (at) out.unshift(at.name);
    if (at && at.areaType === "state") return out;
  }
  return [];
}
