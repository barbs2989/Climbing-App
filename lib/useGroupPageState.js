// lib/useGroupPageState.js — what the open group's page remembers: the post you are writing (one per group), the
// post you are editing, which comments are open, the sort you picked and which notes you closed.
//
// It lives here and not in the page (src/components/GroupPage.tsx) because the page goes away when another popup
// opens over the app: a half-written post must still be there when you come back to it. Only the page reads it.
//
// Moved out of App (ClimbMatch.jsx) on 2026-12-26. The guards still read it as App's text (MOVED in
// scripts/lib/guard-sources.mjs): exactly one `export default function`, every import on one line.
import { useEffect, useRef, useState } from "react";

/** @param {{ uid: string | null | undefined }} o */
export default function useGroupPageState(o) {
  const { uid } = o;

  /* group id -> { text, photos, alts, topic }: the post being written there */
  const [groupDrafts, setGroupDrafts] = useState(/** @type {Record<string, any>} */ ({}));
  const [editingGroupPostId, setEditingGroupPostId] = useState(/** @type {string | number | null} */ (null));
  const [editGroupPostDraft, setEditGroupPostDraft] = useState("");
  const [expandedPostComments, setExpandedPostComments] = useState(/** @type {Array<string | number>} */ ([]));
  const [groupFeedSort, setGroupFeedSort] = useState("relevant");
  /* the group whose past events are all shown, if any */
  const [grpPastAll, setGrpPastAll] = useState(/** @type {string | null} */ (null));
  /* group id -> true: its welcome note was closed, its rules are unfolded */
  const [grpWelcomeHidden, setGrpWelcomeHidden] = useState(/** @type {Record<string, boolean>} */ ({}));
  const [rulesOpen, setRulesOpen] = useState(/** @type {Record<string, boolean>} */ ({}));
  const [showBanList, setShowBanList] = useState(false);

  /* A HALF-WRITTEN POST BELONGS TO THE ACCOUNT THAT WROTE IT. It used to stay after signing out, for whoever used
     the browser next (found 2026-12-26, the same fault the saved trip plans had). */
  const lastUid = useRef(uid);
  useEffect(function () {
    var before = lastUid.current;
    lastUid.current = uid;
    if (!before || before === uid) return;
    setGroupDrafts({});
    setEditingGroupPostId(null);
    setEditGroupPostDraft("");
  }, [uid]);

  return { groupDrafts, setGroupDrafts, editingGroupPostId, setEditingGroupPostId, editGroupPostDraft, setEditGroupPostDraft, expandedPostComments, setExpandedPostComments, groupFeedSort, setGroupFeedSort, grpPastAll, setGrpPastAll, grpWelcomeHidden, setGrpWelcomeHidden, rulesOpen, setRulesOpen, showBanList, setShowBanList };
}
