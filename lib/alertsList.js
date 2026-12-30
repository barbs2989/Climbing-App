// lib/alertsList.js — the notifications list Home's button and the website's side panel both draw, and its count.
//
// TWO HALVES, IN THIS ORDER:
//   waiting  what needs an answer from you: a request, an invite, an unread chat, a crew day to confirm, a climb you
//            were tagged on. Drawn first, in amber.
//   notifs   the rest of the bell's list. Something that is already a waiting row is left out, so it shows once.
//
// A ROW'S ID IS THE BELL'S OWN ID for the same thing (`freq_`, `cinvdb_`, `cjr_`, `gjr_`, `ginv_`…), so archiving or
// clearing it in one place takes it out of the other. The three with no row in the bell (`dmu_`, `cun_`, `cday_`)
// carry what would make them new again, the unread count or the proposed days, so a new message brings one back.
//
// Pure: values in, a list out; `go` is what a tap does, built from the four `open` handlers. Moved out of App
// (ClimbMatch.jsx) on 2026-12-26 (MOVED in scripts/lib/guard-sources.mjs).
import { pubFirst, pubName } from "../ClimbMatchCore.jsx";
import { groupReqAlertId, newFirst } from "./newAlerts.js";

/* Bell rows that ask for an answer: a crew invite, a request to join your crew, a group's request, a group's invite. */
const ASKS = /^(cinvdb_|cjr_|gjr_|ginv_)/;

const plural = function (n, word) { return n + " " + word + (n === 1 ? "" : "s"); };

/** Friend requests, crew invites, group requests and invites, and requests to join your crews.
 * @param {any} o @returns {any[]} */
function requestRows(o) {
  const friends = o.friendRequests.map(function (c) {
    return { id: "freq_" + c.id, icon: "user", text: "Friend request from " + (c._conn ? pubName(c) : c.name), go: o.open.requests };
  });
  const crewInvites = o.crewInvites.map(function (invite) {
    const place = o.crewInvitePlace(invite);
    const peak = place && place.parentName && place.parentName !== place.name ? " · " + place.parentName : "";
    return { id: "cinvdb_" + invite.crew_id, icon: "crews", text: "Crew invite" + (place && place.name ? " for " + place.name + peak : ""), go: o.open.requests };
  });
  const groupRequests = o.groupRequests.map(function (r) {
    /* you are not in a group you are only invited to, so your own groups cannot name it: the invite does */
    const group = o.groups.find(function (g) { return g.id === r.groupId; });
    const name = (group && group.name) || r.groupName;
    return { id: groupReqAlertId(r), icon: "flag", text: (r.type === "join" ? "Join request" : "Group invite") + (name ? " — " + name : ""), go: o.open.requests };
  });
  const crewRequests = o.crewJoinRequests.map(function (r) {
    const who = o.memberById(r.climberId);
    const crew = o.crews.find(function (c) { return c.id === r.crewId; });
    const place = crew ? o.placeOf(crew) : null;
    return {
      id: "cjr_" + r.id, icon: "crews",
      text: "Join request" + (who ? " from " + pubFirst(who) : "") + (place && place.name ? " — " + place.name : " for your crew"),
      go: function () { o.open.crew(r.crewId); },
    };
  });
  return friends.concat(crewInvites, groupRequests, crewRequests);
}

/** Unread chats, with a climber and with a crew. @param {any} o @returns {any[]} */
function chatRows(o) {
  const direct = o.unreadDms.map(function (d) {
    return { id: "dmu_" + d.climber.id + "_" + d.n, icon: "chat", text: plural(d.n, "unread message") + " from " + pubFirst(d.climber), go: function () { o.open.dm(d.climber); } };
  });
  const crews = o.crews.filter(function (c) { return o.crewUnread[c.id] > 0; }).map(function (c) {
    const place = o.placeOf(c), n = o.crewUnread[c.id];
    return { id: "cun_" + c.id + "_" + n, icon: "chat", text: n + " unread in " + (place && place.name ? place.name : "a crew") + " chat", go: function () { o.open.crewChat(c.id); } };
  });
  return direct.concat(crews);
}

