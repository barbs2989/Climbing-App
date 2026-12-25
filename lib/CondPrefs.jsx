import { KM_PER_MI } from "./unitFactors.js";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { C, uTemp, uTempN, uTempIn, uTempDelta, uWind, uImp, uSnowfall } from "../ClimbMatchCore.jsx";
import { BAND_PREF, RAIN_PREF, TEMP_RANGE_PREF, WIND_RANGE_PREF, TEMP_BANDS, WIND_DEFAULT, WIND_FADE_UP, WIND_FADE_DOWN, RH_FULL_PCT, rhZero, AQ_LIMITS, resolveRange } from "./conditionsScore.js";
import { RangeSlider } from "./RangeSlider.jsx";
import { useMyCondPrefs, saveMyCondPrefs } from "./db.js";
import { DISC_LABELS } from "./discLabels.js";
import { TEXT_TAP } from "./buttonStyles.js";
import { carryAlpineRange, SPLIT } from "./condPrefsSplit.js";
import { MTN_LIMITS, COLD_OF, limitChoices, cleanLimits } from "./condLimits.js";

/* "YOUR CONDITIONS" — the climber's ideal temperature RANGE (one for all crag climbing, and optionally
   one per discipline), the wind RANGE they are happy in, and how long they give rock after rain.
   They change the conditions score everywhere it renders: the route page's Conditions tab, the Best
   day to climb view in the Menu, and Settings.

   A RANGE, NOT A PRESET, and dragged at BOTH ends (lib/RangeSlider.jsx). The climber says "30° to
   90° is good for me" and anything inside it scores full marks on temperature; outside it the score
   fades (25°F below, 20°F above). Cool, Mild and Warm are shortcuts that fill the range in. Sport,
   trad, top-rope and bouldering can each have their own range, because bouldering wants it cooler
   than a sport day.

   MOUNTAINEERING, SCRAMBLING, ALPINE, ICE and MIXED ARE FIVE MORE, SEPARATE SCOPES, and they work differently.
   Alpine and mountaineering were one until 2026-11-23, mountaineering and scrambling, and ice and mixed, until
   2026-12-25 (owner: each "needs to be separate"); a range saved before a split stays on both (lib/condPrefsSplit.js).
   None inherits the all-crag range (they are always colder, and ice wants cold). They have NO presets and NO default:
   guides' figures disagree and none is a standard, so an unset range means no line at all. When set it adds ONE plain
   line to the route's Conditions tab. Each also has its own LIMITS (lib/condLimits.js: wind, dry rock, cold days...),
   picked from what parties on that kind of route look at. Neither ever touches a warning, a caution or a start time:
   those are safety flags, not a score (lib/alpineConditions.js).

   ONE KIND OF CLIMBING AT A TIME (owner, 2026-12-25: "It says crag score when I'm on mountaineering. Same with after
   rain"): the panel is a picker, then ONLY what the picked kind uses. On a mountain route there is no picker.

   OPTIONAL EXTRAS, none of which has to be set (a climber who sets none gets the score they always
   had): the humidity they accept, whether they want the wall in sun or shade, how sensitive they are
   to smoke, and a daylight window (the hours the best window may fall in).

   Temperatures are stored in °F and wind in mph whatever the climber reads: the range sliders take
   and give those canonical values and snap to a step the climber can SEE (a whole °C in metric), so
   a metric climber's 10°C is stored as 50°F. Stored to a tenth, so a metric step survives the trip.

   ONE STORE, so every reader agrees. A change goes through updateCondPrefs, which cleans it, keeps
   it on the device, tells every subscriber, and (signed in) saves it to the account after a short
   pause (the sliders fire on every pixel). On sign-in the account's copy wins; an account with no
   copy yet takes the device's. A device that last belonged to a DIFFERENT account starts from the
   defaults, never handing one climber's choices to another. The in-memory value stands for the
   session when storage is blocked (private mode), so the control still works there. A choice saved
   by an older build (a preset name, or one temperature and one wind range under their own keys) is
   carried over the first time this store is read.

   THERE IS NO SAVE BUTTON, and the panel says so (owner, 2026-12-25: "Do we need to add a save button?"): every change
   applies at once and saves itself, so its first line says that and shows where the save stands. A change not yet on
   the account is marked in storage (DIRTY_KEY) until the account confirms it: closing the app inside the short pause,
   or while offline, used to lose it, because the next load let the account's older copy win. */
