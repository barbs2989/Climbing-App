// The per-plan gain/loss rule, shared by audit:itinerary-gain-loss (every stored plan) and the trip-plan
// apply scripts (before a write). What each finding means: the header of scripts/audit-itinerary-gain-loss.mjs.
const num = (v) => (v == null || v === "" || !Number.isFinite(+v) ? null : +v);
const hoursHi = (h) => { if (h == null || h === "") return null; if (typeof h === "number") return h; const m = String(h).match(/(\d+(?:\.\d)?)\s*(?:[-–]\s*(\d+(?:\.\d)?))?/); return m ? +(m[2] || m[1]) : null; };
const ONE_WAY = /traverse|loop|\bto\b|via .* to |point.to.point|descent|ski.?out|\bthru\b|link.?up|north.*to.*south|from .* to /i;

/** Every way one plan's gain/loss figures contradict themselves or the route; [] when they hold. */
export function gainLossFindings(route, it) {
  const out = [];
  const days = (it && Array.isArray(it.days) ? it.days : []);
  const g = days.map((d) => num(d.gainFt)), l = days.map((d) => num(d.lossFt));
  const haveG = g.filter((v) => v != null).length, haveL = l.filter((v) => v != null).length;
  if (!haveG && !haveL) return out;
  days.forEach((d, i) => {
    const at = "day " + (i + 1) + (d.title ? " (" + d.title + ")" : "");
    const hh = hoursHi(d.hours), mi = num(d.miles);
    if (g[i] != null && hh && g[i] / hh > 2000) out.push({ kind: "pace", day: i + 1, msg: at + ": " + g[i] + " ft gain in " + hh + " h is " + Math.round(g[i] / hh) + " ft/hr" });
    if (g[i] != null && mi && g[i] / mi > 2500) out.push({ kind: "pace", day: i + 1, msg: at + ": " + g[i] + " ft gain over " + mi + " mi is " + Math.round(g[i] / mi) + " ft/mi" });
    if (l[i] != null && mi && l[i] / mi > 2500) out.push({ kind: "pace", day: i + 1, msg: at + ": " + l[i] + " ft loss over " + mi + " mi is " + Math.round(l[i] / mi) + " ft/mi" });
    if (l[i] != null && hh && l[i] / hh > 3000) out.push({ kind: "pace", day: i + 1, msg: at + ": " + l[i] + " ft loss in " + hh + " h is " + Math.round(l[i] / hh) + " ft/hr" });
  });
  const sg = g.reduce((a, v) => a + (v || 0), 0), sl = l.reduce((a, v) => a + (v || 0), 0);
  const oneWay = ONE_WAY.test(route.name || "");
  if (!oneWay && haveG && haveL && haveG === days.length && haveL === days.length && Math.abs(sg - sl) > 0.12 * Math.max(sg, sl) + 250)
    out.push({ kind: "closure", msg: "returns to the trailhead but climbs " + sg + " ft and drops " + sl + " ft" });
  const rg = num(route.gain_ft), rl = num(route.loss_ft);
  if (rg && rl && Math.abs(rl - rg) / rg <= 0.03 && haveG === days.length && Math.abs(sg - rg) > 0.3 * rg + 300)
    out.push({ kind: "whole", msg: "days climb " + sg + " ft; the route page says " + rg + " ft" });
  const hp = num(route.high_point_ft);
  if (hp && haveG === days.length && haveL === days.length) {
    let run = 0, peak = 0;
    for (let i = 0; i < days.length; i++) { run += g[i] - l[i]; peak = Math.max(peak, run); }
    // run is height above the car; the high point can be at most (high_point - car) above it. The car is unknown; the
    // loosest bound is the whole high point (car at sea level), so only an impossible climb is reported
    if (peak > hp + 1500) out.push({ kind: "summit", msg: "the days leave you " + peak + " ft above the car; the high point is " + hp + " ft" });
  }
  return out;
}
