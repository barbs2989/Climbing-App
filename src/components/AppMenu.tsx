import type { CSSProperties } from "react";
import { C, FALLBACK_AV, HERO_BG, HERO_SHEEN } from "../../ClimbMatchCore.jsx";
import { SOLID_FILL } from "../../lib/buttonStyles.js";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import ActionIcon from "./ActionIcon.tsx";
import Av from "./Av.tsx";
import BrandMark from "./BrandMark.tsx";
import Chevron from "./Chevron.tsx";
import MenuSignposts from "./MenuSignposts.tsx";
import type { MenuSign, MenuSignGroup } from "./MenuSignposts.tsx";

/** What each row and tile opens. The Menu closes first, except where the comment says it stays. */
export interface AppMenuOpeners {
  signIn: () => void;
  profile: () => void;
  /** false: the editor refused (the profile is loading or could not be read), so the Menu stays. */
  editProfile: () => unknown;
  shareProfile: () => void;
  notifications: () => void;
  messages: () => void;
  calendar: () => void;
  objectives: () => void;
  friends: () => void;
  requests: () => void;
  groups: () => void;
  /** Stays: it opens no page, only the phone's share sheet or a copied link. */
  inviteClimber: () => void;
  logClimb: () => void;
  addClimb: () => void;
  contributions: () => void;
  listedAreas: () => void;
  yearInClimbing: () => void;
  settings: () => void;
  conditions: () => void;
  privacy: () => void;
  help: () => void;
  feedback: () => void;
  about: () => void;
  /** Stays until it worked. */
  signOut: () => void;
}
export interface AppMenuProps {
  wide: boolean;
  /** guest: looking round. demo: the demo account. member: signed in. */
  who: "guest" | "demo" | "member";
  /** The name and face on the card, for a demo or a member. */
  name: string;
  avatar?: string;
  /** The account's email, signed in. */
  email: string | null;
  counts: { notifications: number; messages: number; calendar: number; objectives: number; requests: number };
  /** Partner areas are kept in the database. */
  canListAreas: boolean;
  hasLogs: boolean;
  open: AppMenuOpeners;
  onClose: () => void;
}

const APP_MENU_HEADING: CSSProperties={fontFamily:FONT_DISPLAY,fontSize:20,fontWeight:600,textTransform:"uppercase",letterSpacing:0.7,lineHeight:1.15,margin:"0 2px 8px"};
/** View profile, Edit profile, Share: 40px tall, the app's box-button height. */
const APP_MENU_CARD_BUTTON: CSSProperties={flex:1,minHeight:40,padding:"8px 8px",borderRadius:8,fontSize:13,fontWeight:700,cursor:"pointer"};
const onlyShown=<T,>(list: Array<T | null>): T[]=>list.filter((x): x is T=>x!==null);

/* THE MENU, from the three lines at the top right. IT HOLDS ONLY WHAT THE BAR DOES NOT (owner, 2026-12-02): screens with no
   tab of their own, actions, and help / settings / account. People leads because the Menu is the ONLY door to
   Friends, Groups and Requests. A guest sees only what works without an account: Add a climb asks them to sign in
   itself; a guest's log would not outlive the session, so Log a climb is hidden.
   ON A PHONE it also leads with what the top bar shows only on Home (owner 2026-12-25): Notifications, Messages,
   Calendar and Objectives, each with the count its icon carries there. The website's header keeps the icons. */
