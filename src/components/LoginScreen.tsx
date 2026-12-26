import { FONT_DISPLAY } from "../../lib/fonts.js";
import { useState, type CSSProperties, type ReactNode } from "react";
import { SOLID_FILL } from "../../lib/buttonStyles.js";
import { C, hasVulgarity } from "../../ClimbMatchCore.jsx";
import { clickable } from "../../lib/clickable";
import { POP_BACK } from "../../lib/popupChrome.js";

/** What this screen hands App on sign-in: the guest button, or the demo email form's fields. */
export interface DemoAuth {
  via: string;
  email?: string;
  name?: string;
  username?: string;
}
export interface LoginScreenProps {
  onAuth: (auth: DemoAuth) => void;
  /** Opens a legal document ("terms" / "privacy"). */
  onLegal?: (doc: string) => void;
}

/** The DEMO sign-in screen: renders only when realAuthGate is false (no Supabase env, or VITE_DEMO_AUTOLOGIN on). The real one is lib/AuthModal.jsx, whose function is also named LoginScreen — the guards that key a graph by function name know that. */
export default function LoginScreen({onAuth,onLegal}: LoginScreenProps){
  const [mode,setMode]=useState("signin");
  const [email,setEmail]=useState("");const [pw,setPw]=useState("");const [nm,setNm]=useState("");const [un,setUn]=useState("");
  const [showPw,setShowPw]=useState(false);const [sent,setSent]=useState(false);const [err,setErr]=useState("");
  const inp: CSSProperties={width:"100%",padding:"12px 12px",borderRadius:12,border:"1px solid "+C.field,background:C.surface,color:C.text,fontSize:16,outline:"none",boxSizing:"border-box"};
  const lbl: CSSProperties={fontSize:12,fontWeight:700,color:C.label,letterSpacing:0.4,textTransform:"uppercase",marginBottom:4,display:"block"};
  const wrap=(inner: ReactNode)=><div style={{fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",background:C.bg,minHeight:"100vh",color:C.text,maxWidth:520,margin:"0 auto",padding:"30px 24px 40px",boxSizing:"border-box"}}><div style={{textAlign:"center",marginBottom:24,marginTop:16}}><div style={{fontSize:29,fontWeight:800,letterSpacing:-0.5}}>Climb<span style={{color:C.brand}}>Match</span></div><div style={{fontSize:14,color:C.textSub,marginTop:8,lineHeight:1.4}}>Find partners, trusted beta, and a climbing community built on trust.</div></div>{inner}</div>;
  if(mode==="forgot"){return wrap(<div><div style={{fontFamily:FONT_DISPLAY,letterSpacing:0.7,textTransform:"uppercase",fontSize:20,fontWeight:600,marginBottom:8}}>Reset your password</div>{sent?<div style={{background:C.greenBg,border:"1px solid "+C.greenDim,borderRadius:12,padding:16,fontSize:14,color:C.green,lineHeight:1.5}}>This preview build has no accounts and no mail, so no reset link was sent. Password reset works on the real sign-in screen.</div>:<div><div style={{fontSize:14,color:C.textSub,lineHeight:1.5,marginBottom:16}}>This is the preview build, which runs without a backend — it cannot send mail. On the real sign-in screen this emails you a reset link.</div><label htmlFor="cm-demo-reset-email" style={lbl}>Email</label><input id="cm-demo-reset-email" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" style={{...inp,marginBottom:16}}/><button onClick={()=>setSent(true)} style={{width:"100%",padding:12,borderRadius:8,border:"1px solid rgba(0,0,0,0.22)",boxSizing:"border-box",...SOLID_FILL(C),color:C.onSolid,fontSize:16,fontWeight:700,cursor:"pointer"}}>Send reset link</button></div>}<div style={{textAlign:"center"}}><button title="Back to sign in" aria-label="Back to sign in" onClick={()=>{setMode("signin");setSent(false);}} style={Object.assign({},POP_BACK,{marginTop:16})}>{"←"}</button></div></div>);}
  const signup=mode==="signup";
  return wrap(<div>
    <div style={{display:"flex",background:C.surface,borderRadius:12,padding:4,marginBottom:20}}>{[["signin","Sign in"],["signup","Create account"]].map(t=><button key={t[0]} onClick={()=>setMode(t[0])} aria-current={mode===t[0]?"true":undefined} style={{flex:1,padding:"8px",borderRadius:8,border:"none",background:mode===t[0]?"transparent":"transparent",boxShadow:mode===t[0]?"inset 0 0 0 1px "+C.blue:"none",color:mode===t[0]?C.text:C.textSub,fontSize:14,fontWeight:700,cursor:"pointer"}}>{t[1]}</button>)}</div>
    {/* This screen is the DEMO fallback -- it renders only when realAuthGate is false
        (no Supabase env, or VITE_DEMO_AUTOLOGIN on). It used to offer "Continue with
        Apple", "Continue with Google", "Continue with Facebook" and "Sign in with a
        passkey". None of them existed: all four called onAuth({via:...}), which just
        flips the app to signed-in. The shipped production bundle contained zero
        signInWithOAuth calls, so no third party was ever contacted and no credential
        was ever checked -- four buttons promising an identity provider, each of which
        simply let you in. Reachable in production via Settings -> Delete my account,
        which signs you out into this screen.
        The real modal (lib/AuthModal.jsx) does this correctly: it ASKS Supabase which
        providers are enabled (useOAuthProviders) and renders Google only if one really
        is. One honest button here, named for what it actually does -- and since 2026-10-24
        named as the real screen names it, View as guest, not "Continue as a demo climber":
        a sign-in screen does not offer a sample ACCOUNT, and this one is reached only by a
        build with no backend now (every Supabase build signs out onto AuthModal). */}
    <button onClick={()=>onAuth({via:"guest"})} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"center",gap:8,padding:12,borderRadius:8,border:"1px solid "+C.border,boxSizing:"border-box",background:C.surface,color:C.text,fontSize:16,fontWeight:600,cursor:"pointer",marginBottom:8}}>View as guest</button>
    <div style={{fontSize:12,color:C.textMuted,lineHeight:1.5,marginBottom:8}}>Look around with sample content — nothing is saved to an account.</div>
    <div style={{display:"flex",alignItems:"center",gap:12,margin:"16px 0"}}><div style={{flex:1,height:1,background:C.border}}/><span style={{fontSize:12,color:C.textMuted}}>or use email</span><div style={{flex:1,height:1,background:C.border}}/></div>
    {signup?<div style={{marginBottom:12}}><label htmlFor="cm-demo-name" style={lbl}>Full name</label><input id="cm-demo-name" value={nm} onChange={e=>setNm(e.target.value)} placeholder="Nathan Barber" style={inp}/></div>:null}
    {signup?<div style={{marginBottom:12}}><label htmlFor="cm-demo-username" style={lbl}>Username</label><input id="cm-demo-username" value={un} onChange={e=>setUn(e.target.value.replace(/[^a-zA-Z0-9_]/g,"").toLowerCase())} placeholder="climbnathan" style={inp}/><div style={{fontSize:12,color:C.textMuted,marginTop:4}}>Shown publicly. You can hide your real name in Settings.</div>{un&&hasVulgarity(un)?<div style={{fontSize:12,color:C.red,marginTop:4,fontWeight:600}}>That username contains language that is not allowed.</div>:null}</div>:null}
    <div style={{marginBottom:12}}><label htmlFor="cm-demo-email" style={lbl}>Email</label><input id="cm-demo-email" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" style={inp}/></div>
    <div style={{marginBottom:signup?12:8}}><label htmlFor="cm-demo-password" style={lbl}>Password</label><div style={{position:"relative"}}><input aria-label="Password" id="cm-demo-password" type={showPw?"text":"password"} value={pw} onChange={e=>setPw(e.target.value)} placeholder={signup?"At least 8 characters":"Your password"} style={{...inp,paddingRight:62}}/><button onClick={()=>setShowPw(v=>!v)} style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:C.blue,fontSize:13,fontWeight:600,cursor:"pointer"}}>{showPw?"Hide":"Show"}</button></div></div>
    {signup?null:<div style={{textAlign:"right",marginBottom:16}}><button onClick={()=>{setMode("forgot");setSent(false);}} style={{background:"none",border:"none",color:C.blue,fontSize:13,fontWeight:600,cursor:"pointer"}}>Forgot password?</button></div>}
    <button onClick={()=>{if(signup){const u=(un||"").trim();if(u.length<3){setErr("Pick a username with at least 3 characters.");return;}if(hasVulgarity(u)){setErr("Please choose a username without offensive language.");return;}}setErr("");onAuth({via:"email",email:email,name:nm,username:un});}} style={{width:"100%",padding:12,borderRadius:8,border:"1px solid rgba(0,0,0,0.22)",boxSizing:"border-box",...SOLID_FILL(C),color:C.onSolid,fontSize:16,fontWeight:700,cursor:"pointer",marginTop:signup?4:0}}>{signup?"Create account":"Sign in"}</button>{err?<div style={{fontSize:12,color:C.red,textAlign:"center",marginTop:12,fontWeight:600}}>{err}</div>:null}
    <div style={{fontSize:12,color:C.textMuted,textAlign:"center",lineHeight:1.5,margin:"16px 4px 0"}}>By continuing you agree to ClimbMatch's <span {...clickable(()=>onLegal&&onLegal("terms"))} style={{color:C.blue,cursor:"pointer",textDecoration:"underline"}}>Terms</span> and acknowledge the <span {...clickable(()=>onLegal&&onLegal("privacy"))} style={{color:C.blue,cursor:"pointer",textDecoration:"underline"}}>Privacy Policy</span>. Belay verification relies on accurate info.</div>
    <div style={{textAlign:"center"}}><button onClick={()=>onAuth({via:"guest"})} style={{background:C.surface,border:`1px solid ${C.border}`,color:C.text,fontSize:14,fontWeight:700,cursor:"pointer",marginTop:16,padding:"12px 24px",borderRadius:8}}>Explore as guest →</button></div><div style={{marginTop:24,paddingTop:16,borderTop:"1px solid "+C.border}}><div style={{display:"flex",gap:8,textAlign:"center"}}>{[["Verified","climbers"],["Vouched","by real partners"],["Recent","conditions & beta"]].map((x,i)=><div key={i} style={{flex:1}}><div style={{fontSize:13,fontWeight:800,color:C.blue}}>{x[0]}</div><div style={{fontSize:11,color:C.textMuted,marginTop:3,lineHeight:1.35}}>{x[1]}</div></div>)}</div><div style={{height:3,width:46,margin:"16px auto 0",borderRadius:2,background:C.brand}}></div><div style={{textAlign:"center",marginTop:12,fontSize:12,color:C.textSub,fontStyle:"italic"}}>The safety layer for climbing partnerships.</div></div>
  </div>);
}