export const COND_DISCS = ["sport", "trad", "toprope", "bouldering"];
// The mountain scopes: the climber's own range and limits, never a score.
export const RANGE_ONLY = { mountaineering: "Mountaineering", scrambling: "Scrambling", alpine: "Alpine", ice: "Ice", mixed: "Mixed" };
// Where a range-only scope's slider starts when the climber sets one (a place to begin, not a suggestion).
const RANGE_START = { mountaineering: [20, 50], scrambling: [40, 70], alpine: [20, 50], ice: [5, 30], mixed: [5, 30] };
// The scope a route's discipline belongs to ("all" when it has none of its own).
export function scopeForDiscipline(d) {
  if (COND_DISCS.indexOf(d) >= 0) return d;
  if (RANGE_ONLY[d]) return d;
  return "all";
}
const DISC_NAME = DISC_LABELS;
// What each scope's slider spans, °F. The mountain ones reach far colder than a crag day; a scramble is also a summer walk.
const CRAG_SPAN = [TEMP_RANGE_PREF.MIN, TEMP_RANGE_PREF.MAX], COLD_SPAN = [-40, 70], SCRAMBLE_SPAN = [-10, 100];
const TEMP_MIN = -40, TEMP_MAX = 115, MIN_SPAN = TEMP_RANGE_PREF.MIN_GAP, RH_MIN = 30, RH_MAX = 85, WIN_MIN_SPAN = 3;
const SUN_CHOICES = ["sun", "shade", "either"], AQ_CHOICES = ["sensitive", "relaxed"];
const KEY = "climbmatch-cond-prefs-v2", OWNER_KEY = "climbmatch-cond-owner", DIRTY_KEY = "climbmatch-cond-unsaved";
const DEFAULTS = { rain: "normal", temp: {}, wind: null, rhMax: null, sun: null, aq: null, window: null, mtn: {} };
const tenth = function (v) { return Math.round(+v * 10) / 10; };

// Whatever came from storage or the account becomes a prefs object the score can use, or the default.
export function cleanPrefs(o) {
  const out = { rain: "normal", temp: {}, wind: null, rhMax: null, sun: null, aq: null, window: null, mtn: {} };
  if (!o || typeof o !== "object") return out;
  if (o.rain === "cautious") out.rain = "cautious";
  // Saved before a split: the one range was for both kinds, so it stays on both (lib/condPrefsSplit.js, and its known gap).
  const t = carryAlpineRange(o.temp, o.split);
  out.split = SPLIT;
  out.mtn = cleanLimits(o.mtn);
  ["all"].concat(COND_DISCS).concat(Object.keys(RANGE_ONLY)).forEach(function (k) {
    const r = t[k];
    if (!Array.isArray(r) || r.length !== 2) return;
    const lo = tenth(r[0]), hi = tenth(r[1]);
    if (isFinite(lo) && isFinite(hi) && lo >= TEMP_MIN && hi <= TEMP_MAX && hi - lo >= MIN_SPAN) out.temp[k] = [lo, hi];
  });
  // Wind is a range; an older "up to" limit (windMax) reads as calm to that.
  const w = Array.isArray(o.wind) && o.wind.length === 2 ? [tenth(o.wind[0]), tenth(o.wind[1])] : o.windMax != null ? [0, tenth(o.windMax)] : null;
  if (w && WIND_RANGE_PREF.valid(w)) out.wind = w;
  const h = Math.round(+o.rhMax);
  if (o.rhMax != null && isFinite(h) && h >= RH_MIN && h <= RH_MAX) out.rhMax = h;
  if (SUN_CHOICES.indexOf(o.sun) >= 0) out.sun = o.sun;
  if (AQ_CHOICES.indexOf(o.aq) >= 0) out.aq = o.aq;
  if (Array.isArray(o.window) && o.window.length === 2) {
    const a = Math.round(+o.window[0]), b = Math.round(+o.window[1]);
    if (isFinite(a) && isFinite(b) && a >= 0 && b <= 24 && b - a >= WIN_MIN_SPAN) out.window = [a, b];
  }
  return out;
}
const isDefault = function (p) { return p.rain === "normal" && !p.wind && p.rhMax == null && !p.sun && !p.aq && !p.window && !Object.keys(p.temp).length && !Object.keys(p.mtn).length; };
// True once a climber has set anything (Home's "Finish setting up" asks until then).
export function condPrefsSet(p) { return !!p && !isDefault(p); }
const hasExtras = function (p) { return p.rhMax != null || !!p.sun || !!p.aq || !!p.window; };

