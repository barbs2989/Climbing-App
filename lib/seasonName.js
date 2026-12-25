/* Which season a month falls in: the meteorological seasons of the northern hemisphere, which is every state and
   province the catalog holds. One rule for the reports' season blurbs, the GPS tracks' season filter and their tags. */
const LABEL = { winter: "Winter", spring: "Spring", summer: "Summer", fall: "Fall" };
/** @param {number} m the month, January = 0 @returns {"winter"|"spring"|"summer"|"fall"} */
export const seasonOfMonth = (m) => (m <= 1 || m === 11 ? "winter" : m <= 4 ? "spring" : m <= 7 ? "summer" : "fall");
/** The season of a "YYYY-MM-DD", as a climber reads it. A day with no month reads as Winter, as it always has. */
export function seasonName(d) { return LABEL[seasonOfMonth((parseInt((d || "").slice(5, 7), 10) || 1) - 1)]; }
