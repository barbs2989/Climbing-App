// Which profile skills (the keys of SKILLS in ClimbMatchCore.jsx) matter most to a partner, per
// discipline, most telling first: Find's climber cards show the first three a climber has listed for
// the discipline being searched, and the rest behind "+N more" (owner-approved mockup, 2026-12-24).
// A route page's Find tab shows the skills THAT route asks for instead, when it has them on file (skillNeedFor).
// Keys only, so a script can run it. A key that SKILLS does not have simply never matches.
import { requiredSkillKeys } from "./requiredSkills.js";
import { climbNoun, discLabel } from "./discLabels.js";
// Checked on 2026-12-24 against what 2,160 real routes ask for (requiredSkillKeys over partner_requirements): alpine, scrambling,
// mountaineering and trad follow it, with the skills a partner's safety rests on kept near the front. Sport, top rope,
// bouldering, ice, mixed and aid had two such routes or fewer each, so those lists are judgment.
/** @type {Record<string, string[]>} */
export const DISCIPLINE_SKILLS = {
  sport: ["leadbelay", "softcatch", "sportlead", "trbelay", "cleaning"],
  trad: ["tradlead", "gear", "anchors", "rappelling", "multipitch", "crack", "offwidth", "belayabove", "leadbelay"],
  toprope: ["trbelay", "leadbelay", "anchors", "cleaning"],
  bouldering: ["spotting", "steep", "slab"],
  scrambling: ["scrambling", "navigation", "selfarrest", "weather"],
  alpine: ["tradlead", "rappelling", "anchors", "multipitch", "navigation", "crack", "scrambling", "glacier", "selfarrest", "simul"],
  mountaineering: ["selfarrest", "glacier", "navigation", "crevasse", "ropeteam", "crampons", "scrambling", "weather", "avyterrain"],
  ice: ["icelead", "iceanchors", "avyterrain", "leadbelay", "crampons"],
  mixed: ["mixed", "icelead", "anchors", "gear", "crampons"],
  aid: ["aid", "bigwall", "ascending", "gear"],
};

/** What a climber's card should look for: the skill keys, most telling first, and the words over them.
 * `route` is true when they are the route's own required skills, false when they are a discipline's.
 * @typedef {{ disc: string, keys: string[], title: string, route: boolean }} SkillNeed */

/** The picked discipline's skills; else, on a route's page, that route's own required skills (`partner_requirements`), and
 * where it names fewer than two the app can read, its discipline's. Null = nothing to show.
 * @param {string | null | undefined} picked The Discipline filter ("All" or blank = none).
 * @param {{discipline?: string | null, partnerRequirements?: unknown} | null} [route]
 * @returns {SkillNeed | null} */
export function skillNeedFor(picked, route) {
  const own = (route && route.discipline) || "";
  const disc = picked && picked !== "All" ? picked : own;
  const list = DISCIPLINE_SKILLS[disc] || [];
  if (route && disc === own) {
    const req = /** @type {{requiredSkills?: ReadonlyArray<string>} | null | undefined} */ (route.partnerRequirements);
    const rank = (/** @type {string} */ k) => (list.includes(k) ? list.indexOf(k) : list.length);
    const keys = requiredSkillKeys(req && req.requiredSkills).sort((a, b) => rank(a) - rank(b));
    if (keys.length > 1) return { disc, keys, title: "Skills for this " + climbNoun(route), route: true };
  }
  return list.length ? { disc, keys: list, title: discLabel(disc) + " skills", route: false } : null;
}
