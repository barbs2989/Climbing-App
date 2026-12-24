import { isHazardTag } from "../ClimbMatchCore.jsx";

/** The hazards in an area's recent logs (`recentTags` from useAreaLatestReports: one list of condition tags per log, no
 *  climber and no climb). Tags are tested AS STORED: re-casing "Avy: Low" once made a low rating a hazard (2026-11-26).
 *  @param {string[][]} recentTags
 *  @returns {{ count: number, tags: [string, number][] }} how many logs carry a hazard, and each hazard with its logs, most first */
export function areaHazards(recentTags) {
  const m = new Map();
  let count = 0;
  (recentTags || []).forEach((tags) => {
    const haz = new Set(tags.map(String).filter((t) => isHazardTag(t)));
    if (haz.size) count++;
    haz.forEach((t) => m.set(t, (m.get(t) || 0) + 1));
  });
  return { count, tags: [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) };
}
