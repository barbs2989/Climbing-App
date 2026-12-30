import { knotMark } from "../../lib/accents.js";
import { useContext, type CSSProperties, type ReactNode } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import { ConfChip, ConfidenceCtx, HeadFlag, WaitingMark, headKey, sectionCovers } from "../../lib/confidence.jsx";

export interface CardHeadProps {
  /** The colour of the knot (an open ring, lib/accents.js knotMark) beside the title (default the palette's solid blue); KNOWN HAZARDS reads red at a glance. */
  tone?: string;
  /** The title text; also what the confidence level is looked up by (`headKey`). */
  children?: ReactNode;
  style?: CSSProperties;
  /** Beside the title, after the level: a coverage pill. */
  badge?: ReactNode;
  /** The heading's controls (Edit), at the right end of the row. The flag follows them, so it is always the last thing
      on the row. A card with a flag of its own (`SectionFlag`) puts it last in here. */
  action?: ReactNode;
}

/**
 * A card's heading: SL's look one size down (white, tracked, uppercase) with a coloured knot, and — when
 * the route page provides `ConfidenceCtx` — the confidence chip for the field this heading names. Reads
 * `C` and the confidence helpers at render time. Core's own line, moved by script; only types and the
 * style spread were added. `lib/DbAreaBrowser.jsx` and `EnrichmentPanels.jsx` keep their own copies on
 * purpose (they must not import core) — see the hand-off in docs/refactor-progress.md. The heading role
 * sits on the TITLE only, as SL's does: on the whole row it took the chip's text in too, and the route
 * page's old section-jump pill (it read heading text) showed "ROUTE FACTSHigh".
 * The controls and the flag are at the RIGHT END of the row, the flag last, on every card (owner, 2026-12-30: "flag location
 * needs to be consistent"): it used to follow the title, so it sat at a different place on each. Pass Edit as `action`, never
 * as a sibling of this component, or it lands after the flag (`check:facts-pencil-open`).
 * The level WRAPS under the title when the row is too narrow, lined up with the title's first letter, instead
 * of squeezing the title: beside a chip and an Edit button, ROUTE BREAKDOWN, EMERGENCY & RESCUE, GEAR &
 * ESSENTIALS and ~10 more broke onto two lines at 320px, ACCESS & REGULATIONS onto three at 390 (owner,
 * 2026-11-18). 12px of padding + the chip's own 4px margin = the knot (9) + gap (7); the knot is pulled back 12. The knot and
 * the title are ONE unit, or a title too long for the row wrapped away and left the knot alone on a line above it. The mark was a 3px bar until 2026-11-25 (owner: no thick line on the left of boxes); it is the rope's knot now (lib/accents.js).
 */
export default function CardHead({tone,children,style,badge,action}: CardHeadProps) {
const _cx=useContext(ConfidenceCtx);const _levels=_cx&&_cx.levels?_cx.levels:null;const _onFlag=_cx&&_cx.onFlag?_cx.onFlag:null;const _waiting=_cx&&_cx.waiting?_cx.waiting:null;const _onWaiting=_cx&&_cx.onWaiting?_cx.onWaiting:null;const _k=_levels?headKey(children):null;const _lv=_k&&_levels?_levels[_k]:null;const _end=action||(_k&&_onFlag);
/* The type is on the TITLE, as SL's is; the row only carries the size and colour, which `style` may override. */
const _row: CSSProperties={display:"flex",alignItems:"center",gap:8,minWidth:0,flexWrap:"wrap",rowGap:4,paddingLeft:tone?12:0};
const _size: CSSProperties={fontSize:16,color:C.text};
/* With a flag, the title's line and the controls are both 28px tall and start together, so when the level wraps under a long title the flag stays level with the title. */
const _flag=!!(_k&&_onFlag);
const _title=<><span style={{display:"flex",alignItems:"center",gap:8,minWidth:0,minHeight:_flag?28:undefined,marginLeft:tone?-12:0}}>{tone?<span aria-hidden="true" style={knotMark(tone)}/>:null}<span role="heading" aria-level={2} style={{minWidth:0,fontFamily:FONT_DISPLAY,fontWeight:600,lineHeight:1.15,letterSpacing:0.7,textTransform:"uppercase"}}>{children}</span></span>{_k&&_waiting&&_waiting[_k]&&_onWaiting?<WaitingMark label={children} onOpen={function(){_onWaiting(_k);}}/>:null}{_lv?<ConfChip level={_lv} label={children} compact/>:null}{badge}</>;
if(!_end)return <div data-card-head="" style={{..._row,..._size,...style}}>{_title}</div>;
return <div data-card-head="" style={{display:"flex",alignItems:_flag?"flex-start":"center",gap:8,minWidth:0,flex:"1 1 auto",..._size,...style}}><span style={{..._row,flex:1}}>{_title}</span><span style={{display:"inline-flex",alignItems:"center",flexShrink:0,minHeight:_flag?28:undefined,pointerEvents:"auto"}}>{action}{_k&&_onFlag?<HeadFlag label={children} onFlag={function(){_onFlag(_k,children,sectionCovers(_k));}}/>:null}</span></div>;
}
