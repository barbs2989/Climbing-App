// lib/useGroupDiscover.js — finding a group to join: the Groups screen's Discover list, and the three groups under
// "Recommended for you" on Your groups.
//
// WHAT THE CLIMBER CAN NARROW BY: words (`groupQuery`), a state (`groupPlace`, "st:<region>"), a picked crag or
// area with a radius (`groupNear`), and the order (`groupSort`). With none of those and a zip on file, the list
// starts NEAR YOU: within 100 miles, or 250 when fewer than 5 groups are that close.
//
// TWO SOURCES, ONE SHAPE (`groupDiscover`). Signed in, the database searches, filters, sorts and pages
// (discover_groups(), 0487), and the browser holds only the pages it has shown. A guest's list is worked out here
// from the groups already in the browser. The screens read the same fields either way.
//
// Moved out of App (ClimbMatch.jsx) on 2026-12-26; the code is the same. The guards still read it as App's text
// (MOVED in scripts/lib/guard-sources.mjs), which is why this file has exactly one `export default function` and
// every import on one line.
import { useEffect, useState } from "react";
import { USE_DB } from "./supabase";
import { useAreaPoint, useDiscoverGroups, useDiscoverGroupFacets, groupRegionOf, regionAbbr, regionOfPlace } from "./db";
import { groupVisOf } from "./groupRules.js";
import { milesBetween } from "./geo.js";
import { searchMatches } from "./search";
import { ME, gdisc } from "../ClimbMatchCore.jsx";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   tab: string,
 *   groupsTab: string,
 *   createdGroups: any[],
 *   joinedGroups: any[],
 *   groupVis: Record<string, string>,
 *   groupLastPost: (group: any) => string | null | undefined,
 *   groupMemberCount: (group: any) => number | null,
 *   myZipQ: any,
 *   myAreasQ: any,
 *   dbStatesQ: any,
 * }} o  tab and groupsTab: which screen is open (nothing is read until Groups is). createdGroups: every group App
 *       holds. joinedGroups: the ids of yours, which are never offered. myZipQ, myAreasQ and dbStatesQ: App's reads
 *       of your zip, the areas you listed yourself at for partners, and the states.
 */
