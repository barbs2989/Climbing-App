import { C } from "../../ClimbMatchCore.jsx";
import { useEventDayForecast } from "../../lib/eventForecast.js";

export interface GroupEventPlaceProps {
  /** The catalog area the event is at (group_events.area_id, 0570). */
  areaId: string;
  /** Its name; null when the read did not carry it. */
  areaName: string | null;
  /** The event's date, YYYY-MM-DD. */
  date: string;
  /** False once the event is over: a past day has no forecast to show. */
  ahead: boolean;
  /** Opens the place's own page. */
  onOpenPlace: () => void;
}

/* WHERE A GROUP EVENT IS, on its sheet (owner 2026-12-02, Groups redesign part 2): the catalog place, a tap from
   its page, and what the forecast holds for that day there once the date is within the forecast's reach. The
   meeting spot stays the event's own text line above. A failed forecast read says so; it is never read as dry. */
export default function GroupEventPlace({areaId,areaName,date,ahead,onOpenPlace}: GroupEventPlaceProps){
  const wx=useEventDayForecast(ahead?areaId:null,date);
  const name=areaName||"this place";
  return <div>
    <button onClick={onOpenPlace} aria-label={"At "+name+", open its page"} style={{display:"inline-flex",alignItems:"center",minHeight:44,padding:0,background:"none",border:"none",color:C.blue,fontSize:13,fontWeight:700,cursor:"pointer",textAlign:"left"}}>{"At "+name+" ›"}</button>
    {wx.isError?<div role="status" style={{fontSize:12.5,color:C.textMuted,lineHeight:1.45}}>{"Couldn’t load the forecast for that day just now."}</div>
      :wx.isLoading?<div style={{fontSize:12.5,color:C.textMuted,lineHeight:1.45}}>{"Checking the forecast…"}</div>
      :wx.data?<div style={{fontSize:12.5,color:C.textSub,lineHeight:1.45}}>{"Forecast for the day: "}<span style={{fontWeight:700,color:wx.data.kind==="dry"?C.green:wx.data.kind==="some"?C.amber:C.red}}>{wx.data.word}</span>{wx.data.pop!=null&&wx.data.kind!=="snow"?" · "+wx.data.pop+"% chance of rain at most":""}</div>
      :null}
  </div>;
}
