// PHONE NOTIFICATIONS on this device (0562, owner 2026-12-02; docs/features/notifications-push.md).
//
// The browser half of Web Push: is it possible here, is it on, turn it on, turn it off. The server half is
// 0562 (what to send, and to whom) and supabase/functions/send-push (delivery); public/sw.js shows it.
//
// "On" is PER DEVICE (owner's decision 5): it is this browser's PushSubscription, stored in push_subscriptions.
// What a climber hears about is still the category switches in Settings › Notifications, which follow the account.
//
// THE ASK IS SPENT ONCE. A browser shows its permission prompt one time; a "Block" there can only be undone in
// the browser's own settings. So the app asks in its own words first (PushAskCard) and calls the browser only
// from that card's Turn on, or from the Settings switch -- and Notification.requestPermission() is the FIRST
// thing enablePush awaits, because Safari refuses a prompt that is not started inside the tap.
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase, USE_DB } from "./supabase";

const ASK_KEY = "cm_push_ask_until";
const ASK_SNOOZE_DAYS = 30; // "Not now" (owner's decision 4)

const hasWindow = typeof window !== "undefined";
const isIOS = () => hasWindow && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
const isStandalone = () => hasWindow && ((window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true);

/** "ok": this browser can take pushes. "home-screen": an iPhone in a Safari tab -- possible once the site is added to
 *  the Home Screen (iOS 16.4+). "unsupported": not here (an old browser, the iOS app shell until APNs, a dev build
 *  with no service worker). */
export function pushSupport() {
  if (!hasWindow || !USE_DB || !supabase) return "unsupported";
  if (window.Capacitor) return "unsupported";
  const can = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (can && (!isIOS() || isStandalone())) return "ok";
  if (isIOS() && !isStandalone()) return "home-screen";
  return "unsupported";
}

const permission = () => (hasWindow && "Notification" in window ? Notification.permission : "default");

function keyBytes(b64) {
  const s = String(b64).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(s + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function registration() {
  if (!("serviceWorker" in navigator)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  if (reg) return reg;
  // Registered at load in production (main.jsx); a timeout rather than waiting forever on a build without one.
  return Promise.race([navigator.serviceWorker.ready, new Promise((res) => setTimeout(() => res(null), 4000))]);
}
async function currentSubscription() {
  try { const reg = await registration(); return reg ? await reg.pushManager.getSubscription() : null; } catch (_e) { return null; }
}

/** Turn phone notifications on for this device. Call it straight from a tap. Resolves "on", "denied" or "failed". */
// WHOSE SUBSCRIPTION THIS IS, on this device. A session can end while the app is CLOSED (it expired, was revoked,
// storage was cleared): the app then opens signed out and never sees an account change, yet the browser still holds
// the last account's subscription and its pushes keep arriving (review 2026-12-10). Remembering the owner lets the
// app drop a subscription that is not the signed-in climber's, at any start, and lets a tapped push open only for
// the account it was sent to.
const OWNER_KEY = "cm-push-owner";
export function pushOwner() {
  try { return localStorage.getItem(OWNER_KEY) || null; } catch (_e) { return null; }
}
function setPushOwner(uid) {
  try { if (uid) localStorage.setItem(OWNER_KEY, uid); else localStorage.removeItem(OWNER_KEY); } catch (_e) { /* storage blocked */ }
}

export async function enablePush(vapidKey, uid) {
  if (pushSupport() !== "ok" || !vapidKey) return "failed";
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "denied" : "failed";
  const reg = await registration();
  if (!reg) return "failed";
  let sub = await reg.pushManager.getSubscription();
  // A subscription made with a different key (the key was replaced) cannot be sent to: make a new one.
  if (sub && sub.options && sub.options.applicationServerKey) {
    const had = new Uint8Array(sub.options.applicationServerKey), want = keyBytes(vapidKey);
    if (had.length !== want.length || had.some((b, i) => b !== want[i])) { await sub.unsubscribe(); sub = null; }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(vapidKey) });
  const j = sub.toJSON();
  setPushOwner(uid || null);
  const { error } = await supabase.rpc("push_subscribe", { p_endpoint: j.endpoint, p_p256dh: j.keys && j.keys.p256dh, p_auth: j.keys && j.keys.auth, p_user_agent: navigator.userAgent.slice(0, 300) });
  // A failed answer is not proof the save failed: a timed-out reply can follow a saved row (live, 2026-12-10). The
  // browser keeps its subscription, so a saved row still reaches this device, and the caller re-reads the real state
  // (usePush: on only when this account's row exists). A subscription the server never stored reaches nothing, and
  // turning it on again reuses it.
  if (error) return "failed";
  return "on";
}

/** Turn them off for this device. Resolves true when the server forgot it. */
export async function disablePush() {
  const sub = await currentSubscription();
  if (!sub) return true;
  const endpoint = sub.endpoint;
  // THE BROWSER FIRST (review 2026-12-09). Signing out on a weak signal used to wait on the server call, lose the
  // 3 s race, and leave BOTH the stored row and the browser's subscription alive — so the next person on a shared
  // phone got the last climber's messages. Unsubscribed here, the push service answers 404/410 to any later push and
  // send-push deletes the row itself, even when the call below never lands.
  try { await sub.unsubscribe(); } catch (_e) { /* the browser had already dropped it */ }
  setPushOwner(null);
  const { error } = await supabase.rpc("push_unsubscribe", { p_endpoint: endpoint });
  return !error;
}

/** Signing out: this device stops receiving the account's pushes. Best effort, never holds sign-out up for long. */
export async function forgetThisDevice() {
  if (pushSupport() !== "ok") return;
  await Promise.race([disablePush().catch(() => false), new Promise((res) => setTimeout(res, 3000))]);
  await clearShownNotifications();
}

/** A session that ended WITHOUT signOut() (a refresh token expired or revoked, "sign out everywhere", a password reset,
 *  storage cleared): there is no session left to tell the server, so the browser drops its subscription. The push
 *  service then answers 404/410 for the old account's pushes and send-push deletes the row (review 2026-12-10: the old
 *  account's previews kept arriving after someone else signed in, and a tap opened its chats in the new session). */
export async function dropBrowserPush() {
  if (pushSupport() !== "ok") return;
  try { const sub = await currentSubscription(); if (sub) await sub.unsubscribe(); } catch (_e) { /* already gone */ }
  setPushOwner(null);
  await clearShownNotifications();
}

// The previews already on screen belong to the account that is leaving: the next person must not read or tap them.
async function clearShownNotifications() {
  try { const reg = await registration(); if (reg) (await reg.getNotifications()).forEach((n) => n.close()); } catch (_e) { /* nothing to close */ }
}

export function askSnoozed() {
  try { return Number(localStorage.getItem(ASK_KEY) || 0) > Date.now(); } catch (_e) { return false; }
}
export function snoozeAsk() {
  try { localStorage.setItem(ASK_KEY, String(Date.now() + ASK_SNOOZE_DAYS * 86400000)); } catch (_e) { /* storage blocked: it asks again next time */ }
}

/** The state Settings and the ask card read. `allowed` is the rollout allow-list (0562 push_allowed); until it is true
 *  for this account nothing about phone notifications is shown. `ready` is false until the first read answers. */
export function usePush(uid, authReady = true) {
  const [st, setSt] = useState({ ready: false, allowed: false, failed: false, key: null, on: false, permission: permission(), support: pushSupport() });
  // Only the NEWEST read may set the state: a slow one answering after a newer one (a second Try again, a sign-out)
  // must not overwrite it (review 2026-12-09).
  const seq = useRef(0);
  const refresh = useCallback(async () => {
    const mine = ++seq.current;
    if (!uid || (pushSupport() === "unsupported" && !isIOS())) { setSt((s) => ({ ...s, ready: true, allowed: false, failed: false })); return null; }
    // A FAILED read is not "not yours": it says so in Settings with Try again, instead of hiding the switch (review 2026-12-09).
    let cfg = null, failed = false;
    try { const { data, error } = await supabase.rpc("push_config"); if (!error) cfg = data; else failed = true; } catch (_e) { cfg = null; failed = true; }
    let on = false;
    const sub = pushSupport() === "ok" && permission() === "granted" ? await currentSubscription() : null;
    if (sub) {
      // On only if THIS account holds the device: another account's subscription on a shared browser is not ours.
      // A failed read is not "off" (review 2026-12-09): it is reported like a failed config read.
      try { const { data, error } = await supabase.from("push_subscriptions").select("id").eq("endpoint", sub.endpoint).maybeSingle(); if (error) failed = true; else { on = !!data; if (on && uid) setPushOwner(uid); } }
      catch (_e) { failed = true; }
    }
    if (mine !== seq.current) return null;
    const next = { ready: true, failed, allowed: !!(cfg && cfg.allowed && cfg.key), key: (cfg && cfg.key) || null, on, permission: permission(), support: pushSupport() };
    setSt(next);
    return next; // what was read, for a caller that must say how a turn-on really went
  }, [uid]);
  useEffect(() => { refresh(); }, [refresh]);
  // Once the session is known: a subscription that belongs to someone else, or to an account nobody is signed in as
  // now, is dropped, so the account that left stops reaching this device. An account change while the app is open and
  // a session that ended while it was closed are the same case. A subscription with no recorded owner (made before
  // the owner was recorded) is dropped when nobody is signed in, and claimed by refresh() when the row is the climber's.
  useEffect(() => {
    if (!authReady || pushSupport() !== "ok") return;
    const owner = pushOwner();
    if (owner ? owner !== uid : !uid) {
      currentSubscription().then((sub) => (sub || owner ? dropBrowserPush().then(refresh, refresh) : null), () => null);
    }
  }, [uid, authReady, refresh]);
  return [st, refresh];
}
