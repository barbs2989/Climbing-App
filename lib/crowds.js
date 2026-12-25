// lib/crowds.js — what CROWDS & SOLITUDE says from the climbers' own answers. Pure: rows in, a readout out.

/** The log form's Crowds answers (COND_ENUMS.crowds) on the Solitude rating's own 1-5 scale, whose words are
    CROWDS_KEYS in lib/objKeys.js: 5 alone, 3 a party or two about, 2 usually company, 1 expect queues. */
export const CROWD_SOLITUDE = { "Had it to ourselves": 5, "A few parties": 3, "Busy": 2, "Queueing at the base": 1 };

/** What each Solitude rating means, in the page's words. */
export const SOLITUDE_WORDS = { 5: "Likely to be alone", 4: "Rarely another party", 3: "A party or two about", 2: "Usually company", 1: "Busy, expect queues" };

/** Reports needed before climbers' answers replace the stored rating: one quiet Tuesday is not a quiet climb. */
export const SOLITUDE_MIN = 3;

/**
 * The Solitude rating to draw. From SOLITUDE_MIN answers it is their average, over every season on file (solitude is
 * how a climb usually is, not how it was this month); below that, the stored rating. `n` is 0 for a stored one.
 * @param {(string | null | undefined)[]} answers @param {number | string | null | undefined} stored
 * @returns {{ score: number, n: number } | null}
 */
export function solitudeOf(answers, stored) {
  const pts = (answers || []).map((a) => (a && Object.prototype.hasOwnProperty.call(CROWD_SOLITUDE, a) ? CROWD_SOLITUDE[/** @type {keyof typeof CROWD_SOLITUDE} */ (a)] : 0)).filter(Boolean);
  if (pts.length >= SOLITUDE_MIN) return { score: Math.round(pts.reduce((x, y) => x + y, 0) / pts.length), n: pts.length };
  const s = Math.max(0, Math.min(5, Math.round(Number(stored)) || 0));
  return s ? { score: s, n: 0 } : null;
}

/**
 * Climbs per weekday, Sunday first, by the day each one HAPPENED; null when none carries a date. The caller
 * leaves out conditions-only reports, which are not climbs (isScoutRow).
 * @param {(string | null | undefined)[]} dates
 * @returns {number[] | null}
 */
export function climbsByWeekday(dates) {
  const c = [0, 0, 0, 0, 0, 0, 0];
  (dates || []).forEach((d) => {
    if (typeof d !== "string" || !d) return;
    const dt = new Date(d.length === 10 ? d + "T12:00:00" : d);
    if (!isNaN(dt.getTime())) c[dt.getDay()]++;
  });
  return c.some(Boolean) ? c : null;
}