export default function AppMenu({wide,who,name,avatar,email,counts,canListAreas,hasLogs,open,onClose}: AppMenuProps){
  const known=who!=="guest";
  const go=(act: () => void)=>()=>{onClose();act();};
  const mine=(sign: MenuSign)=>known?sign:null;

  const inbox: MenuSignGroup=["Inbox & plans",[
    ["bell","Notifications",open.notifications,counts.notifications,false,"new"],
    ["chat","Messages",open.messages,counts.messages,false,"unread"],
    ["calendar","Calendar",open.calendar,counts.calendar,false,"in the next 3 days"],
    ["star","Objectives",open.objectives,counts.objectives,false,"saved"],
  ]];
  const people: MenuSignGroup=["People",onlyShown<MenuSign>([
    mine(["partners","Friends",open.friends]),
    mine(["bell","Requests",open.requests,counts.requests]),
    mine(["chat","Groups",open.groups]),
    ["user","Invite a climber",open.inviteClimber,0,true],
  ])];
  const climbing: MenuSignGroup=["Your climbing",onlyShown<MenuSign>([
    mine(["check","Log a climb",open.logClimb]),
    ["mountain","Add a climb",open.addClimb],
    mine(["doc","Your contributions",open.contributions]),
    canListAreas?mine(["pin","Listed areas",open.listedAreas]):null,
    hasLogs?mine(["star","Year in Climbing",open.yearInClimbing]):null,
  ])];
  /* "How your data is used" is the plain-language summary of what is stored, not the Privacy & safety SETTINGS. */
  const helpRows: Array<[string, string, () => void]>=[
    ["settings","Settings",open.settings],
    ["snowflake","Your conditions",open.conditions],
    ["shield","How your data is used",open.privacy],
    ["bulb","How ClimbMatch works",open.help],
    ["megaphone","Send feedback",open.feedback],
    ["info","About us",open.about],
  ];
  const heading: CSSProperties={...APP_MENU_HEADING,color:C.text};

  /* The Menu FILLS THE SCREEN at every width (owner, 2026-10-21). On a wide screen the padding centres its content in a
     720px column so the tiles do not stretch, and the panel itself stays full-width so a tap beside the content is not
     a tap on the close. */
  return <div onClick={onClose} onKeyDown={e=>{if(e.key==="Escape")onClose();}} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Menu" style={wide?{position:"fixed",inset:0,zIndex:1200,background:C.bg,overflowY:"auto",overscrollBehavior:"contain",boxSizing:"border-box"}:{position:"fixed",inset:0,zIndex:1200,background:C.bg,overflowY:"auto",overscrollBehavior:"contain",maxWidth:520,margin:"0 auto",boxSizing:"border-box"}}>
    <div onClick={e=>e.stopPropagation()} style={wide?{minHeight:"100%",padding:"19px max(24px, calc((100% - 720px) / 2)) 40px",boxSizing:"border-box"}:{minHeight:"100%",padding:"calc(env(safe-area-inset-top) + 5px) 16px calc(env(safe-area-inset-bottom) + 28px)",boxSizing:"border-box"}}>
      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:8}}>
        {/* The ✕ sits beside a 28px logo, so the shared 44px circle dwarfed it: the 44px tap target stays, and a transparent border with an inset ring draws a 34px circle inside it. The margin is SIDEWAYS only: a negative TOP margin cut the button off the top of the screen once pinDismiss (lib/dialogA11y.js) pinned its row (check:pinned-dismiss). */}
        <button onClick={onClose} style={{...POP_CLOSE,border:"5px solid transparent",backgroundClip:"padding-box",boxShadow:"inset 0 0 0 1.5px rgba(255,255,255,0.30)",fontSize:16,margin:"0 -4px"}} aria-label="Close menu">✕</button>
        <BrandMark size={28}/>
        <div style={{fontSize:21,fontWeight:800,letterSpacing:-0.5}}>Climb<span style={{color:C.brand}}>Match</span></div>
      </div>

      <div style={{background:HERO_BG,boxShadow:HERO_SHEEN,border:"1px solid "+C.border,borderRadius:12,marginBottom:16,overflow:"hidden"}}>
        <button onClick={go(known?open.profile:open.signIn)} aria-label={known?"Your profile":"Sign in"} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"12px 16px",background:"transparent",border:"none",cursor:"pointer",textAlign:"left",color:C.text}}>
          <Av src={(known&&avatar)||FALLBACK_AV} size={52}/>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:16,fontWeight:800,overflowWrap:"anywhere"}}>{known?name||"Your profile":"Browsing as guest"}</div>
            {who==="member"?null:<div style={{fontSize:13,color:C.textSub,marginTop:3}}>{who==="demo"?"Demo account":"Sign in to save your climbs and find partners"}</div>}
            {known?null:<div style={{fontSize:13,color:C.blue,fontWeight:700,marginTop:4}}>{"Sign in ›"}</div>}
          </div>
        </button>
        {known?<div style={{display:"flex",gap:8,padding:"0 16px 12px"}}>
          <button onClick={go(open.profile)} style={{...APP_MENU_CARD_BUTTON,border:"1px solid "+C.border,background:"transparent",color:C.text}}>{"View profile"}</button>
          <button onClick={()=>{if(open.editProfile()!==false)onClose();}} style={{...APP_MENU_CARD_BUTTON,border:"1px solid "+C.border,background:C.surface,color:C.text}}>{"Edit profile"}</button>
          <button onClick={go(open.shareProfile)} aria-label="Share profile" style={{...APP_MENU_CARD_BUTTON,border:"1px solid "+C.border,background:C.surface,color:C.text}}>{"Share"}</button>
        </div>:null}
      </div>

      <MenuSignposts groups={wide?[people,climbing]:[inbox,people,climbing]} go={go} headStyle={heading}/>

      <div style={heading}>Help & settings</div>
      <div style={{background:C.card,borderRadius:12,overflow:"hidden",marginBottom:16}}>
        {helpRows.map(([icon,label,act],i)=><button key={label} onClick={go(act)} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"12px 16px",background:"transparent",border:"none",borderTop:i?"1px solid "+C.border:"none",cursor:"pointer",color:C.text,fontSize:14,fontWeight:600,textAlign:"left"}}>
          <ActionIcon name={icon} size={18} color={C.textSub}/>
          <span style={{flex:1}}>{label}</span>
          <span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={16} color={C.textMuted}/></span>
        </button>)}
      </div>

      {who==="member"?<button onClick={open.signOut} style={{width:"100%",padding:12,background:C.surface,color:C.red,border:"1px solid "+C.border,borderRadius:8,fontSize:14,fontWeight:700,cursor:"pointer"}}>Sign out</button>:<button onClick={go(open.signIn)} style={{width:"100%",padding:12,...SOLID_FILL(C),color:C.onSolid,border:"none",borderRadius:12,fontSize:14,fontWeight:700,cursor:"pointer"}}>Sign in</button>}
      {email?<div style={{fontSize:12,color:C.textMuted,textAlign:"center",marginTop:8,overflowWrap:"anywhere"}}>{"Signed in as "+email}</div>:null}
    </div>
  </div>;
}
