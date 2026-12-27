// lib/useGroupFeeds.js — what your groups hold, as the screens read it: every group's posts and every group's
// events, keyed by group id.
//
// TWO SOURCES, ONE SHAPE. A real group's posts and events are rows in the database (migration 0230). A group on a
// build with no database keeps them in App's `groupPosts` and `events` state. This hook reads the rows, turns each
// into the shape the screens draw, and lays them over the local ones, so every screen reads `groupPostsAll` and
// `eventsAll` and never asks which kind of group it has.
//
// "ME IS 0". In every post, event, RSVP and invite, your own id reads as 0 and anyone else stays their uuid, the
// way crews do it, so every "=== 0 is me" test in the screens keeps working.
//
// This is the READ half of groups only. Posting, joining, RSVPs and the rest are still handlers in App; they change
// the database (or App's local state) and these lists follow.
//
// Moved out of App (ClimbMatch.jsx) on 2026-12-26; the code is the same. The guards still read it as App's text
// (MOVED in scripts/lib/guard-sources.mjs), which is why this file has exactly one `export default function` and
// every import on one line.
import { useMemo } from "react";
import { USE_DB } from "./supabase";
import { useGroupFeed, useGroupEventsFor, GROUP_FEED_MAX } from "./db";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   createdGroups: any[],
 *   openGroupId: any,
 *   groupPosts: Record<string, any[]>,
 *   events: Record<string, any[]>,
 * }} o  createdGroups: every group you run or belong to (App's list). openGroupId: the group whose page is open, or
 *       null. groupPosts and events: the local posts and events of groups that are not in the database.
 */
export default function useGroupFeeds(o) {
  const { uid, createdGroups, openGroupId, groupPosts, events } = o;

  /* The ids of your groups that are rows in the database. */
  const _dbGroupIds = useMemo(function () {
    return createdGroups.filter(function (g) { return g && g._db; }).map(function (g) { return g.id; });
  }, [createdGroups]);

  /* ONE READ HOLDS THE NEWEST POSTS OF ALL YOUR GROUPS (GROUP_FEED_MAX), so once it is full a quiet group can have
     none in it and would say "No posts yet". The open group then gets its own read, merged below. */
  const groupFeedQ = useGroupFeed(USE_DB && uid ? _dbGroupIds : []);
  const _openFeedOn = !!(USE_DB && uid && openGroupId && (groupFeedQ.data || []).length >= GROUP_FEED_MAX && _dbGroupIds.indexOf(openGroupId) >= 0);
  const openGroupFeedQ = useGroupFeed(useMemo(function () { return _openFeedOn ? [openGroupId] : []; }, [_openFeedOn, openGroupId]));

  const groupEventsQ = useGroupEventsFor(USE_DB && uid ? _dbGroupIds : []);

  /* group id -> its posts */
  const groupPostsAll = useMemo(function () {
    /* your uid reads as 0 */
    var _gmid = function (u) { return u === uid ? 0 : u; };
    if (!_dbGroupIds.length) return groupPosts;
    var o = Object.assign({}, groupPosts);
    _dbGroupIds.forEach(function (g) { o[g] = []; });
    var _seenPost = {};
    (groupFeedQ.data || []).concat(_openFeedOn ? (openGroupFeedQ.data || []) : []).forEach(function (r) {
      if (_seenPost[r.id]) return;
      _seenPost[r.id] = true;
      var rx = {};
      (r.group_post_reactions || []).forEach(function (x) { rx[_gmid(x.user_id)] = x.reaction; });
      (o[r.group_id] = o[r.group_id] || []).push({
        id: r.id,
        _db: true,
        authorId: _gmid(r.author),
        text: r.body,
        date: String(r.created_at || "").slice(0, 10),
        createdAt: r.created_at || null,
        topic: r.topic || null,
        photos: Array.isArray(r.photos) ? r.photos : [],
        photoAlts: (r.photo_alts && typeof r.photo_alts === "object") ? r.photo_alts : {},
        reactions: rx,
        pinned: !!r.pinned,
        pinnedAt: r.pinned_at ? Date.parse(r.pinned_at) : null,
        edited: !!r.edited,
        moderation: r.moderation || "visible",
      });
    });
    return o;
  }, [groupPosts, groupFeedQ.data, openGroupFeedQ.data, _openFeedOn, _dbGroupIds, uid]);

  /* group id -> its events */
  const eventsAll = useMemo(function () {
    var _gmid = function (u) { return u === uid ? 0 : u; };
    if (!_dbGroupIds.length) return events;
    var o = Object.assign({}, events);
    _dbGroupIds.forEach(function (g) { o[g] = []; });
    (groupEventsQ.data || []).forEach(function (r) {
      var rsvps = r.group_event_rsvps || [];
      (o[r.group_id] = o[r.group_id] || []).push({
        id: r.id,
        _db: true,
        title: r.title,
        date: r.event_date,
        time: r.event_time || "",
        location: r.location || "",
        desc: r.descr || "",
        capacity: r.capacity || 0,
        hostId: _gmid(r.host),
        going: rsvps.filter(function (x) { return x.status !== "waitlist"; }).map(function (x) { return _gmid(x.user_id); }),
        /* THE WAITLIST (0621), first to ask first (the user id breaks a tie, so the order never flickers). */
        waitlist: rsvps.filter(function (x) { return x.status === "waitlist"; }).slice().sort(function (a, b) {
          return String(a.created_at || "") < String(b.created_at || "") ? -1 : String(a.created_at || "") > String(b.created_at || "") ? 1 : String(a.user_id) < String(b.user_id) ? -1 : 1;
        }).map(function (x) { return _gmid(x.user_id); }),
        /* when the database moved YOU in from the waitlist, if it did */
        promotedAt: (rsvps.find(function (x) { return x.user_id === uid && x.status !== "waitlist" && x.promoted_at; }) || {}).promoted_at || null,
        invited: (r.group_event_invites || []).map(function (x) { return _gmid(x.invitee); }),
        repeat: r.repeat || null,
        seriesId: r.series_id || null,
        createdAt: r.created_at || null,
        areaId: r.area_id || null,
        areaName: (r.areas && r.areas.name) || null,
      });
    });
    return o;
  }, [events, groupEventsQ.data, _dbGroupIds, uid]);

  return { _dbGroupIds, groupFeedQ, openGroupFeedQ, groupEventsQ, groupPostsAll, eventsAll, _openFeedOn };
}
