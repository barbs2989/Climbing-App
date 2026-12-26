import { useState } from "react";
import type { ReactNode } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import { routeTags } from "../../lib/routeTags.js";
import TagChip from "./TagChip.tsx";

export interface RouteTagRowProps {
  /** The route; routeTags() reads the lists it is on. */
  route: Parameters<typeof routeTags>[0];
  /** Drawn first in the same wrapping row: the header's Classic / discipline / grade pills (the chips moved into the
      header beside them, owner note 2026-11-26: "put that chip in the header"). With no tags only the lead draws. */
  lead?: ReactNode;
  /** Tag slugs NOT to draw: the header passes "classic", because its ★ Classic pill already says it (owner note,
      2026-12-02: "We already mention if it's a classic in the header, remove the second mention"). */
  skip?: string[];
  /** Drawn LAST in the same wrapping row: the route header's rating stars on a phone (owner note 2026-12-16: the
      discipline, Classic and list chips are one line under the area, with the stars at its end). */
  tail?: ReactNode;
  /** ONE line that never wraps (the route header, owner note 2026-12-25: "It all needs to fit on one line"): a climb on
      more lists than the row holds scrolls sideways (`cm-hscroll`, no scrollbar) instead of dropping a chip below. */
  oneLine?: boolean;
}

/**
 * The route's tag chips in one wrapping row, and the blurb of the one that is open beneath it. Reads `C` at render
 * time. Moved verbatim from RouteDetail.jsx; only the types were added.
 */
export default function RouteTagRow({route,lead,skip,tail,oneLine}: RouteTagRowProps){const tags=routeTags(route).filter(function(t){return !skip||!skip.includes(t.slug);});const [open,setOpen]=useState<number|null>(null);
  if(!tags.length)return lead||tail?<div className={oneLine?"cm-hscroll":undefined} style={{display:"flex",alignItems:"center",gap:4,flexWrap:oneLine?"nowrap":"wrap",overflowX:oneLine?"auto":undefined}}>{lead}{tail}</div>:null;
  const shown=open!=null?tags[open]:null;
  return <div>
    <div className={oneLine?"cm-hscroll":undefined} style={{display:"flex",alignItems:"center",columnGap:lead?4:8,rowGap:lead?4:0,flexWrap:oneLine?"nowrap":"wrap",overflowX:oneLine?"auto":undefined}}>{lead}{tags.map(function(t,i){return <TagChip key={t.kind+":"+t.slug} t={t} open={open===i} onToggle={function(){setOpen(open===i?null:i);}}/>;})}{tail}</div>
    {shown&&shown.blurb?<div style={{marginTop:8,background:C.surface,border:"1px solid "+C.border,borderRadius:12,padding:"8px 12px",fontSize:12,color:C.textSub,lineHeight:1.5}}>{shown.blurb}</div>:null}
  </div>;}
