// lib/usePushPermission.js — phone notifications on THIS device: whether they are on, the card that asks for them,
// turning them on and off, and which notification the climber tapped to open the app.
//
// WHEN THE APP ASKS. Never on arrival. `maybeAskPush` is called right after the climber does something another
// person will answer (a friend request, a crew, a proposed day, a message, a request to join), which is the moment
// a notification is worth having. It shows the card at most once until "Later" wears off (lib/push.js askSnoozed),
// and not at all when notifications are already on, blocked, unsupported or could not be read.
//
// Moved out of App (ClimbMatch.jsx) on 2026-12-26, the fifth piece of App's state to get its own file; the code is
// the same. The guards still read it as App's text (MOVED in scripts/lib/guard-sources.mjs), which is why this
// file has exactly one `export default function` and every import on one line.
import { useEffect, useState } from "react";
import { usePush, enablePush, disablePush, askSnoozed, snoozeAsk, pushOwner } from "./push.js";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   sessionKnown: boolean,
 *   showToast: (text: string, ms?: number) => void,
 * }} o  sessionKnown: false while the saved sign-in is still being restored, so this device's notifications are
 *       not read for "nobody" first.
 */
export default function usePushPermission(o) {
  const { uid, sessionKnown, showToast } = o;

  /* `push` is this device's state (lib/push.js usePush): ready, allowed, support, permission, on, failed, key. */
  const [push, refreshPush] = usePush(uid, sessionKnown);
  /* The asking card: null (hidden), "ask" (the browser can be asked), or "home-screen" (an iPhone must add the app
     to its Home Screen first). */
  const [pushAsk, setPushAsk] = useState(/** @type {null | "ask" | "home-screen"} */ (null));
  /* true while a turn-on or turn-off is in flight, so a second tap does nothing */
  const [pushBusy, setPushBusy] = useState(false);

  const maybeAskPush = function () {
    if (!push.ready || !push.allowed || push.failed || push.on || pushAsk || askSnoozed()) return;
    if (push.support === "ok" && push.permission === "default") setPushAsk("ask");
    else if (push.support === "home-screen") setPushAsk("home-screen");
  };

  /* "Later" on the card: hide it and do not ask again for a while. */
  const snoozePushAsk = function () {
    snoozeAsk();
    setPushAsk(null);
  };

  const turnOnPush = function () {
    if (pushBusy) return;
    setPushBusy(true);
    enablePush(push.key, uid)
      .then(function (r) { return r; }, function () { return "failed"; })
      .then(function (r) {
        /* a failed answer can follow a SAVED device (a timed-out reply): the toast says what the re-read found */
        return r !== "failed"
          ? Promise.resolve(refreshPush()).then(function () { return r; })
          : Promise.resolve(refreshPush()).then(function (st) { return st && st.on ? "on" : r; }, function () { return r; });
      })
      .then(function (r) {
        setPushBusy(false);
        setPushAsk(null);
        showToast(r === "on" ? "Phone notifications are on for this device" : r === "denied" ? "Notifications are blocked for ClimbMatch in this browser’s settings" : "Couldn’t turn notifications on — try again in Settings › Notifications", 4200);
      });
  };

  const turnOffPush = function () {
    if (pushBusy) return;
    setPushBusy(true);
    disablePush()
      .then(function (ok) { return ok; }, function () { return false; })
      .then(function (ok) {
        setPushBusy(false);
        refreshPush();
        showToast(ok ? "Phone notifications are off for this device" : "Couldn’t turn notifications off — try again", 3600);
      });
  };

  /* THE NOTIFICATION THAT OPENED THE APP. A tapped notification opens `?push=<kind>&id=<id>`. It is read once, kept
     here as { kind, id, for } (`for` is the account the device's notifications belong to), and taken out of the
     address bar so a reload does not open it again. App's own effects decide where it leads, and clear it. */
  const [pushOpen, setPushOpen] = useState(/** @type {null | { kind: string, id: string | null, for: any }} */ (null));
  useEffect(function () {
    try {
      var q = new URLSearchParams(window.location.search);
      var k = q.get("push");
      if (!k) return;
      setPushOpen({ kind: k, id: q.get("id") || null, for: pushOwner() });
      q.delete("push");
      q.delete("id");
      var rest = q.toString();
      window.history.replaceState(null, "", window.location.pathname + (rest ? "?" + rest : "") + window.location.hash);
    } catch (_e) { /* a sandboxed frame: the link opens nothing */ }
  }, []);

  return { push, refreshPush, pushAsk, pushBusy, maybeAskPush, snoozePushAsk, turnOnPush, turnOffPush, pushOpen, setPushOpen };
}
