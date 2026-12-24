// Which profile skills (the keys of SKILLS in ClimbMatchCore.jsx) matter most to a partner, per
// discipline, most telling first: Find's climber cards show the first three a climber has listed for
// the discipline being searched, and the rest behind "+N more" (owner-approved mockup, 2026-12-24).
// Keys only and no imports, so a script can run it. A key that SKILLS does not have simply never matches.
/** @type {Record<string, string[]>} */
export const DISCIPLINE_SKILLS = {
  sport: ["leadbelay", "softcatch", "sportlead", "trbelay", "cleaning"],
  trad: ["tradlead", "gear", "anchors", "multipitch", "rappelling", "belayabove", "leadbelay"],
  bouldering: ["spotting", "steep", "slab"],
  scrambling: ["scrambling", "navigation", "weather"],
  alpine: ["multipitch", "anchors", "rappelling", "navigation", "simul", "selfarrest"],
  mountaineering: ["glacier", "ropeteam", "crevasse", "selfarrest", "crampons", "navigation"],
  ice: ["icelead", "iceanchors", "avyterrain", "leadbelay", "crampons"],
  mixed: ["mixed", "icelead", "anchors", "gear", "crampons"],
  aid: ["aid", "bigwall", "ascending", "gear"],
};

/** The discipline's skills this climber listed, in the discipline's order. `mine` is a list of skill KEYS.
 * @param {string} disc @param {Array<string|null>} mine @returns {string[]} */
export function skillsForDiscipline(disc, mine) {
  const have = new Set(mine);
  return (DISCIPLINE_SKILLS[disc] || []).filter((k) => have.has(k));
}
