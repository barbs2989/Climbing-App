// lib/useGroupEventActions.js — what you can do to an event that is already on a group's calendar: say you are coming,
// invite a friend, cancel it, and as its host keep a repeating series going or end it. Creating and editing one is
// the event form's (src/components/GroupEventForm.tsx).
//
// Handlers only, no state. A real group's event is written to the database, where row security decides who may; an
// event in a group kept only on this device changes in memory.
//
// Moved out of App (ClimbMatch.jsx) on 2026-12-26 with the event page. The guards still read it as App's text (MOVED
// in scripts/lib/guard-sources.mjs): exactly one `export default function`, every import on one line.
import { askConfirm } from "./ConfirmSheet.jsx";
import { isConnectionFailure } from "./save.js";
import { createGroupEvents, deleteGroupEvent, deleteGroupEvents, inviteToGroupEvent, rsvpGroupEvent } from "./db";
import { isUid } from "./isUid.js";
import { pubFirst } from "../ClimbMatchCore.jsx";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   groupId: string,
 *   ev: any,
 *   groupEventsQ: { refetch?: () => unknown },
 *   setEvents: (f: (p: Record<string, any[]>) => Record<string, any[]>) => void,
 *   showToast: (text: string) => void,
 *   save: (o: { send: () => Promise<any>, couldnt: string, done?: (data: any) => void, undo?: () => void, say?: (e: any) => string | null }) => unknown,
 *   onGone?: () => void,
 * }} o  ev: the event, as lib/useGroupFeeds.js reads it (you are 0 in its lists). onGone: it was cancelled.
 */
export default function useGroupEventActions(o) {
  const { uid, groupId, ev, groupEventsQ, setEvents, showToast, save, onGone } = o;

  const reread = function () { return groupEventsQ.refetch && groupEventsQ.refetch(); };
  /* this group's events, for a group kept only on this device */
  const changeLocal = function (change) {
    setEvents(function (p) { return Object.assign({}, p, { [groupId]: change(p[groupId] || []) }); });
  };
  const changeLocalEvent = function (change) {
    changeLocal(function (list) { return list.map(function (e) { return e.id === ev.id ? Object.assign({}, e, change(e)) : e; }); });
  };

  /* You are coming, or not. `patchRsvp` moves your row on screen at once and hands back the undo. On a full event the
     database seats you on the waitlist instead (0621), and says so. */
  const setGoing = function (go, isFull, patchRsvp) {
    if (!ev._db) {
      changeLocalEvent(function (e) {
        var others = (e.going || []).filter(function (id) { return id !== 0; });
        return { going: go ? others.concat([0]) : others };
      });
      return;
    }
    if (!uid) return;
    var undo = patchRsvp(ev.id, go, isFull ? "waitlist" : "going");
    save({
      send: () => rsvpGroupEvent(ev.id, uid, go),
      couldnt: "save your RSVP",
      undo: () => { undo(); },
      say: (e) => {
        const m = (e && e.message) || "";
        return /full/i.test(m) ? "This event is full." : /has ended/i.test(m) ? "This event has ended." : null;
      },
      done: function (seated) {
        if (go && seated === "waitlist") showToast("You’re on the waitlist — you’ll be moved in if a spot opens");
        reread();
      },
    });
  };

  const inviteFriend = function (friend) {
    var said = function () { showToast("Invited " + pubFirst(friend) + " to the event"); };
    if (!ev._db) {
      changeLocalEvent(function (e) {
        var invited = e.invited || [];
        return { invited: invited.indexOf(friend.id) >= 0 ? invited : invited.concat([friend.id]) };
      });
      said();
      return;
    }
    if (!isUid(friend.id)) { showToast(pubFirst(friend) + " isn’t on ClimbMatch, so they can’t be invited."); return; }
    save({
      send: () => inviteToGroupEvent(ev.id, friend.id, uid),
      couldnt: "invite " + pubFirst(friend),
      say: (e) => isConnectionFailure(e) ? null : "Couldn’t invite " + pubFirst(friend) + " — in a private group only members can be invited.",
      done: function () { reread(); said(); },
    });
  };

  /* Cancelling asks first, and closes the event's page once it is gone. */
  const cancelEvent = function (isHost, isPast) {
    askConfirm({
      title: "Cancel this event?",
      body: (isHost ? "" : "You’re not its host. ") + (ev._db && !isPast ? "Everyone going is told. " : "") + "This can't be undone.",
      confirmLabel: "Cancel event",
      cancelLabel: "Keep event",
    }).then(function (ok) {
      if (!ok) return;
      if (ev._db) {
        save({ send: () => deleteGroupEvent(ev.id), couldnt: "cancel that event", done: function () { reread(); onGone && onGone(); } });
        return;
      }
      changeLocal(function (list) { return list.filter(function (e) { return e.id !== ev.id; }); });
      onGone && onGone();
    });
  };

  /* This event and every later one in its series. */
  const cancelSeriesFrom = function (later) {
    var ids = [ev.id].concat(later.map(function (e) { return e.id; }));
    askConfirm({
      title: "Cancel " + ids.length + " events?",
      body: "This event and the " + later.length + " after it in this series." + (ev._db ? " Everyone going is told." : "") + " This can't be undone.",
      confirmLabel: "Cancel " + ids.length + " events",
      cancelLabel: "Keep them",
    }).then(function (ok) {
      if (!ok) return;
      if (ev._db) {
        save({
          send: () => deleteGroupEvents(ids).then(reread),
          couldnt: "cancel those events",
          /* some may have gone before it failed: read what is left */
          undo: () => { reread(); },
          done: function () { onGone && onGone(); },
        });
        return;
      }
      changeLocal(function (list) { return list.filter(function (e) { return ids.indexOf(e.id) < 0; }); });
      onGone && onGone();
    });
  };

  /* The next round of a series: copies of its last event on `dates`. `runsTo` is the new last date, in words. */
  const extendSeries = function (last, dates, runsTo) {
    var said = function () { showToast("Added " + dates.length + " more — the series now runs to " + runsTo); };
    if (!ev._db) {
      var stamp = Date.now();
      changeLocal(function (list) {
        return list.concat(dates.map(function (date, i) {
          return Object.assign({}, last, { id: String(ev.seriesId) + "_x" + stamp + "_" + i, date: date, going: [0], invited: [] });
        }));
      });
      said();
      return;
    }
    if (!uid) return;
    var rows = dates.map(function (date) {
      return { group_id: groupId, host: uid, title: last.title, event_date: date, event_time: last.time || null, area_id: last.areaId || null, location: last.location || null, descr: last.desc || null, capacity: last.capacity || 0, repeat: ev.repeat, series_id: ev.seriesId };
    });
    save({
      send: () => createGroupEvents(rows, uid).then(reread),
      couldnt: "add those events",
      say: (e) => /row-level security/i.test((e && e.message) || "") ? "Only organizers and moderators can create events in this group." : null,
      done: said,
    });
  };

  return { setGoing, inviteFriend, cancelEvent, cancelSeriesFrom, extendSeries };
}