let mem = null, acct = null, accountRead = null, rereadAccount = null, syncState = "local", saveTimer = null;
const subs = new Set(), syncSubs = new Set();
const notify = function () { subs.forEach(function (cb) { cb(); }); };
const setSync = function (s) { if (syncState !== s) { syncState = s; syncSubs.forEach(function (cb) { cb(); }); } };
const owner = function () { try { return localStorage.getItem(OWNER_KEY); } catch (e) { return null; } };
const keepLocal = function (p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); if (acct) localStorage.setItem(OWNER_KEY, acct); } catch (e) { /* private mode: the session copy stands */ }
};
// The account whose copy is behind this device's, or null. "<uid>:new" = made before this device ever held that account's copy, so it is laid over the copy rather than replacing it.
const dirtyFor = function () { try { return localStorage.getItem(DIRTY_KEY); } catch (e) { return null; } };
const setDirty = function (uid) { try { if (uid) localStorage.setItem(DIRTY_KEY, uid); else localStorage.removeItem(DIRTY_KEY); } catch (e) { /* private mode: nothing survives the tab anyway */ } };
const read = function () {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return cleanPrefs(JSON.parse(raw));
  } catch (e) { /* unreadable: fall through to the older keys */ }
  // Older builds kept one choice per key: a temperature range, a wind range, a preset name, the rain choice. Carry them over.
  const b = BAND_PREF.load(), tr = TEMP_RANGE_PREF.load(), wr = WIND_RANGE_PREF.load();
  const p = { rain: RAIN_PREF.load(), temp: {}, wind: wr };
  if (tr) p.temp.all = tr; else if (TEMP_BANDS[b]) p.temp.all = TEMP_BANDS[b].slice();
  return cleanPrefs(p);
};
const snap = function () { if (!mem) mem = read(); return mem; };
const SERVER = DEFAULTS;

function subscribe(cb) {
  subs.add(cb);
  const onStorage = function (e) { if (!e || e.key == null || e.key === KEY) { mem = read(); cb(); } };
  try { window.addEventListener("storage", onStorage); } catch (e) { /* no window (SSR) */ }
  return function () { subs.delete(cb); try { window.removeEventListener("storage", onStorage); } catch (e) { /* no window */ } };
}
function subscribeSync(cb) { syncSubs.add(cb); return function () { syncSubs.delete(cb); }; }

const pushNow = function () {
  const uid = acct, sent = snap();
  clearTimeout(saveTimer); saveTimer = null;
  // Never over an account copy that has not been read: the choice waits, marked, and goes when the read lands.
  if (!uid || accountRead !== uid) return;
  setSync("saving");
  // A newer change made while this one was on its way has its own save coming: only the last one may say "saved".
  saveMyCondPrefs(uid, sent).then(function () { if (acct !== uid || mem !== sent) return; setDirty(null); setSync("saved"); }, function () { if (acct === uid && mem === sent) setSync("failed"); });
};
// Leaving the app inside the pause: send what is waiting now, not in 600 ms that may never come.
const flush = function () { if (saveTimer && typeof document !== "undefined" && document.visibilityState === "hidden") pushNow(); };
try { document.addEventListener("visibilitychange", flush); } catch (e) { /* no document (SSR) */ }
// mut gets a copy of the current prefs and returns the next ones.
export function updateCondPrefs(mut) {
  // Before the account has been read, a device that last belonged to someone else starts from the defaults here too.
  const fresh = !!acct && (owner() !== acct || dirtyFor() === acct + ":new");
  const other = acct && owner() && owner() !== acct;
  const cur = other ? cleanPrefs(null) : snap();
  const next = cleanPrefs(mut(Object.assign({}, cur, { temp: Object.assign({}, cur.temp), mtn: Object.assign({}, cur.mtn) })));
  mem = next;
  keepLocal(next);
  notify();
  if (acct) { setDirty(fresh ? acct + ":new" : acct); if (accountRead === acct) setSync("saving"); clearTimeout(saveTimer); saveTimer = setTimeout(pushNow, 600); }
}
// "Try again": the save when the account's copy has been read, else the read itself.
const retryCondSave = function () { if (acct && accountRead === acct) pushNow(); else if (rereadAccount) { setSync("loading"); rereadAccount(); } };
// The account's copy with this device's own choices laid over it.
const overlay = function (under, over) {
  const out = Object.assign({}, under, { temp: Object.assign({}, under.temp, over.temp), mtn: Object.assign({}, under.mtn) });
  Object.keys(over.mtn).forEach(function (k) { out.mtn[k] = Object.assign({}, under.mtn[k], over.mtn[k]); });
  ["wind", "rhMax", "sun", "aq", "window"].forEach(function (k) { if (over[k] != null) out[k] = over[k]; });
  if (over.rain !== "normal") out.rain = over.rain;
  return cleanPrefs(out);
};
// { rain, temp: { all, sport, trad, toprope, bouldering, mountaineering, scrambling, alpine, ice, mixed }, wind: [lo, hi] mph, rhMax, sun, aq, window, mtn: { scope: limits } } — what the controls edit.
export function useCondPrefs() { return useSyncExternalStore(subscribe, snap, function () { return SERVER; }); }
// "local" (signed out), "loading", "saving", "saved" or "failed".
export function useCondSync() { return useSyncExternalStore(subscribeSync, function () { return syncState; }, function () { return "local"; }); }
// What scoreForecast takes.
export function scorePrefs(p) { return { temp: p.temp, wind: p.wind, rhMax: p.rhMax, sun: p.sun, aq: p.aq, window: p.window, rainCaution: p.rain }; }

