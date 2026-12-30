// EVERY READ BEHIND THE NOTIFICATION LIST IS ASKED AGAIN WHILE THE APP IS OPEN (owner note, 2026-12-24). The list is
// derived from about twenty reads. Friend requests, notices and comments polled themselves; crews and crew invites
// are live; the rest (kudos, vouches, climb tags, group and event invites, join requests…) were read ONCE, when the
// app opened, so whether something new appeared depended on which kind it was, or on leaving the app and coming back.
//
// Now: every 2 minutes in front for what another climber does TO you, every 10 for news; at once when a list is
// opened or a push arrives. (Coming back to the app re-asks whatever is over a minute old: react-query's own rule.)
import { useCallback, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

const FAST_MS = 2 * 60 * 1000;
const SLOW_EVERY = 5; // fast rounds
/* "Over a minute old" is worked out from the data's own time. react-query's `stale` filter reads a flag its timer sets,
   and rounds asked with it skipped reads that were due (driven in a browser, 2026-12-24). */
const OLD_MS = 60 * 1000;

/** Something another climber did that is yours to see or answer. The account's read state is here too, so one read on
 * the phone is read on the website. SELF_POLLING ones poll by themselves and only join an open list or a push. */
export const FAST_ALERT_READS = ["my-notification-state", "my-crew-invites", "log-tags-for-me", "kudos-received", "climber-vouches",
  "my-group-invites", "group-join-requests", "my-event-invites"];
export const SELF_POLLING_ALERT_READS = ["my-connections", "my-notices", "comment-alerts"];
/** News, and what the reminders are worked out from. */
export const SLOW_ALERT_READS = ["my-crews", "my-groups", "my-group-declines", "group-reports", "group-events", "recent-reports-on-routes",
  "objective-private-logs", "trip-reports-about-me", "my-trip-recaps", "user-vouches", "fire"];

const ALL = FAST_ALERT_READS.concat(SELF_POLLING_ALERT_READS, SLOW_ALERT_READS);

/* FIRES AND RED FLAG WARNINGS AT YOUR OBJECTIVES come from federal services, up to 30 small reads, and move slowly: with the
   news, and not again on opening a list if under five minutes old (a read that failed has no age, so it is asked). Only the
   two kinds of read the alerts use, "near" and "wx-at". Those keys are shared, so an open climb's Fire & smoke panel and the Fire
   map's nearby read are asked again too; what the Fire map reads for its view (incidents, perimeters, heat…) is not. */
const FIRE_OLD_MS = 5 * 60 * 1000;
const isFire = (q) => q.queryKey[0] === "fire";
const old = (q) => isFire(q) ? q.isStaleByTime(FIRE_OLD_MS) : q.isStaleByTime(OLD_MS);
const notOurs = (q, uid) => (q.queryKey[0] === "climber-vouches" && q.queryKey[1] !== uid) || (isFire(q) && q.queryKey[1] !== "near" && q.queryKey[1] !== "wx-at");

/** @param {string|null|undefined} uid @param {boolean} open is any notification list on screen?
 * @returns {() => void} ask everything again now, however fresh (a push just said there is something new) */
export function useAlertRefresh(uid, open) {
  const qc = useQueryClient();
  /* Only reads a screen is using, and only ones this account holds: another climber's vouches, open on their profile, are not ours to poll. */
  const ask = useCallback((names, staleOnly) => {
    if (!uid) return;
    qc.refetchQueries({ type: "active", predicate: (q) => (!staleOnly || old(q)) && names.includes(String(q.queryKey[0])) && !notOurs(q, uid) }, { cancelRefetch: false }).catch(() => {});
  }, [qc, uid]);
  useEffect(() => {
    if (!uid) return undefined;
    let round = 0;
    const t = setInterval(() => {
      if (document.visibilityState !== "visible" || navigator.onLine === false) return;
      round += 1;
      ask(round % SLOW_EVERY ? FAST_ALERT_READS : FAST_ALERT_READS.concat(SLOW_ALERT_READS), true);
    }, FAST_MS);
    return () => clearInterval(t);
  }, [uid, ask]);
  useEffect(() => { if (open) ask(ALL, true); }, [open, ask]);
  return useCallback(() => ask(FAST_ALERT_READS.concat(SELF_POLLING_ALERT_READS, ["my-crews"]), false), [ask]);
}

/* One small read, and only on opening the screen: shorter than OLD_MS, or a crew posted a moment ago is still missing. */
const FIND_OLD_MS = 15 * 1000;
/** OPEN CREWS ARE READ AGAIN WHEN FIND OPENS. App holds that read for its whole life, so nothing ever re-asked it: a crew
 * posted after you opened the app was missing from Crews › Find until a reload (four-climber walk, 2026-12-25).
 * @param {boolean} open is a screen that lists open crews on? */
export function useOpenCrewsRefresh(open) {
  const qc = useQueryClient();
  useEffect(() => {
    if (open) qc.refetchQueries({ type: "active", predicate: (q) => q.queryKey[0] === "crew-listings" && q.isStaleByTime(FIND_OLD_MS) }, { cancelRefetch: false }).catch(() => {});
  }, [open, qc]);
}
