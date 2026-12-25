import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useBackupPeakAreas } from "../../lib/db";
import { supabase } from "../../lib/supabase.js";
import { fetchDryWeeks } from "../../lib/forecast.js";
import { backupBounds, backupCandidates, drierPeaks, dryWeek, BACKUP_MI } from "../../lib/backupPeaks.js";
import { DRY_DAY_IN } from "../../lib/conditionsScore.js";
import { HEAD, MUTED, RETRY } from "../../lib/alpineConditionsShared.js";
import CardHead from "./CardHead.tsx";
import LoadingRows from "./LoadingRows.tsx";
import { C, DLOCALE, uDistMiN, uDistMiUnit, uPrecip } from "../../ClimbMatchCore.jsx";

/* DRIER PEAKS NEARBY: a backup for a wet week. Asked for by a tap, never on opening the tab: it is up to 51 points of
   forecast. It compares rain and snow ONLY, and says so; the pure rules are lib/backupPeaks.js. */
export interface BackupPeaksProps {
  /** The point the card above reads; elevFt is the top of the climb, when known. */
  pt: { lat: number; lng: number; elevFt: number | null };
  onOpenArea?: (a: { id: string; name: string }) => void;
}
const SHOW = 5;
// Whole miles or kilometres: these are straight-line reaches, not trail lengths.
const far = function (mi: number) { return Math.round(uDistMiN(mi) as number) + " " + uDistMiUnit(); };
export default function BackupPeaks({ pt, onOpenArea }: BackupPeaksProps) {
  const [open, setOpen] = useState(false);
  const areas = useBackupPeakAreas(open ? backupBounds(pt) : null);
  const rows = areas.data;
  const wx = useQuery({
    queryKey: ["backup-weeks", pt.lat, pt.lng, pt.elevFt],
    enabled: open && !!rows,
    staleTime: 30 * 60e3,
    queryFn: async function () {
      const cands = backupCandidates(pt, rows);
      const weeks = cands.length ? (await fetchDryWeeks([pt, ...cands])).map(dryWeek) : [];
      return { own: weeks[0] || null, peaks: cands.map(function (c, i) { return { ...c, week: weeks[i + 1] || null }; }) };
    },
  });
  if (!supabase) return null;
  const head = <CardHead style={HEAD}>Drier peaks nearby</CardHead>;
  if (!open) return <div>{head}
    <div style={MUTED}>{"Compare the next 7 days here with other peaks within " + far(BACKUP_MI) + "."}</div>
    <button onClick={function () { setOpen(true); }} style={{ ...RETRY, minHeight: 44 }}>Compare peaks</button>
  </div>;
  if (areas.isError || wx.isError || (wx.data && wx.data.peaks.length > 0 && !wx.data.own)) return <div>{head}
    <div style={{ ...MUTED, color: C.amber }}>Couldn’t compare the peaks. This says nothing about their weather.</div>
    <button onClick={function () { if (areas.isError) areas.refetch(); else wx.refetch(); }} style={{ ...RETRY, minHeight: 44 }}>Try again</button>
  </div>;
  if (!wx.data) return <div aria-busy="true">{head}<LoadingRows C={C} label="Loading the week at nearby peaks…" /></div>;
  const { own, peaks } = wx.data, read = peaks.filter(function (p) { return p.week; });
  if (!own) return <div>{head}<div style={MUTED}>{"No peak far enough away for different weather is on file within " + far(BACKUP_MI) + "."}</div></div>;
  const n = own.days.length, best = drierPeaks(own, read).slice(0, SHOW);
  const dayName = function (date: string) { return new Date(date + "T12:00:00Z").toLocaleDateString(DLOCALE, { weekday: "short", timeZone: "UTC" }); };
  return <div>{head}
    <div style={{ fontSize: 13, color: C.text, lineHeight: 1.5 }}>{own.dry === n ? "Every one of the next " + n + " days is forecast dry on this climb." : "This climb: " + own.dry + " of the next " + n + " days forecast dry."}</div>
    {best.length ? best.map(function (p) {
      const w = p.week, dry = w.days.filter(function (d) { return d.dry; }).map(function (d) { return dayName(d.date); });
      return <button key={p.id} disabled={!onOpenArea} onClick={function () { if (onOpenArea) onOpenArea({ id: p.id, name: p.name }); }} style={{ display: "block", width: "100%", minHeight: 44, textAlign: "left", background: C.surface, border: "1px solid " + C.border, borderRadius: 10, padding: "10px 12px", marginTop: 8, cursor: onOpenArea ? "pointer" : "default", color: C.text, font: "inherit" }}>
        <span style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
          <span style={{ fontSize: 14, fontWeight: 700, minWidth: 0, overflowWrap: "anywhere" }}>{p.name}</span>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: C.green, flexShrink: 0 }}>{w.dry + " of " + n + " dry"}</span>
        </span>
        <span style={{ display: "block", fontSize: 12, color: C.textSub, lineHeight: 1.45, marginTop: 2 }}>{far(p.mi) + " away · dry " + (w.dry === n ? "every day" : dry.join(", "))}</span>
      </button>;
    }) : own.dry === n ? null : <div style={{ ...MUTED, marginTop: 4 }}>{read.length ? "None of the " + read.length + " peaks compared has more dry days." : "No nearby peak could be read, so there is nothing to compare."}</div>}
    <div style={{ ...MUTED, marginTop: 8 }}>{"Dry means under " + uPrecip(DRY_DAY_IN) + " of rain or melted snow in the day. Rain and snow only: check wind, cold, avalanche danger and the road before you switch. Peaks close together share a forecast, so one stands for its neighbours. Distances are straight-line."}</div>
  </div>;
}