/* Mount ONCE in App with the signed-in user's id (null when signed out). Reads the account's copy
   on sign-in and keeps the store pointed at that account for the writes. */
export function useCondPrefsAccount(uid) {
  const q = useMyCondPrefs(uid);
  const done = useRef(null);
  const reread = q.refetch;
  useEffect(function () { rereadAccount = reread; }, [reread]);
  useEffect(function () {
    acct = uid || null;
    if (!uid) { done.current = null; accountRead = null; clearTimeout(saveTimer); saveTimer = null; setSync("local"); return; }
    setSync(done.current === uid ? syncState : "loading");
  }, [uid]);
  useEffect(function () {
    if (!uid || done.current === uid) return;
    if (q.isError) { setSync("failed"); return; }
    if (!q.isSuccess) return;
    done.current = uid; accountRead = uid;
    const o = owner(), dirty = dirtyFor();
    if (o && o !== uid) { mem = cleanPrefs(null); keepLocal(mem); notify(); }
    const remote = q.data ? cleanPrefs(q.data) : null;
    // A change made here that never reached the account is NEWER than the account's copy: send it, don't undo it.
    if (o === uid && (dirty === uid || dirty === uid + ":new")) {
      if (remote && dirty !== uid) { mem = overlay(remote, snap()); keepLocal(mem); notify(); }
      pushNow(); return;
    }
    if (remote && !isDefault(remote)) { mem = remote; keepLocal(mem); notify(); setSync("saved"); }
    else if (!isDefault(snap())) pushNow();
    else { keepLocal(snap()); setSync("saved"); }
  }, [uid, q.isSuccess, q.isError, q.data]);
}

const NAME = { cool: "Cool", standard: "Mild", warm: "Warm" };
const hourName = function (h) { return (h % 12 || 12) + (h % 24 < 12 ? " AM" : " PM"); };
// The daylight window's scale: a mark every third hour, written short ("9a", "3p") so nine fit a phone.
const HOUR_TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24];
const hourTick = function (h) { return (h % 12 || 12) + (h % 24 < 12 ? "a" : "p"); };
const rangeText = function (r) { return uTemp(r[0]) + "–" + uTemp(r[1]); };
// A mountain range runs below zero, and "-1°–50°" reads as a minus beside a dash: spelled out in sentences.
const spanText = function (r) { return uTemp(r[0]) + " to " + uTemp(r[1]); };
const same = function (a, b) { return !!a && !!b && a[0] === b[0] && a[1] === b[1]; };
const LBL = { fontSize: 10.5, fontWeight: 800, color: C.label, letterSpacing: 0.5, textTransform: "uppercase", marginBottom: 5 };
const NOTE = { fontSize: 11.5, color: C.textMuted, lineHeight: 1.5, marginTop: 6 };
// A section of the panel, and the small caption over each group of scope chips.
const HEAD = { fontSize: 13.5, fontWeight: 800, color: C.text, marginBottom: 8 };
const GROUP = { fontSize: 11.5, fontWeight: 700, color: C.textSub, marginBottom: 6 };
const SECTION = { borderTop: "1px solid " + C.border, paddingTop: 16 };
// A step the climber can SEE: a whole degree C when metric, a whole degree F otherwise, and a whole km/h or mph.
const snapTemp = function (f) { return uTempIn(uTempN(f)); };
const snapWind = function (m) { return uImp() ? Math.round(m) : Math.round(m * KM_PER_MI) / KM_PER_MI; };
const stepTemp = function () { return uImp() ? 1 : 1.8; };
const stepWind = function () { return uImp() ? 1 : KM_PER_MI; };
const SYNC_TEXT = {
  local: "Saved on this device. Sign in to keep it on your account.",
  loading: "Checking your account…",
  saving: "Saving to your account…",
  saved: "Saved to your account.",
  failed: "Couldn’t reach your account, so this is kept on this device for now."
};

/* YOUR LIMITS for one mountain discipline: what each is called there, and what a pick means. The same figure is a
   different question on ice ("rain on it") and on a scramble ("dry rock"), so the words belong to the scope. */
