// ONE LINE OF ADVICE beside a crew's size (owner-approved mockup, 2026-12-24): it suggests, and never blocks or changes a size.
// Glacier (three is the usual minimum, for a crevasse rescue), bouldering (pads and spotters) and ice (falling ice) are
// what the climbing schools and clubs teach; the even-numbers and alpine lines are judgment.
const PAIRS = "Even numbers work best: one belayer for each climber.";
/** @type {Record<string, string>} */
const BY_DISC = {
  sport: PAIRS, trad: PAIRS, toprope: PAIRS,
  bouldering: "More is better here: more pads and more spotters.",
  ice: "Keep it small: falling ice hits whoever is below.",
  alpine: "Two or three usually moves fastest.",
};
const GLACIER_DISCS = new Set(["alpine", "mountaineering", "scrambling", "hiking", "ice", "mixed"]);

/** The line for a crew, or "" when there is nothing worth saying.
 * `glacier` is routeTerrain(route).glacierTravel: "yes" is a reviewed answer; "likely" is only a word in the route's text, so it says "may".
 * @param {string | null | undefined} disc
 * @param {{ glacier?: string | null, size?: number | string | null }} [opts] `size`: the crew's limit; 0 or blank = none set.
 * @returns {string} */
export function partySizeHint(disc, opts) {
  const d = disc || "", glacier = opts && opts.glacier, size = Number(opts && opts.size) || 0;
  if (GLACIER_DISCS.has(d) && (glacier === "yes" || glacier === "likely")) {
    const head = "This route " + (glacier === "yes" ? "crosses" : "may cross") + " a glacier. Three or more is the usual minimum";
    return size > 0 && size < 3 ? head + ", so there are enough people for a crevasse rescue. Two is for teams trained in it." : head + ".";
  }
  return BY_DISC[d] || "";
}
