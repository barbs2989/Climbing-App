// lib/useRouteRatings.js — what climbers say about the climb that is open: your stars, the difficulty breakdown
// (1 to 5 on each part), and the votes on whether a reported hazard is still there.
//
// For each of the three: the read for the open climb, a local copy the screen draws from (so a tap shows at once),
// and the handler that changes it, sends it, and puts it back if the send fails.
//
// ONE RULE, three times: what the database returns REPLACES this climb's entry in the local copy; it is never
// added to it. Adding the server's totals to a tally that already holds your tap is how a vote gets counted twice.
//
// Moved out of App (ClimbMatch.jsx) on 2026-12-26, the second piece of App's state to get its own file; the code
// is the same. The guards still read it as App's text (MOVED in scripts/lib/guard-sources.mjs), which is why
// this file has exactly one `export default function` and every import on one line.
import { useEffect, useRef, useState } from "react";
import { USE_DB } from "./supabase";
import { useRouteHazardVotes, useRouteDifficultyRatings, useMyRouteRating, setDifficultyRating, setRouteRating, castHazardVote } from "./db";
import { ME } from "../ClimbMatchCore.jsx";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   selRoute: { id: string } | null | undefined,
 *   showToast: (text: string, ms?: number) => void,
 *   save: (o: { send: () => Promise<unknown>, couldnt: string, done?: () => void, undo?: () => void }) => Promise<unknown>,
 *   setLoginOpen: (open: boolean) => void,
 * }} o  selRoute: the climb that is open, or null. showToast, save and setLoginOpen are App's own.
 */
