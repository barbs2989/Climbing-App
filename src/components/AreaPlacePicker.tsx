import { useState, type ReactNode } from "react";
import { C, ROUTES, inArea } from "../../ClimbMatchCore.jsx";
import AreaNameSearch, { type AreaHit } from "./AreaNameSearch.tsx";
import AreaRegionSelect, { type Place, type PickedPlace } from "./AreaRegionSelect.tsx";
import PickedPlaceChip from "./PickedPlaceChip.tsx";

/** The place a crew meets at, as this picker hands it back. */
export interface CrewArea { id: string; name: string; areaType: string | null; parentName?: string | null; }

export interface AreaPlacePickerProps {
  value: CrewArea | null;
  onChange: (area: CrewArea | null) => void;
  /** The state the dropdowns open on (the climber's home state), or "" for none. */
  homeStateId?: string;
}

const CREW_AREA_TYPE_LABEL: Record<string, string> = { state: "State", region: "Region", range: "Range", canyon: "Canyon", crag: "Crag", wall: "Wall", peak: "Peak" };
const TOO_BROAD = new Set(["world", "country", "state"]);

/** Why a crew cannot meet at a place of this type, or null when it can. */
export function crewAreaRefusal(t: string | null | undefined): string | null {
  return t === "peak" ? "Peak — crews form on its routes" : t && TOO_BROAD.has(t) ? "Too broad" : null;
}

/* WHERE A CREW MEETS, ASKED AS PARTNERS › BY AREA ASKS IT (owner 2026-12-16: "Searching for a crew by route and by area don't have
   the hierarchy selection like find partners does ... make the ui all consistent"). Start a crew at an area was a State select and a
   name box, with no way down the tree. Now: Partners' name search (any crag, canyon or range in the catalog) and Partners'
   dropdowns, country → state → region → crag → wall, as deep as the climber likes. A place found by NAME shows as Partners' blue
   bar with Change; a place picked in the dropdowns IS the area while they stay open. A state, a country or a peak is not
   somewhere a crew meets, so it is named and refused rather than silently dropped. */
export default function AreaPlacePicker({ value, onChange, homeStateId = "" }: AreaPlacePickerProps) {
  const [q, setQ] = useState("");
  const [named, setNamed] = useState(!!(value && value.id));
  const [country, setCountry] = useState("usa");
  const [stateId, setStateId] = useState(homeStateId);
  const [regionId, setRegionId] = useState("");
  const [path, setPath] = useState<Place[]>([]);
  const no = value ? crewAreaRefusal(value.areaType) : null;
  if (value && named) return <PickedPlaceChip label={value.name} sub={(CREW_AREA_TYPE_LABEL[value.areaType || ""] || "Area") + (value.parentName ? " · " + value.parentName : "")} onChange={() => { setNamed(false); setRegionId(""); setPath([]); onChange(null); }} />;
  const fromName = (h: AreaHit) => { setQ(""); setNamed(true); onChange({ id: h.id, name: h.name, areaType: h.area_type || null, parentName: h.trail && h.trail.length ? h.trail[h.trail.length - 1] : null }); };
  const fromTree = (pl: PickedPlace | null) => { onChange(pl ? { id: pl.id, name: pl.name, areaType: pl.areaType, parentName: null } : null); };
  const footer = (): ReactNode => value ? (no ? <span style={{ color: C.amber }}>{value.name + (value.areaType === "peak" ? " is a peak — its crews form on its climbs. Pick a crag, canyon or range." : " is too broad to meet at — pick a place inside it.")}</span> : "Meeting at " + value.name + ".") : "Pick the crag, canyon or range you’re meeting at — as far down as you like.";
  return <div>
    <AreaNameSearch query={q} setQuery={setQ} placeholder="Search any crag, canyon or range" refuse={h => crewAreaRefusal(h.area_type)} onPick={fromName} />
    <div style={{ marginTop: 10 }}><AreaRegionSelect areaCountry={country} setAreaCountry={v => { setCountry(v); onChange(null); }} areaState={stateId} setAreaState={v => { setStateId(v); onChange(null); }} areaId={regionId} setAreaId={setRegionId} hasArea={a => ROUTES.some(r => inArea(r.mountainId, a.id))} path={path} setPath={setPath} onPick={fromTree} footer={footer} /></div>
  </div>;
}
