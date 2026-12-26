// THE EDIT SHEET'S ROWS, IN AND OUT (src/components/SuggestFix.tsx). An approved edit to a list field
// replaces the whole column, so whatever the sheet does not send is deleted from the page. Pure, no
// imports: check:edit-rows runs these against the shapes the catalog stores.

// Keys each row editor writes itself, every spelling its reader accepts included: an older spelling
// carried through would bring back a value the climber just changed or cleared.
export const ROW_KEYS = {
  waypoints: ["type", "name", "lat", "lng", "elev", "elevFt", "elev_ft", "distMi", "note", "notes", "directions"],
  pitchDetail: ["pitch", "n", "kind", "grade", "lengthM", "gear", "belay", "style", "note", "notes", "bolts", "anchor", "crux", "photos", "comments"],
  rappelDetail: ["n", "lengthM", "anchor", "station", "hazards", "note", "notes"],
  bivy: ["name", "type", "role", "elev", "elevM", "capacity", "water", "permit", "notes", "nights", "why"],
  approachVariants: ["name", "season", "distMi", "gainFt", "hours", "notes", "whyThisWay", "baseFinding", "primary", "longForm", "storedRow", "sameStart", "viaRouteId", "viaPitches", "trip", "camps", "hazards"],
};

/** What a stored row holds that its editor has no box for. The row carries it and sends it back.
 * @param {unknown} row @param {string} field @returns {Record<string, unknown>} */
export function carriedKeys(row, field) {
  const known = ROW_KEYS[field] || [];
  if (!row || typeof row !== "object") return {};
  return Object.fromEntries(Object.entries(row).filter(([k, v]) => v != null && k[0] !== "_" && !known.includes(k)));
}

/** One item per line, blank lines and lines of punctuation dropped. @param {unknown} v @returns {string[]} */
export function lineItems(v) {
  return String(v == null ? "" : v).split(/\n+/).map((s) => s.trim()).filter((s) => s.replace(/[;,.\s—–-]/g, "").length > 0);
}

/** Other details: "Label: value", one per line. `bad` holds the lines that say no label or no value.
 * @param {unknown} v @returns {{ rows: { label: string, value: string }[], bad: string[] }} */
export function factLines(v) {
  const rows = [], bad = [];
  for (const s of String(v == null ? "" : v).split(/\n+/).map((x) => x.trim()).filter(Boolean)) {
    const i = s.indexOf(":"), label = i < 0 ? "" : s.slice(0, i).trim().slice(0, 60), value = i < 0 ? "" : s.slice(i + 1).trim().slice(0, 300);
    if (label && value) rows.push({ label, value }); else bad.push(s);
  }
  return { rows: rows.slice(0, 20), bad };
}

/** The camp editor's nights box: "1, 2", "1-3", "none". null = says nothing about nights, which is not the same as none.
 * @param {unknown} v @returns {number[] | null} */
export function parseNights(v) {
  const s = String(v == null ? "" : v), out = new Set();
  for (const m of s.matchAll(/(\d+)\s*[-–]\s*(\d+)|\d+/g)) {
    const a = parseInt(m[1] || m[0], 10), b = m[2] ? parseInt(m[2], 10) : a;
    for (let n = Math.min(a, b); n <= Math.min(30, Math.max(a, b)); n++) out.add(n);
  }
  if (out.size) return [...out].sort((x, y) => x - y);
  return /\bnone\b/i.test(s) ? [] : null;
}

/** What is wrong with a pair of coordinate boxes, or "". Both blank is fine. @param {unknown} lat @param {unknown} lng */
export function coordProblem(lat, lng) {
  const a = String(lat == null ? "" : lat).trim(), b = String(lng == null ? "" : lng).trim();
  if (!a && !b) return "";
  if (!a || !b) return "needs both a latitude and a longitude";
  const x = Number(a), y = Number(b);
  if (!isFinite(x) || !isFinite(y) || Math.abs(x) > 90 || Math.abs(y) > 180 || (x === 0 && y === 0)) return "has a coordinate that is not a real place";
  return "";
}
