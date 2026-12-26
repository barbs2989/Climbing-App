import { FONT_DISPLAY } from "../../lib/fonts.js";
import PopupFrame from "./PopupFrame.tsx";
import type { Dispatch, SetStateAction } from "react";
import { C, SL } from "../../ClimbMatchCore.jsx";
import { POP_BACK } from "../../lib/popupChrome.js";
import { knotHead } from "../../lib/accents.js";

/* settingsLegalOpen&& — the body of that branch of App, lifted verbatim by extract-from-parent.mjs (branch mode);
   every binding it read from App is a prop of the same name. */
export interface SettingsLegalSheetProps {
  closeSettings: () => void;
  setHelpOpen: Dispatch<SetStateAction<boolean>>;
  /** Opens one legal document: guidelines, terms, privacy or accessibility. */
  setLegal: Dispatch<SetStateAction<string | null>>;
  setSettingsLegalOpen: Dispatch<SetStateAction<boolean>>;
}
export default function SettingsLegalSheet({closeSettings,setHelpOpen,setLegal,setSettingsLegalOpen}: SettingsLegalSheetProps){
  return <PopupFrame C={C} kind="page" z={1250} onClick={()=>setSettingsLegalOpen(false)} onKeyDown={e=>{if(e.key==="Escape")setSettingsLegalOpen(false);}} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Legal & help"><div onClick={e=>e.stopPropagation()} style={{minHeight:"100%"}}><div style={{position:"sticky",top:0,background:C.surface,borderBottom:"1px solid "+C.border,padding:"calc(12px + env(safe-area-inset-top)) 16px 12px",display:"flex",alignItems:"center",gap:12,zIndex:2}}><button title="Back" aria-label="Back" onClick={()=>setSettingsLegalOpen(false)} style={POP_BACK}>{"←"}</button><div style={{fontFamily:FONT_DISPLAY,letterSpacing:0.7,textTransform:"uppercase",fontSize:20,fontWeight:600,...knotHead(C.brand)}}>Legal & help</div></div><div style={{padding:"16px 16px 40px"}}><div style={{marginBottom:16}}><SL>Legal</SL><button onClick={()=>{closeSettings();setLegal("guidelines");}} style={{width:"100%",padding:"12px 0",background:"none",color:C.textSub,border:"none",borderRadius:0,borderBottom:"1px solid "+C.borderLight,fontSize:13,fontWeight:600,cursor:"pointer",textAlign:"left"}}>Community Guidelines</button><button onClick={()=>{closeSettings();setLegal("terms");}} style={{width:"100%",padding:"12px 0",background:"none",color:C.textSub,border:"none",borderRadius:0,borderBottom:"1px solid "+C.borderLight,fontSize:13,fontWeight:600,cursor:"pointer",textAlign:"left"}}>Terms of Service</button><button onClick={()=>{closeSettings();setLegal("privacy");}} style={{width:"100%",padding:"12px 0",background:"none",color:C.textSub,border:"none",borderRadius:0,borderBottom:"1px solid "+C.borderLight,fontSize:13,fontWeight:600,cursor:"pointer",textAlign:"left"}}>Privacy Policy</button><button onClick={()=>{closeSettings();setLegal("accessibility");}} style={{width:"100%",padding:"12px 0",background:"none",color:C.textSub,border:"none",borderRadius:0,borderBottom:"1px solid "+C.borderLight,fontSize:13,fontWeight:600,cursor:"pointer",textAlign:"left"}}>Accessibility</button></div><div style={{marginBottom:16}}><SL>Help</SL><button onClick={()=>{closeSettings();setHelpOpen(true);}} style={{width:"100%",padding:"12px 0",background:"none",color:C.textSub,border:"none",borderRadius:0,borderBottom:"1px solid "+C.borderLight,fontSize:13,fontWeight:600,cursor:"pointer",textAlign:"left"}}>How ClimbMatch works</button><button onClick={()=>{closeSettings();setLegal("support");}} style={{width:"100%",padding:"12px 0",background:"none",color:C.textSub,border:"none",borderRadius:0,borderBottom:"1px solid "+C.borderLight,fontSize:13,fontWeight:600,cursor:"pointer",textAlign:"left"}}>Support and contact</button></div></div></div></PopupFrame>;
}
