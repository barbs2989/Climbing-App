// lib/save.js — one way to save, and one way to say a save failed. Every button that writes something needs the
// same five steps: change the screen, send it, put the screen back if the send fails, say what failed, and say why
// when the reason is known. Written out by hand, the copies disagreed: some missed a THROWN error, some a RETURNED
// one ({ error }), some showed the database's own wording. saveChange() is those steps once.
//
//   saveChange({ apply, send, done, undo, couldnt, say }, showToast)
//     apply    change the screen now (optional)
//     send     start the write; a throw, a rejection and a returned { error } all count as failed
//     done     after it is stored: a toast to show, or a function given the result (it may return a toast)
//     undo     put the screen back; given the error
//     couldnt  the failed act in the climber's words, "leave that crew": the toast is "Couldn’t leave that crew — try again."
//     say      a better sentence for one particular failure; "" or null falls through to the usual one.
//              `false` says nothing: undo() has taken over (it asks something, or opened another path).
//
// It resolves { ok: true, data } or { ok: false, error } and never rejects because a write failed, so a caller may
// ignore it. A bug inside done() is NOT a failed save: it rejects, reaches the crash log, and undoes nothing.

import { reportFailedSave } from "./errorReport.js";

const OFFLINE = /failed to fetch|load failed|network ?error|networkerror|network request failed|fetch failed/i;
const INTERNAL = /row-level security|permission denied|violates|could not find the function|schema cache/i;

/** Did the request never reach the server? @param {any} e */
export function isConnectionFailure(e) {
  return OFFLINE.test(String((e && e.message) || ""));
}

/**
 * The reason a write was refused, when it is a sentence written for a climber: one of our own functions' errors, or
 * one a database function raised (P0001, 22023, 42501). Anything else (a constraint's name, a policy) is null.
 * @param {any} e
 * @returns {string|null}
 */
export function refusalText(e) {
  const m = e && e.message ? String(e.message).trim() : "";
  if (!m || INTERNAL.test(m) || isConnectionFailure(e)) return null;
  const ours = !e.code && e.name === "Error" && e.status == null && e.statusCode == null;
  if (!ours && !["P0001", "22023", "42501"].includes(e.code)) return null;
  const why = m.replace(/^That (didn[’']t save|could not be recorded)\s*(—|:|\.)\s*/i, "");
  return why ? (why.charAt(0).toUpperCase() + why.slice(1)).replace(/([^.!?])$/, "$1.") : null;
}

/** The one failure sentence. @param {string} couldnt @param {any} e */
export function saveFailedText(couldnt, e) {
  const why = refusalText(e);
  if (why) return "Couldn’t " + couldnt + ". " + why;
  return "Couldn’t " + couldnt + (isConnectionFailure(e) ? " — check your connection and try again." : " — try again.");
}

/**
 * @template T
 * @param {{ apply?: () => void, send: () => T | PromiseLike<T>, done?: string | ((data: T) => unknown), undo?: (e: any) => void, couldnt: string, say?: (e: any) => string | false | null | undefined }} o
 * @param {(text: string, ms?: number) => void} toast
 * @returns {Promise<{ ok: true, data: T } | { ok: false, error: any }>}
 */
export async function saveChange(o, toast) {
  if (o.apply) o.apply();
  let data;
  try {
    data = await o.send();
    const refused = data && typeof data === "object" ? /** @type {any} */ (data).error : null;
    if (refused) throw refused;
  } catch (error) {
    if (o.undo) o.undo(error);
    const said = o.say ? o.say(error) : null;
    // A save the server broke on reaches the team (0694). Not one it refused in words meant for the climber; not one
    // the caller knew what to say about (`say` answered with a sentence or `false`; "" is no answer: a taken username, a request sent twice, are the app working);
    // and not a phone without signal (reportFailedSave drops that one).
    if (!refusalText(error) && !said && said !== false) reportFailedSave(error, o.couldnt);
    if (said !== false) toast(said || saveFailedText(o.couldnt, error), 4200);
    return { ok: false, error };
  }
  const words = typeof o.done === "function" ? o.done(data) : o.done;
  if (typeof words === "string" && words) toast(words);
  return { ok: true, data };
}
