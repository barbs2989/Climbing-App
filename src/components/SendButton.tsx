import { C } from "../../ClimbMatchCore.jsx";
import { SOLID_LEDGE } from "../../lib/buttonStyles.js";

export interface SendButtonProps {
  /** Who it goes to, for a screen reader: "Send to Ana". */
  to: string;
  /** The sheet remembers who has been sent it, so a search that hides a row does not forget. */
  sent: boolean;
  onSend: () => void;
}

/* SEND, then "Sent": one tap each. A message that fails to go says so itself (lib/useChatSending.js). */
export default function SendButton({to,sent,onSend}: SendButtonProps){
  return <button disabled={sent} aria-label={(sent?"Sent to ":"Send to ")+to} onClick={onSend} style={{flexShrink:0,minWidth:72,padding:"8px 16px",borderRadius:8,border:sent?"1px solid "+C.border:"none",background:sent?"transparent":C.actionSolid,boxShadow:sent?"none":SOLID_LEDGE(C),color:sent?C.textMuted:C.onSolid,fontSize:13,fontWeight:700,cursor:sent?"default":"pointer"}}>{sent?"Sent":"Send"}</button>;
}
