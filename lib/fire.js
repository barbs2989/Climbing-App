// The React side of the wildfire data: TanStack Query hooks over the feed readers and rules in
// supabase/functions/_shared/fireData.js, which this file re-exports whole, so every import of
// "./lib/fire" in the app is unchanged. The readers and rules live there (2026-12-09) so the
// send-push edge function's fire-scan applies the SAME rule the bell and the route panel do.
// The honesty notes for each feed and each hook are kept with the code they describe.
import { useQuery, useQueries } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { snapBox } from "./geo.js";
import { fetchFiresNear, NEAR_ROUTE_KM, fetchFireAlert, fetchActiveFires, fetchFirePerimeters, fetchHeat, fetchFireWeatherAt, fireAlertsFor, fetchFireWeather, fetchSmokeWindow } from "../supabase/functions/_shared/fireData.js";
export * from "../supabase/functions/_shared/fireData.js";

export function useFiresNear(coord, km = NEAR_ROUTE_KM) {
  return useQuery({
    queryKey: ["fire", "near", coord ? Math.round(coord.lat * 100) / 100 + "," + Math.round(coord.lng * 100) / 100 : null, km],
    queryFn: () => fetchFiresNear(coord.lat, coord.lng, km),
    // A route with no resolvable coordinate must not fire this query at all — and the
    // panel must not render an empty state either. "No fires near here" when we do not
    // know where "here" is would be the worst sentence on the screen.
    enabled: !!(coord && Number.isFinite(coord.lat) && Number.isFinite(coord.lng)),
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    // Deliberately NOT `placeholderData: prev => prev`, unlike the map's viewport
    // queries. There, keeping the last result stops a pan from blinking. Here the key
    // is the route's coordinate, so carrying the previous result forward would print
    // the LAST route's fires under THIS route's heading for a moment — a specific,
    // plausible-looking lie about a hazard. Blank while loading is correct.
  });
}