const upTo = function (t) { return "Up to " + t; };
const LIMIT_WORDS = {
  wind: { name: function () { return "Strongest wind"; }, pick: function (v) { return upTo(uWind(v)); }, note: { mountaineering: "The top gust up high, from midnight to sunset: a summit day starts in the dark.", scrambling: "The top gust on the ridge. It is balance you lose first.", alpine: "The top gust up high, from midnight to sunset.", ice: "The top gust in daylight. Wind also loads the slopes above a gully with snow.", mixed: "The top gust in daylight." } },
  snow: { name: function () { return "New snow"; }, pick: function (v) { return v === 0 ? "None" : upTo(uSnowfall(v)); }, note: { mountaineering: "The most that falls in a day, the day before or on the day. Deep snow is slow to break trail in and loads slopes.", scrambling: "Snow on the holds turns a scramble into a winter climb.", alpine: "The most that falls in a day, the day before or on the day.", ice: "The most that falls in a day. It sheds down gullies and loads the slopes above them.", mixed: "The most that falls in a day, the day before or on the day." } },
  dry: { name: function (s) { return s === "ice" || s === "mixed" ? "No rain on the route" : "Dry rock"; }, pick: function (v) { return "Dry for " + v + " h"; }, note: { scrambling: "No rain for that long before the day, or on it. Scramble grades assume dry rock.", alpine: "No rain for that long before the day, or on it.", ice: "No rain for that long before the day, or on it. Rain weakens ice and brings it down.", mixed: "No rain for that long before the day, or on it. It refreezes as a glaze." } },
  cold: { name: function (s) { return s === "mixed" ? "Frozen up" : "Cold enough to form"; }, pick: function (v, s) { return v === COLD_OF[s] ? "All " + v + " days" : "At least " + v + " days"; }, note: { ice: "Days that stayed below freezing in the week before.", mixed: "Days that stayed below freezing in the two weeks before. Turf and loose blocks take a long spell to freeze in." } },
  freeze: { name: function () { return "Overnight freeze"; }, pick: function () { return "Must freeze"; }, off: "Don’t mind", note: { mountaineering: "The snow freezes the night before, so it is firm to climb and bridges are stronger. Asked only on routes that hold snow." } },
  storm: { name: function () { return "Thunderstorms"; }, pick: function () { return "None in the forecast"; }, off: "Don’t mind", note: {} },
  clear: { name: function () { return "Visibility"; }, pick: function () { return "No fog"; }, off: "Don’t mind", note: { mountaineering: "No daylight hour in fog or cloud, for finding the way.", scrambling: "No daylight hour in fog or cloud, for finding the line." } },
  aqi: { name: function () { return "Smoke"; }, pick: function (v) { return "Up to AQI " + v; }, note: {} },
};
export const limitName = function (key, scope) { return LIMIT_WORDS[key].name(scope); };

/* The controls. `disc` is the route's discipline when shown on a route: a mountain route shows that kind alone, a crag
   route the crag kinds; in Settings and the Menu there is none, so every kind can be picked. */
/* `onSignIn`, where the caller can open sign-in (the Menu's Your conditions, Settings), turns the signed-out line into an action:
   it used to say "Sign in to keep it on your account" with nothing to tap (owner 2026-11-05). The route page's temperature box has
   no sign-in path, so it passes none and keeps the plain line. */
