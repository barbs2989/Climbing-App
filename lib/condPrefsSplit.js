/* THE MOUNTAIN SCOPES WERE SPLIT TWICE, and a range saved before a split is carried onto the new scope once.
     1. 2026-11-23 (owner: "alpine and mountaineering need to be separated"): "alpine" also meant mountaineering
        until then. A copy saved by a build that knew about it carries `split: true`.
     2. 2026-12-25 (owner: "mountaineering needs to be separate from scrambling too. Same with ice and mixed"):
        "mountaineering" also meant scrambling, and "ice" also meant mixed. A copy saved since carries `split: 2`,
        and from then on an absent range means the climber removed it.

   KNOWN GAP, accepted for the rollout (code review of #3783): a tab still running an older build rebuilds the prefs
   from its own key list, so it drops the newer scopes and the limits (lib/condLimits.js), and saves that on any
   change. The next new-build read then carries the older scope across again. No marker can prevent it (the old build
   strips every key it does not know), and it lasts only while such a tab stays open.

   Pure, so check:alpine-conditions runs it. Returns a NEW temp object; never mutates its input. */
export const SPLIT = 2;
export function carryAlpineRange(temp, split) {
  const t = Object.assign({}, temp && typeof temp === "object" ? temp : {});
  if (!split && t.alpine && !t.mountaineering) t.mountaineering = t.alpine;
  if (split !== SPLIT) {
    if (t.mountaineering && !t.scrambling) t.scrambling = t.mountaineering;
    if (t.ice && !t.mixed) t.mixed = t.ice;
  }
  return t;
}