/** Crews with proposed days ahead and no answer from you. @param {any} o @returns {any[]} */
function crewDayRows(o) {
  return o.crewsNeedingMyDay.map(function (c) {
    const place = o.placeOf(c);
    return { id: "cday_" + c.id + "_" + (c.dates || []).join(","), icon: "crews", text: "Confirm a day for " + (place && place.name ? place.name : "your crew"), go: function () { o.open.crew(c.id); } };
  });
}

/**
 * @param {{
 *   nobody: boolean, requestsOn: boolean, putAway: Set<string>, readKnown: boolean, isNew: (id: any) => boolean,
 *   bell: any[], tagsAndEvents: any[], friendRequests: any[], requestTimes: Record<string, any>,
 *   crewInvites: any[], crewInvitePlace: (invite: any) => any, groupRequests: any[], groups: any[],
 *   crewJoinRequests: any[], crews: any[], crewsNeedingMyDay: any[], placeOf: (crew: any) => any,
 *   memberById: (id: any) => any, unreadDms: { climber: any, n: number }[], crewUnread: Record<string, number>,
 *   open: { requests: () => void, crew: (id: any) => void, dm: (climber: any) => void, crewChat: (id: any) => void, bellRow: (n: any) => void },
 * }} o
 *   nobody: a guest, or an account whose archived ids have not arrived: there is nothing to list yet.
 *   requestsOn: Settings › Notifications › Requests & vouches. Off, requests wait on Crews › Requests alone.
 *   putAway: every id you archived or cleared.
 *   readKnown: what you have read is known. Before that, only what waits on an answer is counted as new.
 *   bell: the bell's list. tagsAndEvents: its rows for climbs you were tagged on and event invites still open.
 *   friendRequests: the climbers asking, as the bell lists them.
 *   requestTimes: when each of them asked, by climber.
 * @returns {{ waiting: any[], notifs: any[], newN: number, notifN: number }} `notifN` counts the bell's list alone;
 *   `newN` adds friend requests, which the bell draws as cards of their own.
 */
export default function alertsList(o) {
  const isTagOrEvent = new Set(o.tagsAndEvents.map(function (n) { return n.id; }));
  const waitsOnYou = function (n) { return ASKS.test(String(n.id || "")) || isTagOrEvent.has(n.id); };
  const notifs = newFirst(o.bell.filter(function (n) { return !waitsOnYou(n); }), function (n) { return o.isNew(n.id); });
  if (o.nobody) return { waiting: [], notifs, newN: 0, notifN: 0 };

  const askedAt = {};
  o.bell.forEach(function (n) { if (n.ts) askedAt[n.id] = n.ts; });
  Object.keys(o.requestTimes).forEach(function (id) { askedAt["freq_" + id] = o.requestTimes[id]; });

  const rows = (o.requestsOn ? requestRows(o) : []).concat(
    chatRows(o),
    crewDayRows(o),
    o.tagsAndEvents.map(function (n) {
      return { id: n.id, icon: n.id.indexOf("evinv_") === 0 ? "calendar" : "check", text: n.text, tag: n.tag, go: function () { o.open.bellRow(n); } };
    }),
  ).filter(function (row) { return !o.putAway.has(row.id); });
  const waiting = newFirst(rows, function (row) { return o.isNew(row.id); }).map(function (row) { return Object.assign(row, { ts: askedAt[row.id] }); });

  /* a request counts until it is answered, everything else until it is read */
  const notifN = o.bell.filter(function (n) { return (!n.read && o.readKnown) || waitsOnYou(n); }).length;
  return { waiting, notifs, newN: o.friendRequests.length + notifN, notifN };
}
