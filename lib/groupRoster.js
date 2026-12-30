// lib/groupRoster.js — who is in the open group: the one list the member count, the Members tab and @-mentions read.
//
// Pure, and importing nothing: the group and its members' profiles in, people out, so the probes run this very file
// (scripts/oneoff/probe-group-self-row-*.mjs). Moved out of App (ClimbMatch.jsx) on 2026-12-26 with the group page.

/**
 * @param {{
 *   cl: any,
 *   memberIds: Array<string | number>,
 *   isMod: boolean,
 *   meId: string | number | null | undefined,
 *   profiles: any[] | null | undefined,
 *   me: any,
 *   publicName: (profile: any) => string,
 * }} o  meId: your id in this group, your uid on a stored one and 0 on a local one. profiles: the members' profile
 *       rows; empty until they are read, and empty when the read failed. me: core's ME, whose own id is always 0.
 *       publicName: core's pubNameRow, the name a climber chose to show.
 */
export default function groupRoster(o) {
  const { cl, memberIds, isMod, meId, profiles, me, publicName } = o;

  const profileById = {};
  if (cl._db) (profiles || []).forEach(function (p) { profileById[p.id] = p; });

  /* A member as the page names them; null when their profile is not to hand. The name is THE PUBLIC one, not the
     stored one: the roster row, the mention picker and the text a mention INSERTS all read `.name`, so gating only
     the drawn rows would still put a real name into a post body. */
  const asMember = function (id) {
    if (!cl._db) return id === 0 ? me : null;
    var p = profileById[id];
    if (!p) return null;
    return { id: p.id, name: publicName(p) || "Climber", avatar: p.avatar || "", username: p.username, showName: !!p.showName, _profile: true };
  };

  /* Resolved members only: a placeholder must never become an @-mention candidate. */
  /** @type {any[]} */
  const mentionable = memberIds.map(function (id) { return cl._db ? asMember(id) : null; }).filter(Boolean);

  /* ONE LIST, COUNTED. `roster` is what the Members tab draws and its length is the count, so the two cannot disagree.
     A member whose profile did not resolve keeps a row, as "A climber"; a manager missing from the member ids is
     added rather than counted separately. */
  const ids = isMod && memberIds.indexOf(meId) < 0 ? memberIds.concat([meId]) : memberIds;
  const roster = ids.map(function (id) {
    /* YOUR OWN ROW MUST CARRY YOUR OWN ID. asMember returns null for you on two paths: you are not in the member ids
       (the line above added you, so your profile was never fetched), or the profiles have not arrived yet. Its id is
       0 signed in or out, so `me` as it stands would call the group's creator a "Member" and offer to remove them. */
    var m = asMember(id) || (id === meId ? Object.assign({}, me, { id: meId }) : { id: id, name: "A climber", avatar: "", _profile: true });
    /* `_profile` picks the Owner / Moderator / Member line under the name. */
    return id === meId && m && !m._profile ? Object.assign({}, m, { _profile: true }) : m;
  });

  return { asMember, mentionable, roster };
}