/** @param {{disc?: string, onSignIn?: () => void}} props */
export function CondPrefsControls({ disc, onSignIn }) {
  const p = useCondPrefs();
  const sync = useCondSync();
  const [scope, setScope] = useState(scopeForDiscipline(disc));
  const ownOnly = !!RANGE_ONLY[scope];
  const chip = function (on, label, onClick, key) { return <button key={key} onClick={onClick} aria-pressed={on} style={{ minHeight: 44, padding: "8px 12px", borderRadius: 8, border: "1px solid " + (on ? C.green : C.border), background: on ? C.greenBg : "transparent", color: on ? C.green : C.textSub, fontSize: 12, fontWeight: on ? 800 : 600, cursor: "pointer" }}>{label}</button>; };
  const own = scope !== "all" && !!p.temp[scope];
  const eff = scope === "all" ? (p.temp.all || TEMP_BANDS.standard) : ownOnly ? (p.temp[scope] || null) : resolveRange(scorePrefs(p), scope).range;
  const span = scope === "scrambling" ? SCRAMBLE_SPAN : ownOnly ? COLD_SPAN : CRAG_SPAN;
  const shown = eff ? [Math.max(span[0], Math.min(eff[0], span[1] - MIN_SPAN)), Math.min(span[1], Math.max(eff[1], span[0] + MIN_SPAN))] : null;
  const setRange = function (r) { updateCondPrefs(function (x) { x.temp[scope] = r; return x; }); };
  const clearRange = function () { updateCondPrefs(function (x) { delete x.temp[scope]; return x; }); };
  // Plain one-handle sliders for what has no unit to convert (a percentage, an hour of the day).
  const slider = function (label, val, min, max, onChange, text) {
    return <label style={{ display: "block", marginBottom: 8 }}><div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: C.textSub, fontWeight: 600, marginBottom: 2 }}><span>{label}</span><span style={{ color: C.text, fontWeight: 800 }}>{text}</span></div>
      <input type="range" aria-label={label} aria-valuetext={text} min={min} max={max} step={1} value={val} onChange={function (e) { onChange(+e.target.value); }} style={{ width: "100%", accentColor: C.green }} /></label>;
  };
  const scopeName = scope === "all" ? "all crag climbing" : ownOnly ? RANGE_ONLY[scope] : DISC_NAME[scope];
  const wind = p.wind || WIND_DEFAULT;
  const [more, setMore] = useState(hasExtras(p));
  const rh = p.rhMax == null ? RH_FULL_PCT : p.rhMax;
  const win = p.window || [6, 20];
  const setWin = function (a, b) { updateCondPrefs(function (x) { x.window = [a, b]; return x; }); };
  const mine = p.mtn[scope] || {};
  const setLimit = function (k, v) { updateCondPrefs(function (x) { const m = Object.assign({}, x.mtn[scope]); if (v == null) delete m[k]; else m[k] = v; x.mtn[scope] = m; return x; }); };
  /* What is set for each kind, in words under its name. It was a green dot, on some kinds and not others, that only a
     line of small print explained (owner, 2026-12-25: "why is there a green dot on some disciplines but not on others?"). */
  const scopeSub = function (k) {
    if (k === "all") return spanText(p.temp.all || TEMP_BANDS.standard);
    if (!RANGE_ONLY[k]) return p.temp[k] ? spanText(p.temp[k]) : k === "bouldering" && !p.temp.all ? spanText(TEMP_BANDS.cool) : "Same as all"; // bouldering's own default is cooler
    const n = Object.keys(p.mtn[k] || {}).length + (p.temp[k] ? 1 : 0);
    return n ? n + " set" : "Not set";
  };
  const scopeChip = function (d) { return chip(scope === d[0], <><span style={{ display: "block" }}>{d[1]}</span>{" "}<span style={{ display: "block", fontSize: 10.5, fontWeight: 600, color: C.textMuted, marginTop: 1 }}>{scopeSub(d[0])}</span></>, function () { setScope(d[0]); }, d[0]); };
  const cragScopes = [["all", "All crag climbing"]].concat(COND_DISCS.map(function (k) { return [k, DISC_NAME[k]]; }));
  const mtnScopes = Object.keys(RANGE_ONLY).map(function (k) { return [k, RANGE_ONLY[k]]; });
  // A route's own box is about that route's kind of climbing; Settings and the Menu pass no `disc` and show every kind.
  const showCrag = !disc || !RANGE_ONLY[scopeForDiscipline(disc)], showMtn = !disc;
  return <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
    <div style={{ fontSize: 12.5, color: C.textSub, lineHeight: 1.5 }}>{"Changes save as you make them, and every route’s Conditions tab uses them straight away. "}<b style={{ color: sync === "failed" ? C.amber : C.text }}>{sync === "saving" ? "Saving…" : sync === "loading" ? "Checking your account…" : sync === "failed" ? "Not on your account yet." : "Saved."}</b></div>
    {showCrag ? <div>
      <div style={GROUP}>Crag climbing · sets the conditions score</div>
      <div role="group" aria-label="Crag climbing to set conditions for" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{cragScopes.map(scopeChip)}</div>
      {showMtn ? <><div style={{ ...GROUP, marginTop: 12 }}>Mountain climbing · checked against each day’s forecast</div>
      <div role="group" aria-label="Mountain climbing to set conditions for" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{mtnScopes.map(scopeChip)}</div></> : null}
    </div> : null}
    <div style={showCrag ? SECTION : undefined}>
      <div style={HEAD}>{(scope === "all" ? "Crag climbing" : scopeName) + ": temperature"}</div>
      {shown ? <RangeSlider label={(ownOnly ? "Temperatures I like, " : "Ideal temperature, ") + scopeName} min={span[0]} max={span[1]} minGap={MIN_SPAN} step={stepTemp()} value={shown} fmt={uTemp} snap={snapTemp} onChange={setRange} /> : null}
      {ownOnly ? null : <div role="group" aria-label={"Quick ranges for " + scopeName} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
        {chip(scope === "all" ? !p.temp.all : !own, scope === "all" ? "Default" : "Same as all crag climbing", clearRange, "d")}
        {["cool", "standard", "warm"].map(function (k) { return chip(scope === "all" ? same(p.temp.all, TEMP_BANDS[k]) : same(p.temp[scope], TEMP_BANDS[k]), NAME[k] + " " + rangeText(TEMP_BANDS[k]), function () { setRange(TEMP_BANDS[k].slice()); }, k); })}
      </div>}
      <div style={NOTE}>{ownOnly
        ? (own ? "Each day on the Conditions tab of " + scopeName.toLowerCase() + " routes says whether the forecast temperatures fall in " + spanText(eff) + ". Drag either end to yours." : "No range set, so " + scopeName.toLowerCase() + " routes show no temperature line. There is no suggested range: set the temperatures you like.")
        : "Anything from " + rangeText(eff) + " scores full marks for " + scopeName + (scope === "all" ? ", unless you give a discipline its own range" : own ? "" : ", from your all-crag range") + "; the score fades to nothing " + uTempDelta(25) + "° below it and " + uTempDelta(20) + "° above. Drag either end." + (scope === "all" ? " Default is Mild, and Cool for bouldering." : "")}</div>
      {/* A range-only scope is on or off: one plain action says which way it goes (was two chips, "Not set" / "My range", that read as a choice of values). */}
      {ownOnly ? (own
        ? <button onClick={clearRange} style={{ minHeight: 44, background: "none", border: "none", color: C.blue, fontSize: 12.5, fontWeight: 700, cursor: "pointer", ...TEXT_TAP }}>{"Remove my " + scopeName.toLowerCase() + " range"}</button>
        : <div style={{ marginTop: 8 }}><button onClick={function () { setRange(RANGE_START[scope].slice()); }} style={{ minHeight: 44, padding: "8px 16px", borderRadius: 8, border: "1px solid " + C.green, background: "transparent", color: C.green, fontSize: 12.5, fontWeight: 800, cursor: "pointer" }}>{"Set a range for " + scopeName.toLowerCase()}</button></div>) : null}
    </div>
    {ownOnly ? <div style={SECTION}>
      <div style={HEAD}>{scopeName + ": your limits"}</div>
      <div style={{ ...NOTE, marginTop: 0, marginBottom: 12 }}>{"Each " + scopeName.toLowerCase() + " route’s Conditions tab says which days are inside these. They are your own preferences: they never change a warning, and a day inside them is not a safety check. Avalanche danger is its own section there."}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {MTN_LIMITS[scope].map(function (k) {
          const W = LIMIT_WORDS[k], name = W.name(scope);
          return <div key={k}>
            <div style={LBL}>{name}</div>
            <div role="group" aria-label={name} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{chip(mine[k] == null, W.off || "No limit", function () { setLimit(k, null); }, "off")}{limitChoices(scope, k).map(function (v) { return chip(mine[k] === v, W.pick(v, scope), function () { setLimit(k, v); }, String(v)); })}</div>
            {W.note[scope] ? <div style={NOTE}>{W.note[scope]}</div> : null}
          </div>;
        })}
      </div>
    </div> : <div style={SECTION}>
      <div style={HEAD}>Crag climbing: wind, rain and more</div>
      <div style={{ ...NOTE, marginTop: 0, marginBottom: 12 }}>Shared by sport, trad, top-rope and bouldering. These change the conditions score.</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
    <div>
      <div style={LBL}>Ideal wind</div>
      <RangeSlider label="Ideal wind" min={WIND_RANGE_PREF.MIN} max={WIND_RANGE_PREF.MAX} minGap={WIND_RANGE_PREF.MIN_GAP} step={stepWind()} value={wind} fmt={uWind} snap={snapWind} onChange={function (r) { updateCondPrefs(function (x) { x.wind = r; return x; }); }} />
      {p.wind ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>{chip(false, "Back to default", function () { updateCondPrefs(function (x) { x.wind = null; return x; }); }, "w")}</div> : null}
      <div style={NOTE}>{"Full marks inside your range, fading to nothing " + uWind(WIND_FADE_UP) + " above it and, if the bottom is above calm, " + uWind(WIND_FADE_DOWN) + " below it. A gust counts at 70%." + (p.wind ? "" : " Default: calm to " + uWind(WIND_DEFAULT[1]) + ".")}</div>
    </div>
    <div><div style={LBL}>After rain</div><div role="group" aria-label="After rain" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{chip(p.rain === "normal", "Usual drying time", function () { updateCondPrefs(function (x) { x.rain = "normal"; return x; }); }, "n")}{chip(p.rain === "cautious", "Give it longer", function () { updateCondPrefs(function (x) { x.rain = "cautious"; return x; }); }, "c")}</div>
      <div style={NOTE}>{p.rain === "cautious" ? "Rock gets half as long again to dry before it counts as dry." : "Rock gets the usual drying time for its type."}</div></div>
    <div>
      <button onClick={function () { setMore(!more); }} aria-expanded={more} style={{minHeight:44, background: "none", border: "none", color: C.blue, fontSize: 12.5, fontWeight: 700, cursor: "pointer", ...TEXT_TAP }}>{(more ? "Fewer conditions" : "More conditions (optional)") + (hasExtras(p) && !more ? " · some set" : "")}</button>
    </div>
    {more ? <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div>
        <div style={LBL}>Humidity you’re fine with</div>
        <div role="group" aria-label="Humidity you’re fine with" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>{chip(p.rhMax == null, "Default (up to " + RH_FULL_PCT + "%)", function () { updateCondPrefs(function (x) { x.rhMax = null; return x; }); }, "h")}</div>
        {slider("Most humid I’ll climb in", rh, RH_MIN, RH_MAX, function (v) { updateCondPrefs(function (x) { x.rhMax = v; return x; }); }, "up to " + rh + "%")}
        <div style={{ fontSize: 11.5, color: C.textMuted, lineHeight: 1.5 }}>{"Full marks up to " + rh + "%, fading to nothing by " + rhZero(rh) + "%. The friction reading (crisp, okay, greasy) is still about the air, so it can say greasy on a day you’re fine with."}</div>
      </div>
      <div>
        <div style={LBL}>Sun or shade</div>
        <div role="group" aria-label="Sun or shade" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{[[null, "Follow my temperatures"], ["sun", "I want sun"], ["shade", "I want shade"], ["either", "Don’t mind"]].map(function (o) { return chip(p.sun === o[0], o[1], function () { updateCondPrefs(function (x) { x.sun = o[0]; return x; }); }, String(o[0])); })}</div>
        <div style={{ fontSize: 11.5, color: C.textMuted, lineHeight: 1.5, marginTop: 6 }}>{p.sun ? "Walls in " + (p.sun === "either" ? "sun or shade score alike." : p.sun === "sun" ? "sun score highest." : "shade score highest.") : "Without a choice, it wants sun when it’s cold for you and shade when it’s hot."}</div>
      </div>
      <div>
        <div style={LBL}>Daylight window</div>
        <div role="group" aria-label="Daylight window" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>{chip(!p.window, "Any daylight hour", function () { updateCondPrefs(function (x) { x.window = null; return x; }); }, "any")}</div>
        <RangeSlider label="Daylight window" min={0} max={24} minGap={WIN_MIN_SPAN} step={1} value={win} fmt={hourName} snap={Math.round} ticks={HOUR_TICKS} tickFmt={hourTick} ends={["start no earlier than", "finish by"]} onChange={function (r) { setWin(r[0], r[1]); }} />
        <div style={{ fontSize: 11.5, color: C.textMuted, lineHeight: 1.5, marginTop: 4 }}>{p.window ? "The best window is picked from " + hourName(win[0]) + " to " + hourName(win[1]) + ". Hours outside it are still shown." : "The best window can fall in any daylight hour."}</div>
      </div>
      <div>
        <div style={LBL}>Smoke and air quality</div>
        <div role="group" aria-label="Smoke and air quality" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{[[null, "Standard"], ["sensitive", "Sensitive lungs"], ["relaxed", "Relaxed"]].map(function (o) { return chip(p.aq === o[0], o[1], function () { updateCondPrefs(function (x) { x.aq = o[0]; return x; }); }, String(o[0])); })}</div>
        <div style={{ fontSize: 11.5, color: C.textMuted, lineHeight: 1.5, marginTop: 6 }}>{(function () { var l = AQ_LIMITS[p.aq] || AQ_LIMITS.default; return "Above AQI " + l[0] + " the score is held to 2 ★ and above " + l[1] + " to 1 ★." + (p.aq === "relaxed" ? " Above AQI 300 (hazardous) it is held to 1 ★ whatever you pick." : ""); })()}</div>
      </div>
    </div> : null}
      </div>
    </div>}
    <div style={SECTION}>
      <div role="status" style={{ fontSize: 11.5, color: sync === "failed" ? C.amber : C.textMuted, lineHeight: 1.5 }}>{sync === "local" && onSignIn ? "Saved on this device." : (SYNC_TEXT[sync] || SYNC_TEXT.local)}</div>
      {sync === "failed" ? <button onClick={retryCondSave} style={{ minHeight: 44, background: "none", border: "none", color: C.blue, fontSize: 12.5, fontWeight: 700, cursor: "pointer", ...TEXT_TAP }}>Try again</button> : null}
      {sync === "local" && onSignIn ? <button onClick={onSignIn} style={{ minHeight: 44, background: "none", border: "none", color: C.blue, fontSize: 12.5, fontWeight: 700, cursor: "pointer", ...TEXT_TAP }}>Sign in to keep it on your account</button> : null}
    </div>
  </div>;
}
