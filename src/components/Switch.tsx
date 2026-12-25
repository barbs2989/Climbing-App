import type { C as Palette } from "../../ClimbMatchCore.jsx";

export interface SwitchProps {
  /** The dark-theme palette the caller renders with (core's `C`). */
  C: typeof Palette;
  on: boolean;
  /** What tapping does. It is not handed a value: each caller already knows what `!on` means for it. */
  onToggle: () => void;
  /** What it turns on, for a screen reader: the switch itself has no words. */
  label: string;
  disabled?: boolean;
  /** 48 × 28, as the setup screens draw it, rather than Settings' 46 × 26. */
  big?: boolean;
}

/** The one on/off switch (cleanup item 14): a green track when on, the knob to the right. */
export default function Switch({ C, on, onToggle, label, disabled, big }: SwitchProps) {
  const knob = big ? 22 : 20;
  return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onToggle} style={{ flexShrink: 0, position: "relative", width: big ? 48 : 46, height: big ? 28 : 26, borderRadius: big ? 14 : 13, border: "none", background: on ? C.green : C.border, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.6 : 1 }}><span style={{ position: "absolute", top: 3, left: on ? 23 : 3, width: knob, height: knob, borderRadius: "50%", background: C.onSolid, transition: big ? "left .15s" : undefined }} /></button>;
}
