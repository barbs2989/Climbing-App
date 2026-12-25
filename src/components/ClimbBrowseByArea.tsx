import { C } from "../../ClimbMatchCore.jsx";
import Chevron from "./Chevron.tsx";
import DbClimbPicker, { type PickedRoute } from "./DbClimbPicker.tsx";

export interface ClimbBrowseByAreaProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  onPickRoute: (route: PickedRoute) => void;
}

/* BROWSE BY AREA: the country → state → crag → climb drill-down under Partners › By Route, shared so + Create a crew finds a
   climb the same way (owner 2026-12-16), instead of sending the climber off to the Climbs tab to save it first. */
export default function ClimbBrowseByArea({ open, setOpen, onPickRoute }: ClimbBrowseByAreaProps) {
  return <><button type="button" onClick={()=>setOpen(!open)} aria-expanded={open} style={{minHeight:44,width:"100%",marginTop:12,padding:"12px 12px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,borderRadius:8,border:`1px solid ${open?C.blueDim:C.border}`,background:open?C.blueBg:C.surface,color:open?C.onSolid:C.text,fontSize:14,fontWeight:700,cursor:"pointer"}}><span>Browse by area</span><span style={{fontSize:12,color:C.textMuted,fontWeight:600}}>{open?"Hide ":"Country → crag "}<Chevron inline open={open} size={12} color={"currentColor"}/></span></button>{open?<div style={{marginTop:8,padding:12,background:C.card,border:`1px solid ${C.border}`,borderRadius:12,maxHeight:420,overflowY:"auto",overscrollBehavior:"contain"}}><DbClimbPicker onPickRoute={onPickRoute}/></div>:null}</>;
}
