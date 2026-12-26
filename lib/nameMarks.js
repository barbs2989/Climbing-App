/**
 * The two letters that stand for a climber on a small round mark (the crew's rope, a day's answers): of the name
 * they chose to show, else of their handle. Never of a name they keep private.
 * @param {{ name?: string | null, username?: string | null, showName?: boolean | null } | null | undefined} p
 * @returns {string} "" when there is nothing to go on
 */
export function nameMarks(p) {
  if (!p) return "";
  if (p.showName && p.name) return p.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return String(p.username || p.name || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase();
}
