// lib/crewAsk.js — what Home's Get started card knows about your crews, so it asks only for what you have none of.
//
// null: ask nothing (a read failed: an outage is not "you have none"). "loading": a first read is still out, and the
// whole card waits for it, so its rows do not pop in one by one. lib/partnerAsk.js is the same for partners.
//
// Pure: reads in, an answer out. Moved out of App (ClimbMatch.jsx) on 2026-12-26 (MOVED in scripts/lib/guard-sources.mjs).

/**
 * @param {{ uid: string, crewsQ: any, crewsFailed: boolean, invitesQ: any, invitesFailed: boolean, crews: any[], hasCrewOrAsked: boolean, invites: any[] }} o
 *   crewsQ, invitesQ: the reads. crews: the crews on screen, filled one render after crewsQ answers.
 *   hasCrewOrAsked: a crew coming up, or one you asked to join.
 * @returns {null | "loading" | "refreshing" | "some" | "none" | { invites: number }}
 *   "refreshing": the read and the crews on screen disagree (that one render, or a crew just left), so the crew row
 *   waits and the rest of the card stays. { invites }: no crew, but invites waiting, so the row points at them.
 */
export default function crewAsk(o) {
  if (o.crewsFailed) return null;
  if (!o.crewsQ.isSuccess) return "loading";
  /* the invites can change the answer only where there is no crew yet, so nobody with a crew waits for them */
  const invitesOut = !!(o.invitesQ && o.invitesQ.isPending);
  const onScreen = new Set(o.crews.map(function (c) { return c._dbId; }).filter(Boolean));
  const notHereYet = (o.crewsQ.data || []).some(function (row) {
    const me = (row.crew_members || []).find(function (m) { return m.user_id === o.uid; });
    return !(me && me.status === "invited") && !onScreen.has(row.id);
  });
  if (notHereYet) return invitesOut ? "loading" : "refreshing";
  if (o.hasCrewOrAsked) return "some";
  if (invitesOut) return "loading";
  if (o.invitesFailed) return null;
  return o.invites.length ? { invites: o.invites.length } : "none";
}
