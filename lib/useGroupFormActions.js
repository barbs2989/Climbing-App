// lib/useGroupFormActions.js — what the group form's buttons do: create the group, save its settings, hand it to a new
// owner, delete it. The form itself is src/components/GroupFormSheet.tsx; what a draft turns into is lib/groupDraft.js.
//
// Handlers only, no state. Moved out of App (ClimbMatch.jsx) on 2026-12-26. The guards still read it as App's text
// (MOVED in scripts/lib/guard-sources.mjs): exactly one `export default function`, every import on one line.
import { askConfirm } from "./ConfirmSheet.jsx";
import { createGroupRow, deleteGroupRow, transferGroupOwnership, updateGroupSettings } from "./db";
import groupDraftFields from "./groupDraft.js";
import { saveFailedText } from "./save.js";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   draft: any,
 *   group: any,
 *   setGroupForm: (next: any) => void,
 *   setCreatedGroups: (f: (p: any[]) => any[]) => void,
 *   setJoinedGroups: (f: (p: string[]) => string[]) => void,
 *   setGroupVis: (f: (p: Record<string, string>) => Record<string, string>) => void,
 *   myGroupsQ: { refetch?: () => unknown },
 *   closeGroupPage: () => void,
 *   showToast: (text: string) => void,
 *   save: (o: { send: () => Promise<unknown>, couldnt: string, done?: () => void, undo?: () => void }) => unknown,
 * }} o  draft: the form as typed. group: the one being edited, or null for a new one. setGroupForm(null) closes the form.
 */
export default function useGroupFormActions(o) {
  const { uid, draft, group, setGroupForm, setCreatedGroups, setJoinedGroups, setGroupVis, myGroupsQ, closeGroupPage, showToast, save } = o;

  const reread = function () { myGroupsQ.refetch && myGroupsQ.refetch(); };
  /* the form may have been closed since: a closed one stays closed */
  const patchForm = function (patch) { setGroupForm(function (f) { return f ? Object.assign({}, f, patch) : f; }); };
  const replaceGroup = function (next) { setCreatedGroups(function (p) { return p.map(function (g) { return g.id === group.id ? next(g) : g; }); }); };

  const saveSettings = function (fields) {
    var before = group;
    replaceGroup(function (g) { return Object.assign({}, g, fields, { blurb: fields.blurb || before.blurb || "" }); });
    /* the switch on the About tab may have set this in the same visit: the form's answer is the newer one */
    setGroupVis(function (p) { var next = Object.assign({}, p); delete next[before.id]; return next; });
    setGroupForm(null);
    if (!uid) { showToast("Group settings saved on this device — sign in to keep it"); return; }
    if (!before._db) return;
    save({
      send: () => updateGroupSettings(before.id, fields),
      couldnt: "save those settings",
      /* the form opens again with what was typed, unless another has been opened since */
      undo: () => { replaceGroup(function () { return before; }); setGroupForm(function (f) { return f || draft; }); reread(); },
      done: reread,
    });
  };

  const listNewGroup = function (id, fields) {
    setCreatedGroups(function (p) {
      return [Object.assign({ id: id, memberIds: [], ownerId: 0, moderatorIds: [0] }, fields, { blurb: fields.blurb || "A new climbing group." })].concat(p);
    });
    setJoinedGroups(function (p) { return p.indexOf(id) >= 0 ? p : [id].concat(p); });
    setGroupForm(null);
  };
  /* A SIGNED-IN CREATE IS SAID ONLY AFTER IT LANDED, AND KEEPS WHAT YOU TYPED IF IT DID NOT. The button is busy until the
     row is stored (a second tap used to make a second group), a failure shows the reason inside the open form, and
     nothing is listed until the insert succeeded. */
  const createGroup = function (fields) {
    if (!uid) {
      listNewGroup("group_user_" + Date.now(), fields);
      showToast("Group created on this device — sign in to keep it");
      return;
    }
    if (draft.busy) return;
    var id = crypto.randomUUID();
    patchForm({ busy: true, err: "" });
    createGroupRow(uid, Object.assign({ id: id }, fields)).then(function () {
      listNewGroup(id, fields);
      reread();
    }).catch(function (e) {
      patchForm({ busy: false, err: saveFailedText("create that group", e) });
    });
  };

  const submit = function () {
    if (!draft.name.trim()) return;
    var result = groupDraftFields(draft);
    if (!result.fields) { patchForm({ err: result.err }); return; }
    if (group) saveSettings(result.fields); else createGroup(result.fields);
  };

  const deleteGroup = function () {
    var gid = group.id;
    var gone = function () {
      setCreatedGroups(function (p) { return p.filter(function (g) { return g.id !== gid; }); });
      setJoinedGroups(function (p) { return p.filter(function (x) { return x !== gid; }); });
      setGroupForm(null);
      closeGroupPage();
    };
    askConfirm({ title: "Delete " + group.name + "?", body: "This removes the group for everyone — its members, posts, events and requests. It can’t be undone.", confirmLabel: "Delete group" }).then(function (ok) {
      if (!ok) return;
      if (!uid || !group._db) { gone(); return; }
      save({ send: () => deleteGroupRow(gid), couldnt: "delete the group", done: function () { gone(); reread(); } });
    });
  };

  /* HAND THE GROUP OVER (0260). transfer_group_ownership() swaps the roster's owner row with the member chosen and makes
     the old owner a moderator, in one statement. */
  const handOver = function (member) {
    askConfirm({ title: "Make " + member.name + " the owner?", body: "You’ll become a moderator of " + group.name + ". Only the new owner can hand it back.", confirmLabel: "Hand it over" }).then(function (ok) {
      if (!ok) return;
      save({
        send: () => transferGroupOwnership(group.id, member.id),
        couldnt: "hand the group over",
        done: function () { reread(); setGroupForm(null); showToast(member.name + " now owns " + group.name + " — you’re a moderator"); },
      });
    });
  };

  return { submit, deleteGroup, handOver };
}
