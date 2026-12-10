import { C, MeH } from "../../ClimbMatchCore.jsx";

/** One thing the match % reads from your profile, and whether it is filled. `ok` null means the read that would say is out. */
export interface MatchReadinessRow { k: string; label: string; ok: boolean | null; detail: string; action?: { label: string; /** The button's spoken name: two rows can both read "Edit". */ aria?: string; onClick: () => void } }

export interface MatchReadinessCardProps { rows: ReadonlyArray<MatchReadinessRow> }

/* WHAT YOUR MATCH % CAN READ (owner, profile redesign 2026-12-02): slot 2 of your own profile, where another climber's
   profile has "How you match". Only you see it, and Preview leaves it out. It names what compat() reads from YOUR side
   of every pair -- what you climb, your grades, where you climb, when you're free, your pace, a verified email -- and
   whether each is filled, with the one place it is set. A blank one is not a failure: compat() scores a term either side
   left blank at half, so the sentence says that rather than "missing". */
export default function MatchReadinessCard({ rows }: MatchReadinessCardProps){
  const blank=rows.filter(r=>r.ok===false).length;const unknown=rows.filter(r=>r.ok!==true&&r.ok!==false).length;
  return <div data-match-readiness="" style={{marginBottom:14}}>
    <MeH>What your match % can read</MeH>
    <div style={{background:C.card,borderRadius:12,border:"1px solid "+C.border,padding:"12px"}}>
      <div style={{fontSize:12,color:C.textMuted,lineHeight:1.5,marginBottom:8}}>{"Other climbers see a match % with you, worked out from these parts of your profile. "+(blank?"A blank one counts as half, so filling it in sharpens the %.":unknown?"Some parts couldn’t be checked yet.":"Every part is filled in.")+" Only you see this card."}</div>
      {rows.map(r=>{const ic=r.ok===true?["✓",C.green]:r.ok===false?["–",C.amber]:["?",C.textMuted];return <div key={r.k} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 0",borderTop:"1px solid "+C.borderLight}}>
        <span aria-hidden="true" style={{flex:"0 0 14px",textAlign:"center",fontWeight:800,color:ic[1]}}>{ic[0]}</span>
        <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:700,color:C.text}}>{r.label}</div><div style={{fontSize:12,color:r.ok===false?C.textSub:C.textMuted,lineHeight:1.4,overflowWrap:"anywhere"}}>{r.detail}</div></div>
        {r.action?<button onClick={r.action.onClick} aria-label={r.action.aria} style={{flexShrink:0,minHeight:44,padding:"8px 12px",borderRadius:8,border:"1px solid "+C.blueDim,background:"none",color:C.blue,fontSize:12,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>{r.action.label}</button>:null}
      </div>;})}
    </div>
  </div>;
}
