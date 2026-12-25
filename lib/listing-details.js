// TAKING A LISTING DOWN deletes its row, and with it the dates, climbing types and note typed into it: switching List me
// back on starts a blank listing. The one-tap controls (Logbook › Saved's switch, the area page's Listed ✓, List me here in
// Crews › Find) therefore ask first when the listing holds any of those, and stay one tap when it does not
// (saved places audit 2026-12-25). The ✕ and the swipe on Listed areas name the removal themselves and do not ask.
import { askConfirm } from "./ConfirmSheet.jsx";

/** @param {{ disciplines?: unknown, freeFrom?: unknown, note?: unknown } | null | undefined} l */
export const listingHasDetails = (l) => !!(l && ((Array.isArray(l.disciplines) && l.disciplines.length) || l.freeFrom || (typeof l.note === "string" && l.note.trim())));

/** True when the listing may be removed: nothing would be lost, or the climber said yes.
 *  @param {{ disciplines?: unknown, freeFrom?: unknown, note?: unknown } | null | undefined} l @param {string} name @returns {Promise<boolean>} */
export async function okToUnlist(l, name) {
  if (!listingHasDetails(l)) return true;
  return !!(await askConfirm({ title: "Take down your listing at " + name + "?", body: "The dates, climbing types and note you added to it go too.", confirmLabel: "Take it down", cancelLabel: "Keep it" }));
}
