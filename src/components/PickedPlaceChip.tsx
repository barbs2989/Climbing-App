import { C } from "../../ClimbMatchCore.jsx";

export interface PickedPlaceChipProps {
  /** The line it reads: "Searching Smith Rock" in Partners, the area's name where a crew is started. */
  label: string;
  /** A second, quieter line (the place's type and what it sits in). */
  sub?: string | null;
  onChange: () => void;
}

/* THE PLACE PICKED, and a way back to the picker: Partners › By Area's blue bar, shared so a crew's By Area and Start a crew at an
   area show a chosen place the same way (owner 2026-12-16). */
export default function PickedPlaceChip({ label, sub, onChange }: PickedPlaceChipProps) {
  return <div style={{display:"flex",alignItems:"center",gap:8,background:C.blueBg,border:"1px solid "+C.blueDim,borderRadius:12,padding:"8px 12px"}}><span style={{flex:1,minWidth:0}}><span style={{display:"block",fontSize:13,fontWeight:700,color:C.blue,overflowWrap:"anywhere"}}>{label}</span>{sub?<span style={{display:"block",fontSize:12,color:C.textSub,marginTop:1,overflowWrap:"anywhere"}}>{sub}</span>:null}</span><button type="button" onClick={onChange} style={{background:C.surface,border:"1px solid "+C.border,color:C.textSub,borderRadius:8,padding:"8px 12px",fontSize:12.5,cursor:"pointer",flexShrink:0}}>Change</button></div>;
}
