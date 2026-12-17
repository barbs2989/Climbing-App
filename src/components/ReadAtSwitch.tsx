import { C } from "../../ClimbMatchCore.jsx";

/* SUMMIT · MID-MOUNTAIN (owner 2026-12-16): where the alpine Conditions card reads its day and its forecast models.
   One switch shape, drawn over the day's readout and over FORECAST MODELS; both set the same choice in ForecastBox. */
export interface ReadAtSwitchProps {
  sel: "top" | "mid";
  onPick: (k: "top" | "mid") => void;
  /** The two buttons' words, e.g. "Summit · 10,541 ft" and "Mid-mountain · 5,950 ft". */
  top: string;
  mid: string;
  /** Names the group for a screen reader, e.g. "Where the models are read". */
  label: string;
}
export default function ReadAtSwitch({ sel, onPick, top, mid, label }: ReadAtSwitchProps) {
  return <div role="group" aria-label={label} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
    {(["top", "mid"] as const).map(function (k) {
      const on = sel === k;
      return <button key={k} onClick={function () { onPick(k); }} aria-pressed={on} style={{ minHeight: 44, padding: "8px 12px", borderRadius: 16, border: "1px solid " + (on ? C.blueDim : C.border), background: on ? C.blueBg : C.surface, color: on ? C.onSolid : C.textSub, fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>{k === "top" ? top : mid}</button>;
    })}
  </div>;
}
