import { useContext } from "react";
import { C, ROUTE_GAP, RSL as SL } from "../../ClimbMatchCore.jsx";
import { FACT_FIELD } from "../../lib/cragFactField.js";
import { ConfidenceCtx, SectionFlag, firstEditable } from "../../lib/confidence.jsx";
import EditIconButton from "./EditIconButton.tsx";
import CragFactRows, { type CragFact } from "./CragFactRows.tsx";

export interface CragFactSectionProps {
  title: string;
  rows: CragFact[];
  /** Opens the editor at a field. */
  onEdit?: ((field: string) => void) | null;
  /** Opens the route's AREA editor at a field, for facts that belong to the crag, wall or peak. */
  onEditArea?: ((field: string) => void) | null;
}

/** One section: what is on file first, then the missing facts on one line, each name its own Add opening the
   editor AT that field (the area's editor for a crag-wide fact) — one tap per gap.
 *
 * Reads `C` at render time. Moved verbatim from RouteDetail.jsx; only the types were added.
 */
/** A fact section's pencil, alone: it opens at the first fact still open to an edit (missing first), not at whichever
    row comes first, so one locked row does not send the whole section to the flag sheet. Exported for the Conditions
    card, whose ROCK & DRYING heading carries the rock facts' pencil (owner, 2026-12-16: the ROCK section folded in). */
export function CragFactPencil({title,rows,onEdit}: Pick<CragFactSectionProps,"title"|"rows"|"onEdit">){const have=rows.filter(function(f){return !f[2];}),miss=rows.filter(function(f){return f[2];});const _cx=useContext(ConfidenceCtx);const first=firstEditable(_cx&&_cx.levels,miss.concat(have).map(function(f){return FACT_FIELD[f[0]];}).filter(Boolean));
  return onEdit&&first?<EditIconButton onClick={function(){onEdit(first);}} title={"Edit "+title.toLowerCase()}/>:null;}

export default function CragFactSection({title,rows,onEdit,onEditArea}: CragFactSectionProps){
  return <div style={{marginBottom:ROUTE_GAP}}><SL action={<><SectionFlag title={title} items={rows.map(function(f){return f[0];})}/><CragFactPencil title={title} rows={rows} onEdit={onEdit}/></>}>{title}</SL><div style={{background:C.card,borderRadius:12,padding:"2px 16px"}}><CragFactRows rows={rows} onEdit={onEdit} onEditArea={onEditArea}/></div></div>;}
