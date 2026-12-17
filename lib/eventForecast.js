// THE FORECAST FOR A GROUP EVENT'S DAY (owner 2026-12-02, Groups redesign part 2).
//
// An event at a catalog place (group_events.area_id, 0570) says what the forecast holds for its date at that
// place: one short read on the event sheet, and the same read on the day-before "You're going" reminder.
// It reads the crag forecast the route page already uses (fetchCragForecastMeasured: Open-Meteo, cached and
// shared for ten minutes) at the area's point (area_point), over the DAYLIGHT hours of that local date in the
// place's own time zone (localAt), and says one of four things, with the highest chance of rain those hours:
//
//   snow  ≥ 0.2 in of snow over the day          "Snow likely"
//   rain  ≥ 60% chance, or ≥ 0.1 in of rain      "Rain likely"
//   some  ≥ 30% chance                           "Showers possible"
//   dry   anything less                          "Looks dry"
//
// It claims nothing it did not read: a date outside the forecast's hours gives null (no line at all), and a
// failed read is the hook's isError, which the sheet says as "couldn't load", never as dry. No temperature is
// shown, so no unit is involved.
import { useQuery } from "@tanstack/react-query";
import { fetchCragForecastMeasured } from "./forecast.js";
import { localAt } from "./alpineConditions.js";
import { useAreaPoint } from "./db.js";

/** How many days ahead the crag forecast reaches (its forecast_days=7, today included). */
export const EVENT_FORECAST_DAYS = 6;

/**
 * The read for one local date, or null when the forecast holds no daylight hour of it.
 * @param {any} fc an Open-Meteo hourly forecast (timeformat=unixtime)
 * @param {string} date YYYY-MM-DD, the event's own date
 * @returns {{ kind: "snow"|"rain"|"some"|"dry", word: string, pop: number|null } | null}
 */
export function eventDayRead(fc, date) {
  const h = fc && fc.hourly;
  if (!h || !Array.isArray(h.time) || !date) return null;
  let n = 0, snow = 0, rain = 0, pop = -1;
  for (let i = 0; i < h.time.length; i++) {
    const at = localAt(fc, h.time[i]);
    if (!at || at.date !== date) continue;
    if (h.is_day && h.is_day[i] === 0) continue;
    n++;
    snow += +(h.snowfall && h.snowfall[i]) || 0;
    rain += +(h.precipitation && h.precipitation[i]) || 0;
    const p = h.precipitation_probability && h.precipitation_probability[i];
    if (typeof p === "number" && p > pop) pop = p;
  }
  if (!n) return null;
  const P = pop < 0 ? null : Math.round(pop);
  const kind = snow >= 0.2 ? "snow" : ((P != null && P >= 60) || rain >= 0.1) ? "rain" : (P != null && P >= 30) ? "some" : "dry";
  const word = { snow: "Snow likely", rain: "Rain likely", some: "Showers possible", dry: "Looks dry" }[kind];
  return { kind: kind, word: word, pop: P };
}

/** Days from the climber's today to `date` (YYYY-MM-DD), by local calendar. */
function daysAhead(date) {
  const t = new Date(), a = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()), b = Date.parse(date + "T00:00:00Z");
  return isFinite(b) ? Math.round((b - a) / 864e5) : NaN;
}

/**
 * The forecast read for an event's day at its catalog place. Reads nothing for an event with no place, or one
 * outside the forecast's reach. `data` is the read (or null: no daylight hour of that date in the forecast).
 * @param {string|null|undefined} areaId
 * @param {string|null|undefined} date
 */
export function useEventDayForecast(areaId, date) {
  const ahead = date ? daysAhead(date) : NaN;
  const inReach = !!areaId && ahead >= 0 && ahead <= EVENT_FORECAST_DAYS;
  const ptQ = useAreaPoint(inReach ? areaId : null);
  const pt = ptQ.data || null;
  const fcQ = useQuery({
    queryKey: ["event-day-forecast", pt ? pt.lat.toFixed(3) + "," + pt.lng.toFixed(3) : null, date],
    enabled: inReach && !!pt,
    staleTime: 10 * 60e3,
    queryFn: function () { return fetchCragForecastMeasured(pt.lat, pt.lng).then(function (fc) { return eventDayRead(fc, date); }); },
  });
  return {
    inReach: inReach,
    // The place has no coordinate: nothing to measure, so no line (not a failure).
    noPoint: inReach && ptQ.isSuccess && !pt,
    isLoading: inReach && (ptQ.isLoading || (!!pt && fcQ.isLoading)),
    isError: inReach && (ptQ.isError || fcQ.isError),
    data: fcQ.data === undefined ? null : fcQ.data,
  };
}
