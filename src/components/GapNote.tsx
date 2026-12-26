import { noteBox } from "../../lib/accents.js";
import { C } from "../../ClimbMatchCore.jsx";

export interface GapNoteProps {
  /** What is missing, in a few words ("No approach description"). */
  what: string;
  /** Why it matters; joined to `what` with a dash. */
  why?: string | null;
  /** The fix button's words (default "Add what you know"). */
  cta?: string | null;
  /** Opens the editor for the missing field; without it there is no button. */
  onFix?: (() => void) | null;
  /** Extra space above, in px. */
  mt?: number | null;
  /** Draw it as its own soft box. Only for a note that stands alone under a heading; inside a section's box it is
   *  plain text, so no box sits inside a box (owner, 2026-12-25, approved from a mockup). */
  boxed?: boolean;
}

/**
 * The muted line a section draws in place of a field the route does not have yet, with a button to add it.
 * Reads `C` at render time. Moved verbatim from RouteDetail.jsx; only the types were added.
 */
export default function GapNote({what,why,cta,onFix,mt,boxed}: GapNoteProps){return <div style={{marginTop:(mt||0)+2,marginBottom:12,...(boxed?noteBox(null,C.surface):{}),border:"none",boxShadow:"none"}}><span style={{fontSize:12,color:C.textMuted,lineHeight:1.55}}>{what}{why?" — "+why:""}</span>{onFix?<button onClick={onFix} style={{display:"block",marginTop:1,padding:"4px 0",border:"none",background:"none",color:C.blue,fontSize:12,fontWeight:700,cursor:"pointer",textAlign:"left"}}>{(cta||"Add what you know")+" →"}</button>:null}</div>;}
