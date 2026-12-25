// Your usual risk tolerance (Settings › Your data & account), which every crew's safety check starts from.
//
// It was App state that nothing stored and, since real crews answer per crew (0314), nothing read: Settings said
// "Risk tolerance saved" and it was gone on the next load (profile audit, second pass, 2026-12-25).
//
// On this DEVICE and never on the account: the safety check promises that nobody sees your answer, and a value that never
// leaves the phone keeps that promise by itself. Keyed by account, so a phone two climbers share does not hand one the
// other's answer.
import { definePref } from "./prefs.js";

const LEVELS = ["conservative", "moderate", "aggressive"];
const prefOf = (uid) => definePref("climbmatch-risk-" + (uid || "local"), ["", ...LEVELS], "");

/** @param {string|null|undefined} uid @returns {string|null} a RISK_LEVELS id, or null when none was picked */
export const loadRisk = (uid) => prefOf(uid).load() || null;
/** @param {string|null|undefined} uid @param {string|null} level null forgets it */
export const saveRisk = (uid, level) => prefOf(uid).save(level || "");
