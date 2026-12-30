/* WHICH SKILLS HAVE A GUIDE, without the guides themselves (2026-12-26). A skill name on a profile is a
   link when the skill has a card, and that is asked on the first screen; the cards (lib/skillGuides.js, 78 KB
   of text) are read only once a climber opens one. So the question is answered here, in a few bytes, and the
   text stays out of the first download (it arrives with SkillGuideSheet, see lib/lazyScreens.js).
   A NEW CARD IS ADDED IN BOTH FILES: check:skill-guides fails when this list and the cards differ by one key. */

/** A key SKILLS still carries from before a rename: it opens the card of the skill that replaced it.
    @type {Record<string, string>} */
export const GUIDE_ALIAS = { rappel: "rappelling" };

/** Every key of SKILL_GUIDES, in its order. */
export const GUIDE_KEYS = new Set([
  "leadbelay", "trbelay", "softcatch", "belayabove", "spotting", "sportlead", "tradlead", "multipitch",
  "icelead", "mixed", "aid", "crack", "offwidth", "slab", "steep", "knots",
  "gear", "anchors", "cleaning", "rappelling", "transitions", "ropemgmt", "simul", "shortrope",
  "bigwall", "selfarrest", "crampons", "snowanchors", "iceanchors", "glacier", "ropeteam", "retreat",
  "stuckrope", "belayescape", "loadtransfer", "assistrescue", "haul", "ascending", "counterbalance", "tandemrap",
  "crevasse", "twoperson", "navigation", "scrambling", "avyterrain", "beacon", "weather", "altitude",
  "bivy",
]);

/** Does this skill key open a card? The same answer as !!skillGuide(key). @param {unknown} key @returns {boolean} */
export function hasSkillGuide(key) {
  if (typeof key !== "string") return false;
  return GUIDE_KEYS.has(Object.prototype.hasOwnProperty.call(GUIDE_ALIAS, key) ? GUIDE_ALIAS[key] : key);
}
