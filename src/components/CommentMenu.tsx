import { createPortal } from "react-dom";
import { C } from "../../ClimbMatchCore.jsx";
import { SOLID_LEDGE } from "../../lib/buttonStyles.js";

/** One row of the sheet: its label, what it does, and whether it is the destructive one (drawn red). */
export type CommentMenuItem = [label: string, action: () => void, danger?: boolean];

export interface CommentMenuProps {
  /** The dialog's accessible name, e.g. "Comment options". */
  label: string;
  items: CommentMenuItem[];
  onClose: () => void;
  /** Draw the items as CHOICE BUTTONS instead of plain menu rows: a heading (`label`), then one boxed button per item. The FIRST item is the main choice, drawn solid; the rest are outlined; a danger item is outlined in red and never solid.
   *  An item labelled "Name: what it does" puts the name in bold and the rest under it. The Log button's Quick log / Full log sheet uses it (owner, 2026-12-02:
   *  the two choices "need to look like actual buttons"); a comment's ⋯ menu stays a plain list. */
  buttons?: boolean;
}

/* A choice button's name and its one-line description, split at the first ": ". */
const splitChoice = (s: string): [string, string] => { const i = s.indexOf(": "); return i > 0 ? [s.slice(0, i), s.slice(i + 2)] : [s, ""]; };

/* The ⋯ sheet of a comment, its own component as ReactionPicker is: overlay discovery reads a component that renders a dialog as a dialog, and Comments itself is not one. */
export default function CommentMenu({label,items,onClose,buttons}: CommentMenuProps){const closeMenu=onClose;const menuList=items;return createPortal(<div onClick={closeMenu} tabIndex={-1} onKeyDown={e=>{if(e.key==="Escape")closeMenu();}} role="dialog" aria-modal="true" aria-label={label} data-sheet="menu" style={{position:"fixed",inset:0,background:C.scrim,zIndex:9700,display:"flex",alignItems:"flex-end",justifyContent:"center"}}><div onClick={e=>e.stopPropagation()} style={{background:C.bg,width:"100%",maxWidth:440,borderRadius:"16px 16px 0 0",padding:buttons?"16px 16px 8px":8,border:"1px solid "+C.border,borderBottom:"none",boxSizing:"border-box"}}>{buttons?<div aria-hidden="true" style={{fontSize:15,fontWeight:800,color:C.text,margin:"0 0 12px"}}>{label}</div>:null}{menuList.map((x,i)=>{if(!buttons)return <button key={x[0]} onClick={()=>{closeMenu();x[1]();}} style={{width:"100%",textAlign:"left",padding:"13px 16px",background:"none",border:"none",color:x[2]?C.red:C.text,fontSize:14,fontWeight:600,cursor:"pointer"}}>{x[0]}</button>;const [name,what]=splitChoice(x[0]);const danger=!!x[2];const solid=i===0&&!danger;return <button key={x[0]} onClick={()=>{closeMenu();x[1]();}} aria-label={x[0]} style={{width:"100%",boxSizing:"border-box",display:"flex",alignItems:"center",gap:12,textAlign:"left",minHeight:60,padding:"12px 16px",marginBottom:8,borderRadius:12,background:solid?C.actionSolid:C.card,border:"1px solid "+(solid?C.actionSolid:danger?C.red:C.borderHi),boxShadow:solid?SOLID_LEDGE(C):"none",color:solid?C.onSolid:danger?C.red:C.text,cursor:"pointer"}}><span style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",gap:2}}><span style={{fontSize:15,fontWeight:800}}>{name}</span>{what?<span style={{fontSize:12.5,fontWeight:500,color:solid?C.onSolid:C.textSub,opacity:solid?0.9:1}}>{what}</span>:null}</span><span aria-hidden="true" style={{fontSize:22,lineHeight:1,fontWeight:400}}>›</span></button>;})}<button onClick={closeMenu} style={{width:"100%",padding:"13px 16px",background:"none",border:"none",borderTop:buttons?"none":"1px solid "+C.borderLight,color:C.textSub,fontSize:14,fontWeight:700,cursor:"pointer"}}>Cancel</button></div></div>,document.body);}
