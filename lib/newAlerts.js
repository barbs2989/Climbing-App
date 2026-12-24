// WHICH NOTIFICATIONS AND REQUESTS ARE NEW, for every list that shows them: Home's Notifications, the bell
// (NotifPanel), the desktop rail and Crew › Requests (owner, 2026-12-24: "highlight the list of new
// notifications on the list after you click on the dropdown. And also new requests").
//
// An item is NEW until a list has shown it to you. Showing it saves it as seen (the account's `seen_ids`,
// 0346) at once, so the count drops, but its highlight STAYS while you look: `fresh` holds what was just
// shown. Highlights are cleared when a list is opened again more than STAY_MS later, so a row that read NEW in
// Home's dropdown still reads NEW on the Requests screen its tap leads to, and not tomorrow.
import { useCallback, useEffect, useMemo, useState } from "react";
import { C } from "../ClimbMatchCore.jsx";

const STAY_MS = 2 * 60 * 1000;
/* An unread chat is new until it is READ, not until it is listed; its id carries the count, so saving each
   one would push real alerts out of the account's last 300. */
const CHAT = /^(dmu_|cun_)/;

/** One key per request, whichever list shows it (the bell's own ids).
 * @param {{type: string, groupId: string, climberId?: string|number, fromId?: string|number}} r */
export const groupReqAlertId = (r) => (r.type === "invite" ? "ginv_" + r.groupId : "gjr_" + r.groupId + "_" + (r.climberId != null ? r.climberId : r.fromId));

/** @typedef {{ isNew: (id: string|null|undefined) => boolean, mark: (ids: ReadonlyArray<string>) => void, opened: () => void }} NewAlerts */

/** `ready` is false until the account's saved reads have answered: before that nothing is known to be new.
 * `unknown` is a FAILED read of them: items still save as seen, but none is called new.
 * @param {{ seen: Set<string>, setSeen: (u: (p: string[]) => string[]) => void, ready: boolean, unknown: boolean }} o
 * @returns {NewAlerts} */
export function useNewAlerts({ seen, setSeen, ready, unknown }) {
  const [fresh, setFresh] = useState(/** @type {Record<string, number>} */ ({}));
  const opened = useCallback(() => {
    const now = Date.now();
    setFresh((p) => {
      const keep = Object.entries(p).filter(([, at]) => now - at < STAY_MS);
      return keep.length === Object.keys(p).length ? p : Object.fromEntries(keep);
    });
  }, []);
  return useMemo(() => ({
    opened,
    isNew: (id) => !!id && ready && !unknown && (!seen.has(id) || !!fresh[id]),
    mark: (ids) => {
      const add = ready ? ids.filter((id) => id && !CHAT.test(id) && !seen.has(id)) : [];
      if (!add.length) return;
      const now = Date.now();
      setFresh((p) => ({ ...p, ...Object.fromEntries(add.map((id) => [id, now])) }));
      setSeen((p) => Array.from(new Set(p.concat(add))));
    },
  }), [seen, setSeen, ready, unknown, fresh, opened]);
}

/** Called by each list with the ids it is showing: saves them as seen, including one that arrives while it is open.
 * @param {boolean} open @param {ReadonlyArray<string>} ids @param {NewAlerts} news */
export function useShownAlerts(open, ids, news) {
  const { opened } = news;
  useEffect(() => { if (open) opened(); }, [open, opened]);
  useEffect(() => { if (open) news.mark(ids); });
}

/** New first, each half keeping its order. @template T @param {ReadonlyArray<T>} list @param {(x: T) => boolean} isNew @returns {T[]} */
export const newFirst = (list, isNew) => list.filter(isNew).concat(list.filter((x) => !isNew(x)));

/** The look of a new row or card: spread AFTER its own background and border. The word NEW goes with it (NewTag), so it is never colour alone.
 * @param {boolean} on @returns {import("react").CSSProperties | null} */
export const newBox = (on) => (on ? { background: C.blueBg, border: "1px solid " + C.blueDim } : null);
