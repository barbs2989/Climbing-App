import { C } from "../../ClimbMatchCore.jsx";
import Chevron from "./Chevron.tsx";

export interface FoldPillProps {
  open: boolean;
  /** What the closed pill says; "Show details" unless the card can say it better ("Show list"). */
  show?: string;
}

/**
 * The labelled pill that marks a whole card as a dropdown ("Show details" / "Hide"), for ACCESS & REGULATIONS and
 * GEAR & ESSENTIALS. A bare 16px chevron at the end of a heading row read as decoration (owner, 2026-11-05: "isn't
 * clear that it's a dropdown"; 2026-12-24, on the gear card: "needs a more clear button to view more"): the word says
 * what the tap does, the pill says it is a control. Decorative itself: the toggle stretched behind the card's header
 * is the button, and the pill lets taps fall through to it. Reads `C` at render time.
 */
export default function FoldPill({ open, show = "Show details" }: FoldPillProps) {
  return <span aria-hidden="true" style={{position:"relative",pointerEvents:"none",display:"inline-flex",alignItems:"center",gap:3,flexShrink:0,padding:"4px 8px 4px 12px",borderRadius:999,border:`1px solid ${C.blue}66`,background:C.blue+"14",color:C.blue,fontSize:12.5,fontWeight:700,lineHeight:1}}>{open?"Hide":show}<Chevron open={open} size={14} color={C.blue}/></span>;
}