export default function useRouteRatings(o) {
  const { uid, selRoute, showToast, save, setLoginOpen } = o;
  const routeId = selRoute ? selRoute.id : null;

  /* "<route id>|<hazard>" -> { still, gone, mine } */
  const [hzVotes, setHzVotes] = useState(/** @type {Record<string, { still: number, gone: number, mine: string | null }>} */ ({}));
  /* route id -> part -> who -> 1..5 */
  const [diffRatings, setDiffRatings] = useState(/** @type {Record<string, Record<string, Record<string, number>>>} */ ({}));
  /* route id -> your stars */
  const [myStars, setMyStars] = useState(/** @type {Record<string, number>} */ ({}));

  /* YOUR STARS DO NOT OUTLIVE YOUR ACCOUNT: signed out there is no read to replace them, so they are
     dropped here when the account changes. Declared above the read below, which then fills the new account's. */
  const lastUid = useRef(uid);
  useEffect(function () {
    var before = lastUid.current;
    lastUid.current = uid;
    if (before && before !== uid) setMyStars({});
  }, [uid]);

  /* HAZARD VOTES for the open climb (0088). Read per climb, not once a session: the counts are what other
     climbers said, and they change as people vote. */
  const hzVotesQ = useRouteHazardVotes(routeId, uid);
  useEffect(function () {
    if (!routeId || !hzVotesQ.data) return;
    setHzVotes(function (v) {
      var n = {};
      Object.keys(v).forEach(function (k) { if (k.indexOf(routeId + "|") !== 0) n[k] = v[k]; });
      return Object.assign(n, hzVotesQ.data);
    });
  }, [routeId, hzVotesQ.data]);

  /* THE DIFFICULTY BREAKDOWN for the open climb (0234). Keyed by uid when signed in, so yours is found. */
  const diffQ = useRouteDifficultyRatings(USE_DB && routeId ? routeId : null, uid);
  useEffect(function () {
    if (!routeId || !diffQ.data) return;
    setDiffRatings(function (p) { var n = Object.assign({}, p); n[routeId] = diffQ.data; return n; });
  }, [routeId, diffQ.data]);

  /* YOUR STARS (the Rate button), read back from route_ratings (0294). They were only ever this state, so a rating
     was gone on the next visit. A failed read leaves the stars as they were instead of clearing them. */
  const myRateQ = useMyRouteRating(USE_DB && uid && routeId ? routeId : null, uid);
  useEffect(function () {
    if (!routeId || myRateQ.data === undefined || myRateQ.error) return;
    var v = myRateQ.data;
    setMyStars(function (m) {
      if ((m[routeId] || 0) === (v || 0)) return m;
      var n = Object.assign({}, m);
      if (v) n[routeId] = v; else delete n[routeId];
      return n;
    });
  }, [routeId, myRateQ.data, myRateQ.error]);

  /* Tap a number to give your read on that part; tap it again to withdraw it. Signed out (or with no database) it
     stays in this tab and the card says so, instead of claiming it was shared. */
  const diffMe = uid || ME.id;
  const rateDifficulty = (rid, axis, val) => {
    var prev = ((diffRatings[rid] || {})[axis] || {})[diffMe];
    var send = prev === val ? null : val;
    var put = function (v) {
      setDiffRatings(function (p) {
        var n = Object.assign({}, p), ro = Object.assign({}, n[rid]), ao = Object.assign({}, ro[axis]);
        if (v == null) delete ao[diffMe]; else ao[diffMe] = v;
        ro[axis] = ao; n[rid] = ro;
        return n;
      });
    };
    put(send);
    if (USE_DB && uid) save({ send: () => setDifficultyRating(uid, rid, axis, send), couldnt: "save your rating", undo: () => { put(prev); }, done: function () { if (diffQ.refetch) diffQ.refetch(); } });
    else if (send != null) showToast("Sign in to share your rating with other climbers.");
  };

  /* The route page's Rate button. One rating per climber per climb: another star changes it, the same one again
     withdraws it. Signed out on the live site nothing lights: the tap used to light the stars and save nothing, so
     the stars said "rated" while the climb's own star figure never moved. */
  const rateRoute = (rid, n) => {
    if (USE_DB && !uid) { showToast("Sign in to rate this climb — your rating then counts toward it."); setLoginOpen(true); return; }
    var prev = myStars[rid] || 0, next = prev === n ? 0 : n;
    var put = function (v) { setMyStars(function (m) { var c = Object.assign({}, m); if (v) c[rid] = v; else delete c[rid]; return c; }); };
    put(next);
    if (USE_DB && uid) save({ send: () => setRouteRating(uid, rid, next || null), couldnt: "save your rating", undo: () => { put(prev); }, done: function () {} });
    else showToast("Sign in to save your rating and share it with other climbers.");
  };

  /* Is a reported hazard still there? Signed out, nothing is saved, so nothing is drawn as chosen. Tapping your own
     vote again is a withdrawal (null), not a third state. */
  const voteHazard = (rid, label, val) => {
    if (!uid) { showToast("Sign in to say if a hazard is still there."); return; }
    var kk = rid + "|" + label;
    var prev = hzVotes[kk] ? Object.assign({}, hzVotes[kk]) : null;
    setHzVotes((v) => {
      const cur = v[kk] || { still: 0, gone: 0, mine: null };
      let st = cur.still, gn = cur.gone, mine = cur.mine;
      if (mine === "still") st--;
      if (mine === "gone") gn--;
      if (mine === val) mine = null; else { mine = val; if (val === "still") st++; else gn++; }
      return { ...v, [kk]: { still: st, gone: gn, mine } };
    });
    var mineBefore = prev ? prev.mine : null, send = mineBefore === val ? null : val;
    save({
      send: () => castHazardVote(uid, rid, label, send),
      couldnt: "save that vote",
      undo: () => { setHzVotes(function (v) { var n = Object.assign({}, v); if (prev) n[kk] = prev; else delete n[kk]; return n; }); },
      done: function () { if (hzVotesQ.refetch) hzVotesQ.refetch(); },
    });
  };

  return { hzVotes, diffRatings, myStars, diffMe, diffQ, rateDifficulty, rateRoute, voteHazard };
}