export default function useGroupDiscover(o) {
  const { uid, tab, groupsTab, createdGroups, joinedGroups, groupVis, groupLastPost, groupMemberCount, myZipQ, myAreasQ, dbStatesQ } = o;

  const [groupQuery, setGroupQuery] = useState("");
  const [groupPlace, setGroupPlace] = useState("");
  /* a picked crag, peak or area: { id, name, mi } */
  const [groupNear, setGroupNear] = useState(/** @type {null | { id: any, name: string, mi: number }} */ (null));
  const [groupSort, setGroupSort] = useState("match");

  /* DOES A GROUP CLIMB WHAT I CLIMB: the disciplines I have a grade in, against the group's. */
  const groupMyDiscs = function () {
    var m = [];
    if (ME.sportGrade && ME.sportGrade !== "N/A") m.push("Sport");
    if (ME.tradGrade && ME.tradGrade !== "N/A") m.push("Trad");
    if (ME.boulderGrade && ME.boulderGrade !== "N/A") m.push("Bouldering");
    if (ME.iceGrade && ME.iceGrade !== "N/A") m.push("Ice");
    if (ME.alpineGrade && ME.alpineGrade !== "N/A") m.push("Alpine");
    return m;
  };
  const groupMatchesMe = function (cl, myDiscs) { return gdisc(cl).some(function (d) { return myDiscs.indexOf(d) >= 0; }); };

  /* WHERE A GROUP IS, BY STATE OR PROVINCE. Browsing used to offer one chip per CITY, ranked by your own town, so a
     climber heading to another state had to know a group's exact town to find it, and typing "Washington" never
     matched "Seattle, WA". A region is read off the group's typed location (regionOfPlace); your home region ranks
     first, then the regions of the areas you listed yourself at for partners (0300) -- where you climb away from
     home -- then the rest. */
  const groupHomeRegion = regionOfPlace(ME.location);
  const groupClimbRegions = (myAreasQ.data || []).map(function (a) {
    var st = (dbStatesQ.data || []).find(function (x) { return a.path && x.path && (a.path === x.path || String(a.path).indexOf(x.path + ".") === 0); });
    return st ? st.name : null;
  }).filter(function (r, i, arr) { return r && r !== groupHomeRegion && arr.indexOf(r) === i; });
  const groupRegionRank = function (r) { return !r ? 3 : r === groupHomeRegion ? 0 : groupClimbRegions.indexOf(r) >= 0 ? 1 : 2; };

  /* NEAR A PLACE (0396): any catalog crag, peak or area, and the groups whose home area lies within that radius of
     it, nearest first -- Meetup's "search a location, then a distance", on the places the app already knows. A
     group with no home area has no point and is not claimed to be near anywhere. */
  const groupNearPtQ = useAreaPoint(groupNear && groupNear.id);
  const groupNearPt = groupNear && groupNearPtQ.data ? { lat: groupNearPtQ.data.lat, lng: groupNearPtQ.data.lng, mi: groupNear.mi } : null;

  /* NEAR YOU (owner 2026-12-02: a group is the people who climb near you). With a zip on file, Discover opens on the
     groups within 100 mi of it, nearest first, and reaches 250 mi when fewer than 5 are that close. The zip is only
     where the search starts: each group's distance is measured from its OWN public point, so nobody learns your zip
     (the rule partners_near keeps). A search, a state or a picked place looks everywhere instead -- a club you
     search for by name may be far away -- and Every place turns it off for the visit. No zip, or a guest:
     Recommended, as before. */
  const [groupNearMeOff, setGroupNearMeOff] = useState(false);
  const [groupZipMi, setGroupZipMi] = useState(100);
  const _myZipPt = myZipQ.data && myZipQ.data.lat != null && myZipQ.data.lng != null ? { lat: myZipQ.data.lat, lng: myZipQ.data.lng } : null;
  const groupNearYou = !!(_myZipPt && !groupNearMeOff && !groupNear && !groupPlace && !groupQuery.trim());
  /* the point the list is measured from: the picked place, else you, else nowhere */
  const groupNearEff = groupNearPt || (groupNearYou ? { lat: _myZipPt.lat, lng: _myZipPt.lng, mi: groupZipMi } : null);
  /* back to 100 mi whenever Near you comes (back) on, or the zip changes: a widening belongs to the answer it read */
  const _myZipCode = myZipQ.data ? myZipQ.data.zip : null;
  useEffect(function () { setGroupZipMi(100); }, [_myZipCode, groupNearYou]);

  const groupNearMi = function (cl, near) { return near && cl && cl.lat != null && cl.lng != null ? milesBetween(near, { lat: cl.lat, lng: cl.lng }) : null; };

  /* THE ORDER of a list held in the browser: a guest's whole list, and the rows of "Recommended for you". The sort is
     stable, so rows the database already ordered keep that order among themselves. */
  const groupDiscoverSort = function (list, sort, near, myDiscs) {
    return list.slice().sort(function (a, b) {
      if (near && sort === "match") return groupNearMi(a, near) - groupNearMi(b, near);
      if (sort === "active") {
        var la = groupLastPost(a), lb = groupLastPost(b);
        if (!la && !lb) return 0;
        if (!la) return 1;
        if (!lb) return -1;
        return la < lb ? 1 : -1;
      }
      if (sort === "members") return (groupMemberCount(b) || 0) - (groupMemberCount(a) || 0);
      var ma = groupMatchesMe(a, myDiscs) ? 1 : 0, mb = groupMatchesMe(b, myDiscs) ? 1 : 0;
      return (mb - ma) || (groupRegionRank(groupRegionOf(a)) - groupRegionRank(groupRegionOf(b)));
    });
  };

  /* A GUEST'S LIST. `where` is "" (anywhere), "st:<region>" (a whole state or province) or "city:<location>" (one
     typed location). */
  const discoverGroupList = function (q, sort, where, near, src) {
    var myDiscs = groupMyDiscs();
    var list = (src || createdGroups).filter(function (cl) {
      var reg = groupRegionOf(cl);
      /* The search reads the group's About text and its region in both spellings, so "Washington", "WA" or a word
         from the blurb all find it. */
      var qok = searchMatches(q, [cl.name, gdisc(cl).join(" "), cl.location || "", cl.areaName || "", reg || "", (reg && regionAbbr(reg)) || "", cl.blurb || ""].join(" "));
      var wok = !where || (where.indexOf("st:") === 0 ? (reg || "Other") === where.slice(3) : cl.location === where.slice(5));
      var nd = groupNearMi(cl, near);
      var nok = !near || (nd != null && nd <= near.mi);
      qok = qok && wok && nok;
      var vis = groupVisOf(cl, groupVis);
      /* A PRIVATE GROUP IS LISTED ONLY FOR ITS MEMBERS. Every manager is a member (groupJoinTap), so membership is
         the one test. An invitee reads the group row (0178) and finds it under Requests, not here. */
      var visible = vis !== "private" || joinedGroups.indexOf(cl.id) >= 0;
      /* Discovery lists groups you are NOT in; yours are under Your groups. */
      return qok && visible && joinedGroups.indexOf(cl.id) < 0;
    });
    return groupDiscoverSort(list, sort, near, myDiscs);
  };

  /* DISCOVER ON THE SERVER (0487). A signed-in climber's Discover is searched, filtered, sorted and paged by
     discover_groups(): the browser holds the pages it has shown, not every group in the app. Each read runs only on
     the view that shows it. */
  const groupsRemote = !!(USE_DB && uid);
  const _gdRank = { discs: groupMyDiscs(), home: groupHomeRegion, climb: groupClimbRegions };
  const groupDiscoverQ = useDiscoverGroups(groupsRemote ? uid : null, Object.assign({ q: groupQuery, region: groupPlace.indexOf("st:") === 0 ? groupPlace.slice(3) : "", near: groupNearEff, sort: groupSort }, _gdRank), tab === "groups" && groupsTab === "discover");
  const groupRecQ = useDiscoverGroups(groupsRemote ? uid : null, Object.assign({ q: "", region: "", near: null, sort: "match", limit: 3 }, _gdRank), tab === "groups" && groupsTab === "yours");
  const groupFacetsQ = useDiscoverGroupFacets(groupsRemote ? uid : null, tab === "groups" && groupsTab === "discover");

  /* A failed read of the groups you could join is not "no groups to join": the Discover view says so in place of its
     empty state. */
  const groupDiscoverUnavailable = !!(groupsRemote && groupDiscoverQ.isError);

  /* A group you have just joined leaves the list at once, ahead of the re-read. */
  const _notMine = function (g) { return joinedGroups.indexOf(g.id) < 0; };

  /* WHAT THE DISCOVER VIEW DRAWS. Server: the loaded pages, the total, and the chip counts, each from the database.
     Guest: the same shape, worked out here. */
  const groupDiscover = tab !== "groups" ? null : groupsRemote ? (function () {
    var f = groupFacetsQ.data;
    return {
      remote: true,
      list: groupDiscoverQ.rows.filter(_notMine),
      total: groupDiscoverQ.total,
      more: groupDiscoverQ.hasNextPage ? function () { groupDiscoverQ.fetchNextPage(); } : null,
      loading: !!groupDiscoverQ.isLoading,
      loadingMore: !!groupDiscoverQ.isFetchingNextPage,
      byRegion: (f && f.byRegion) || {},
      discs: (f && f.discs) || [],
      listed: f ? f.total : null,
    };
  })() : (function () {
    var listed = discoverGroupList("", "match", "");
    var byRegion = {};
    listed.forEach(function (c) { var r = groupRegionOf(c) || "Other"; byRegion[r] = (byRegion[r] || 0) + 1; });
    var list = discoverGroupList(groupQuery, groupSort, groupPlace, groupNearEff);
    return {
      remote: false,
      list: list,
      total: list.length,
      more: null,
      loading: false,
      loadingMore: false,
      byRegion: byRegion,
      discs: Array.from(new Set(createdGroups.reduce(function (a, c) { return a.concat(gdisc(c)); }, []))),
      listed: listed.length,
    };
  })();

  /* ...and reach 250 mi once the 100 mi answer is IN and holds fewer than 5 (review 2026-12-09): only on Discover,
     where the read runs -- elsewhere it is disabled and reads as 0 and not loading -- and only on its own fetched
     answer, never the previous filter's rows kept as a placeholder while it loads. */
  const _gdReady = groupsTab === "discover" && !!(groupDiscoverQ && groupDiscoverQ.isSuccess && !groupDiscoverQ.isPlaceholderData && !groupDiscoverQ.isFetching);
  const _gdTotal = groupDiscover ? groupDiscover.total : null;
  useEffect(function () {
    if (groupNearYou && groupZipMi === 100 && _gdReady && _gdTotal != null && !groupDiscoverUnavailable && _gdTotal < 5) setGroupZipMi(250);
  }, [groupNearYou, groupZipMi, _gdReady, _gdTotal, groupDiscoverUnavailable]);

  /* "Recommended for you" on Your groups: the best three. */
  const groupRecommended = tab !== "groups" ? [] : groupsRemote ? groupDiscoverSort(groupRecQ.rows.filter(_notMine), "match", null, groupMyDiscs()).slice(0, 3) : discoverGroupList("", "match").slice(0, 3);

  return { groupQuery, setGroupQuery, groupPlace, setGroupPlace, groupNear, setGroupNear, groupSort, setGroupSort, groupNearMeOff, setGroupNearMeOff, groupNearYou, groupNearPtQ, groupNearEff, groupNearMi, _myZipPt, groupMyDiscs, groupMatchesMe, groupHomeRegion, groupClimbRegions, groupsRemote, groupDiscoverQ, groupRecQ, groupDiscoverUnavailable, groupDiscover, groupRecommended };
}
