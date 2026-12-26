import { C } from "../ClimbMatchCore.jsx";
import { FONT_DISPLAY } from "./fonts.js";

export const condRow=function(k,v,tone,key){return <div key={key||k} style={{display:"grid",gridTemplateColumns:"104px minmax(0,1fr)",gap:12,padding:"8px 0",borderTop:"1px solid "+C.borderLight,fontSize:13,lineHeight:1.45}}><span style={{color:C.textMuted,fontSize:12}}>{k}</span><span style={{minWidth:0,fontFamily:FONT_DISPLAY,fontSize:18,fontWeight:600,letterSpacing:0.7,textTransform:"uppercase",color:C.text,lineHeight:1.2}}>{v}</span></div>;};
export const condNote={fontSize:12,color:C.textMuted,lineHeight:1.5,marginTop:8};