export function useFireAlert(url) {
  return useQuery({
    queryKey: ["fire", "alert", url],
    queryFn: () => fetchFireAlert(url),
    enabled: !!url,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

// --- hooks -----------------------------------------------------------------
//
// staleTime reflects how fast each source actually moves. WFIGS incident acreage
// is revised off the daily ICS-209 report plus ad-hoc updates, so ten minutes is
// already fresher than the data; perimeters change when a mapping flight lands.
// Fire-weather products are issued and cancelled through the day, so they get the
// shortest window. Polling these federal services harder than the data changes
// would be rude and would buy the user nothing.
//
// networkMode is not set here: main.jsx sets "always" globally, which is what makes
// a genuinely offline device produce an *error* instead of React Query's paused
// no-data-no-error limbo. That limbo is what the UI would otherwise read as "no
// fires nearby" — see the comment in main.jsx.

// `keepPreviousData` is why a pan does not blink. A moved viewport is a NEW query
// key, so without it `data` is undefined for the duration of the request and the
// list renders its empty branch mid-drag — the same "no data yet" reading as "no
// fires", which is the one thing this screen must never do.
const common = { refetchOnWindowFocus: false, placeholderData: prev => prev };

// Round the viewport to ~1km before it becomes a query key (each hook snaps it outward first, snapBox, and asks for
// that same box: a rounded key over an exact read gave two close-in views one answer). `moveend` fires for
// every nudge and a raw float bbox makes each one a distinct key, so staleTime can
// never hit and a few drags fan out into dozens of requests against NIFC and NOAA —
// exactly the hammering the header of this file says to avoid. Rounding collapses
// insignificant movement onto the same key, so it is served from cache.
function bboxKey(b) {
  if (!b) return null;
  const r = n => Math.round(n * 100) / 100;
  return [r(b.minLng), r(b.minLat), r(b.maxLng), r(b.maxLat)].join(",");
}

export function useActiveFires(view, enabled = true) {
  const bbox = view && snapBox(view);
  return useQuery({
    queryKey: ["fire", "incidents", bboxKey(bbox)],
    queryFn: () => fetchActiveFires(bbox),
    enabled: !!bbox && enabled,
    staleTime: 10 * 60 * 1000,
    ...common,
  });
}

export function useFirePerimeters(view, enabled = true) {
  const bbox = view && snapBox(view);
  return useQuery({
    queryKey: ["fire", "perimeters", bboxKey(bbox)],
    queryFn: () => fetchFirePerimeters(bbox),
    enabled: !!bbox && enabled,
    staleTime: 15 * 60 * 1000,
    ...common,
  });
}

export function useHeat(view, enabled = true) {
  const bbox = view && snapBox(view);
  return useQuery({
    queryKey: ["fire", "heat", bboxKey(bbox)],
    queryFn: () => fetchHeat(bbox),
    enabled: !!bbox && enabled,
    // The satellites pass a few times a day; the service refreshes every ~15 minutes.
    staleTime: 15 * 60 * 1000,
    ...common,
  });
}

// The route panel's fire-weather read. Like useFiresNear, deliberately NO placeholderData:
// the key is the climb's coordinate, and carrying the last result forward would print the
// previous route's Red Flag Warning under this route's heading while the new read runs.
export function useFireWeatherAt(coord) {
  return useQuery({
    queryKey: ["fire", "wx-at", coord ? Math.round(coord.lat * 100) / 100 + "," + Math.round(coord.lng * 100) / 100 : null],
    queryFn: () => fetchFireWeatherAt(coord.lat, coord.lng),
    enabled: !!(coord && Number.isFinite(coord.lat) && Number.isFinite(coord.lng)),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

/** Each alert with `since`, when this app first had it. The reads repeat, and a row placed by the latest answer would climb
 * over newer notifications each time, unchanged. One that ended is forgotten, so if it comes back it is new.
 * @template {{ id: string }} T @param {T[]} alerts @param {Map<string, number>} seen kept between calls @param {number} [now] */
export function keepSince(alerts, seen, now = Date.now()) {
  const on = new Set(alerts.map(a => a.id));
  for (const id of [...seen.keys()]) if (!on.has(id)) seen.delete(id);
  return alerts.map(a => {
    const since = seen.get(a.id) ?? now;
    seen.set(a.id, since);
    return { ...a, since };
  });
}

// Same query keys and functions as useFiresNear / useFireWeatherAt, so the panel and the
// alerts share one cache. `enabled` is false for a guest and while the Objectives switch is
// off: a muted alert costs no requests.
// ASKED AGAIN, unlike the panel's hooks above: App holds this hook for its whole life, so a read nobody repeats is the
// morning's answer all day. On coming back to the app or to a signal, once the answer is past its staleTime (a failed read
// always is); while the app stays in front, lib/alertRefresh.js asks with the other notification reads.
export function useObjectiveFireAlerts(places, enabled = true) {
  const qs = useQueries({
    queries: (places || []).flatMap(p => [
      { queryKey: ["fire", "near", p.key, NEAR_ROUTE_KM], queryFn: () => fetchFiresNear(p.lat, p.lng, NEAR_ROUTE_KM), enabled, staleTime: 10 * 60 * 1000, refetchOnWindowFocus: true, refetchOnReconnect: true },
      { queryKey: ["fire", "wx-at", p.key], queryFn: () => fetchFireWeatherAt(p.lat, p.lng), enabled, staleTime: 5 * 60 * 1000, refetchOnWindowFocus: true, refetchOnReconnect: true },
    ]),
  });
  const [seen] = useState(() => new Map());
  // useQueries hands back a new array every render; key the derivation on what changed.
  const sig = qs.map(q => q.dataUpdatedAt).join(",") + "|" + (places || []).map(p => p.key + ":" + p.routes.map(r => r.id).join("+")).join(",");
  return useMemo(() => keepSince(fireAlertsFor((places || []).map((p, i) => ({
    place: p,
    fires: qs[2 * i] && qs[2 * i].data ? qs[2 * i].data.fires : null,
    zones: qs[2 * i + 1] && qs[2 * i + 1].data ? qs[2 * i + 1].data.zones : null,
  }))), seen), [sig]); // eslint-disable-line react-hooks/exhaustive-deps -- `sig` encodes every query's data stamp and the places; qs itself is a fresh array each render
}

export function useFireWeather(view, enabled = true) {
  const bbox = view && snapBox(view);
  return useQuery({
    queryKey: ["fire", "wx", bboxKey(bbox)],
    queryFn: () => fetchFireWeather(bbox),
    enabled: !!bbox && enabled,
    staleTime: 5 * 60 * 1000,
    ...common,
  });
}

export function useSmokeWindow(enabled = true) {
  return useQuery({ queryKey: ["fire", "smoke-window"], queryFn: fetchSmokeWindow, enabled, staleTime: 30 * 60 * 1000, ...common });
}
