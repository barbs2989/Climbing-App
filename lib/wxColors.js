import { C } from "../ClimbMatchCore.jsx";

// COLOUR MEANS A WARNING, OR NOTHING (owner 2026-12-25: the Conditions tab "feels like it was created by ai"). Every
// temperature wore a heat colour (blue, teal, green, amber, red) and every calm wind was green, so a day card was five
// colours with nothing wrong on it, and a real 30 mph gust did not stand out. A figure is plain text now unless it is
// one to act on: heat from 85 °F, wind from 15 mph (amber) and 30 mph (red).
export function wxTempColor(f){return f>=85?C.amber:C.text;}
export function wxWindColor(mph){return mph>=30?C.red:mph>=15?C.amber:C.text;}
// Sky cover in the National Weather Service's words for eighths of sky (0-1, 2, 3-5, 6-7, 8 oktas).
export const skyWord=function(pct){return pct<=12?"Clear":pct<=37?"Mostly clear":pct<=62?"Partly cloudy":pct<=87?"Mostly cloudy":"Overcast";};
