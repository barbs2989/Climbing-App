// lib/useChatLoading.js — how messages reach the screen: the chats you have, the latest page of the one you open,
// earlier pages, new messages as they arrive, and how many are unread.
//
// TWO KINDS OF CHAT, the same in every step here. With one CLIMBER: rows of `messages`, kept in `msgs` under the
// climber's id. With a CREW: rows of `crews_messages`, kept in `crewMsgs` under the crew's id ON SCREEN. A crew read
// from the database is "db_<row id>" on screen, but one you started this session keeps the id it was given then, so
// always go from a row to a screen id with `crewScreenId`.
//
// Two live channels can deliver the same new message while a chat is opening, so a row already in the chat (same
// `_dbId`) is skipped everywhere.
//
// The messages themselves, the unread counts and which chat is open live in App; sending is lib/useChatSending.js.
// Moved out of App (ClimbMatch.jsx) on 2026-12-26. The guards still read it as App's text (MOVED in
// scripts/lib/guard-sources.mjs): exactly one `export default function`, every import on one line.
import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase.js";
import { PROFILE_NAME_COLS } from "./profileCols";
import { countCrewUnread, fetchCrewLastReads, fetchMyDirectMessages, fetchOlderCrewMessages, fetchOlderDirectMessages, markCrewRead, markDmThreadRead } from "./db";
import { isUid } from "./isUid.js";
import { crewKey, dmKey } from "./conversationState.js";
import { pubNameRow } from "../ClimbMatchCore.jsx";

/**
 * @typedef {Record<string, any[]>} Chats  messages, oldest first, by chat
 * @typedef {Record<string, number>} Counts  unread messages by chat
 */

/**
 * @param {{
 *   uid: string | null | undefined,
 *   crews: any[],
 *   chatWith: any,
 *   chatCrew: any,
 *   openCrewDbId: string | null | undefined,
 *   msgs: Chats, setMsgs: (fn: (chats: Chats) => Chats) => void,
 *   crewMsgs: Chats, setCrewMsgs: (fn: (chats: Chats) => Chats) => void,
 *   setDmUnread: (fn: (counts: Counts) => Counts) => void,
 *   setCrewUnread: (fn: (counts: Counts) => Counts) => void,
 *   clearedBefore: (key: string) => any,
 *   showToast: (text: string) => void,
 * }} o  chatWith: the climber whose chat is open. chatCrew: the screen id of the crew whose chat is open, and
 *       openCrewDbId its row id. clearedBefore: when you last cleared a chat; nothing older is read back.
 */
export default function useChatLoading(o) {
  const { uid, crews, chatWith, chatCrew, openCrewDbId, msgs, setMsgs, crewMsgs, setCrewMsgs, setDmUnread, setCrewUnread, clearedBefore, showToast } = o;
  const PAGE = 50;
  const COULD_NOT_LOAD = "Couldn’t load this chat’s history — check your connection and reopen it";
  const partnerId = chatWith ? chatWith.id : null;

  /* false once a chat has no earlier page left */
  const [crewMsgMore, setCrewMsgMore] = useState({}), [dmMore, setDmMore] = useState({});
  const [msgPaging, setMsgPaging] = useState(false);
  const [dmThreadsLoaded, setDmThreadsLoaded] = useState(false), [dmThreadsUnavailable, setDmThreadsUnavailable] = useState(false);
  const [crewUnreadUnavailable, setCrewUnreadUnavailable] = useState(false);

  /* What an answer or a live message must compare itself with is what is true WHEN IT ARRIVES, not when it was asked
     for: which account is signed in, which chat is open, which crews there are. */
  const now = useRef({ uid: uid, partnerId: partnerId, chatCrew: chatCrew, crews: crews });
  now.current = { uid: uid, partnerId: partnerId, chatCrew: chatCrew, crews: crews };
  const accountChanged = function () { return now.current.uid !== uid; };
  const crewScreenId = function (rowId) {
    const crew = (now.current.crews || []).find(function (c) { return c._dbId === rowId; });
    return crew ? crew.id : null;
  };

  /* ---------- ROWS INTO MESSAGES ---------- */

  /* The name a climber chose to show, never the raw one: it is printed above their messages. */
  const messageOf = function (row, authorId, author) {
    return {
      _dbId: row.id,
      moderation: row.moderation,
      from: authorId === uid ? "me" : authorId,
      name: pubNameRow(author) || "Unknown",
      avatar: author && author.avatar,
      text: row.body,
      image: row.image_url || undefined,
      videoPath: row.video_path || undefined,
      ts: new Date(row.created_at).getTime(),
    };
  };
  const crewMessage = function (row) { return messageOf(row, row.user_id, row.user); };
  const directMessage = function (row) { return messageOf(row, row.sender_id, row.sender); };

  const isIn = function (chat, id) { return id != null && (chat || []).some(function (m) { return m._dbId === id; }); };
  const addNewest = function (setChats, id, message) {
    setChats(function (all) { return isIn(all[id], message._dbId) ? all : Object.assign({}, all, { [id]: (all[id] || []).concat([message]) }); });
  };
  const addOlder = function (setChats, id, older) {
    setChats(function (all) {
      const chat = all[id] || [];
      return Object.assign({}, all, { [id]: older.filter(function (m) { return !isIn(chat, m._dbId); }).concat(chat) });
    });
  };
  const oneMore = function (setCounts, id) { setCounts(function (n) { return Object.assign({}, n, { [id]: (n[id] || 0) + 1 }); }); };
  const noneEarlier = function (setMore, id) { setMore(function (m) { return Object.assign({}, m, { [id]: false }); }); };

  /* ---------- ONCE PER ACCOUNT ---------- */

  /* What has been read for this account already: "threads", "crewUnread", "c_<crew>" and "d_<climber>". A read that
     FAILED takes itself off, so the next chance tries again. */
  const readRef = useRef({});
  const forUidRef = useRef(uid);
  /* A new account has read nothing. This effect stays FIRST: the ones below look at what it clears. */
  useEffect(function () {
    if (forUidRef.current === uid) return;
    forUidRef.current = uid;
    readRef.current = {};
    setDmThreadsLoaded(false);
  }, [uid]);

  /* YOUR CHATS WITH CLIMBERS, read at sign-in, so a message from somebody you never wrote to is in the inbox. */
  useEffect(function () {
    if (!uid || readRef.current.threads) return;
    const read = readRef.current;
    read.threads = true;
    fetchMyDirectMessages(uid, 100).then(function (rows) {
      if (accountChanged()) return;
      setDmThreadsUnavailable(false);
      setDmThreadsLoaded(true);
      if (!rows.length) return;
      const byClimber = {}, unread = {};
      rows.forEach(function (r) {
        const them = r.sender_id === uid ? r.recipient_id : r.sender_id;
        (byClimber[them] = byClimber[them] || []).push(directMessage(r));
        if (r.recipient_id === uid && !r.read && them !== now.current.partnerId) unread[them] = (unread[them] || 0) + 1;
      });
      setMsgs(function (all) {
        const next = Object.assign({}, all);
        Object.keys(byClimber).forEach(function (id) { if (!(next[id] || []).length) next[id] = byClimber[id]; });
        return next;
      });
      if (Object.keys(unread).length) setDmUnread(function (n) { return Object.assign({}, n, unread); });
    }).catch(function () {
      read.threads = false;
      if (accountChanged()) return;
      setDmThreadsUnavailable(true);
      setDmThreadsLoaded(true);
    });
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps -- once per sign-in; the row mappers are rebuilt every render

  /* UNREAD IN YOUR CREWS, counted since you last opened each chat (crew_reads, 0072). */
  useEffect(function () {
    const ids = crews.filter(function (c) { return c._dbId; }).map(function (c) { return c._dbId; });
    if (!uid || !ids.length || readRef.current.crewUnread) return;
    const read = readRef.current;
    read.crewUnread = true;
    fetchCrewLastReads(uid).then(function (marks) {
      if (accountChanged()) return null;
      setCrewUnreadUnavailable(false);
      if (!marks) return null;
      const since = {};
      marks.forEach(function (m) { since[m.crew_id] = m.last_read_at; });
      return Promise.all(ids.map(function (id) { return countCrewUnread(id, uid, since[id]); }));
    }).then(function (counts) {
      if (!counts || accountChanged()) return;
      const unread = {};
      counts.forEach(function (n, i) {
        const id = crewScreenId(ids[i]);
        if (n > 0 && id != null && id !== now.current.chatCrew) unread[id] = n;
      });
      if (Object.keys(unread).length) setCrewUnread(function (n) { return Object.assign({}, n, unread); });
    }).catch(function () {
      /* A failed count is not "nothing new": try again at the next change to the crews, and let the inbox say so. */
      read.crewUnread = false;
      if (!accountChanged()) setCrewUnreadUnavailable(true);
    });
  }, [uid, crews]); // eslint-disable-line react-hooks/exhaustive-deps -- once per sign-in, when the crews arrive; accountChanged and crewScreenId read refs

  /* ---------- OPENING A CHAT ---------- */

  /* The latest page is read the first time a chat is opened, whatever is on screen already: something that arrived
     while it was closed may be missing. A failed read says so, and opening the chat again tries again. */
  useEffect(function () {
    if (!uid || !openCrewDbId) return;
    const read = readRef.current, key = "c_" + openCrewDbId;
    if (read[key]) return;
    read[key] = true;
    fetchOlderCrewMessages(openCrewDbId, PAGE, null, clearedBefore(crewKey(chatCrew)) || null).then(function (rows) {
      if (accountChanged()) return;
      if (rows.length < PAGE) noneEarlier(setCrewMsgMore, chatCrew);
      if (rows.length) addOlder(setCrewMsgs, chatCrew, rows.map(crewMessage));
    }).catch(function () { read[key] = false; if (!accountChanged()) showToast(COULD_NOT_LOAD); });
  }, [uid, openCrewDbId, chatCrew]); // eslint-disable-line react-hooks/exhaustive-deps -- keyed on which chat is open; the helpers are rebuilt every render

  useEffect(function () {
    if (!uid || !partnerId || !isUid(partnerId)) return;
    const read = readRef.current, key = "d_" + partnerId;
    if (read[key]) return;
    read[key] = true;
    fetchOlderDirectMessages(uid, partnerId, PAGE, null, clearedBefore(dmKey(partnerId)) || null).then(function (rows) {
      if (accountChanged()) return;
      if (rows.length < PAGE) noneEarlier(setDmMore, partnerId);
      if (rows.length) addOlder(setMsgs, partnerId, rows.map(directMessage));
    }).catch(function () { read[key] = false; if (!accountChanged()) showToast(COULD_NOT_LOAD); });
  }, [uid, partnerId]); // eslint-disable-line react-hooks/exhaustive-deps -- keyed on which chat is open; the helpers are rebuilt every render

  /* "Load earlier": the page before the oldest message on screen. */
  const loadEarlier = function (read, setMore, setChats, id, toMessage) {
    setMsgPaging(true);
    read.then(function (rows) {
      if (accountChanged()) return;
      if (rows.length < PAGE) noneEarlier(setMore, id);
      if (rows.length) addOlder(setChats, id, rows.map(toMessage));
      else showToast("No earlier messages");
    }).catch(function () { showToast("Couldn't load earlier messages"); }).then(function () { setMsgPaging(false); });
  };
  const oldest = function (chat) { return chat && chat.length ? chat[0].ts : null; };
  const loadMoreCrewMsgs = function () {
    if (!openCrewDbId || msgPaging) return;
    loadEarlier(fetchOlderCrewMessages(openCrewDbId, PAGE, oldest(crewMsgs[chatCrew]), clearedBefore(crewKey(chatCrew)) || null), setCrewMsgMore, setCrewMsgs, chatCrew, crewMessage);
  };
  const loadMoreDMs = function () {
    if (!uid || !chatWith || msgPaging) return;
    loadEarlier(fetchOlderDirectMessages(uid, partnerId, PAGE, oldest(msgs[partnerId]), clearedBefore(dmKey(partnerId)) || null), setDmMore, setMsgs, partnerId, directMessage);
  };

  /* ---------- NEW MESSAGES AS THEY ARRIVE ---------- */

  const onInsert = function (channel, table, filter, onRow) {
    channel.on("postgres_changes", Object.assign({ event: "INSERT", schema: "public", table: table }, filter ? { filter: filter } : {}), function (payload) { if (payload.new) onRow(payload.new); });
  };
  const channelNamed = function (name) { return supabase.channel(name, { config: { broadcast: { self: false } } }); };
  /* A live row carries its author's id only; their name and photo are read for it. */
  const withAuthor = function (authorId, then) {
    if (!authorId) { then(undefined); return; }
    supabase.from("profiles").select(PROFILE_NAME_COLS).eq("id", authorId).single().then(function (r) { then(r.data); });
  };

  /* The open crew chat. */
  useEffect(function () {
    if (!uid || !openCrewDbId || !supabase) return;
    const channel = channelNamed("crews-messages:" + openCrewDbId);
    onInsert(channel, "crews_messages", "crew_id=eq." + openCrewDbId, function (row) {
      if (row.user_id === uid) return;
      withAuthor(row.user_id, function (user) { addNewest(setCrewMsgs, chatCrew, crewMessage(Object.assign({}, row, { user: user }))); });
    });
    channel.subscribe();
    return function () { supabase.removeChannel(channel); };
  }, [openCrewDbId, chatCrew, uid]); // eslint-disable-line react-hooks/exhaustive-deps -- one channel per open chat; the helpers are rebuilt every render

  /* The open chat with a climber. */
  useEffect(function () {
    if (!uid || !partnerId || !supabase) return;
    const channel = channelNamed("messages:" + uid + ":" + partnerId);
    onInsert(channel, "messages", null, function (row) {
      if (row.sender_id !== partnerId || row.recipient_id !== uid) return;
      withAuthor(row.sender_id, function (sender) { addNewest(setMsgs, partnerId, directMessage(Object.assign({}, row, { sender: sender }))); });
    });
    channel.subscribe();
    return function () { supabase.removeChannel(channel); };
  }, [uid, partnerId]); // eslint-disable-line react-hooks/exhaustive-deps -- one channel per open chat; the helpers are rebuilt every render

  /* EVERY OTHER CHAT. One channel for the whole sign-in: a message whose chat is open is only marked read here (the
     channels above show it); any other joins its chat and counts as unread. Never both, so nothing counts twice. */
  useEffect(function () {
    if (!uid || !supabase) return;
    const channel = channelNamed("inbox:" + uid);
    onInsert(channel, "messages", "recipient_id=eq." + uid, function (row) {
      if (row.sender_id === uid) return;
      if (row.sender_id === now.current.partnerId) { markDmThreadRead(uid, row.sender_id).catch(function () {}); return; }
      addNewest(setMsgs, row.sender_id, directMessage(row));
      oneMore(setDmUnread, row.sender_id);
    });
    onInsert(channel, "crews_messages", null, function (row) {
      const id = crewScreenId(row.crew_id);
      if (row.user_id === uid || id == null) return;
      if (id === now.current.chatCrew) { markCrewRead(row.crew_id, uid).catch(function () {}); return; }
      withAuthor(row.user_id, function (user) { addNewest(setCrewMsgs, id, crewMessage(Object.assign({}, row, { user: user }))); });
      oneMore(setCrewUnread, id);
    });
    channel.subscribe();
    return function () { supabase.removeChannel(channel); };
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps -- once per sign-in; what changes later is read from `now`

  return { crewMsgMore, dmMore, msgPaging, loadMoreCrewMsgs, loadMoreDMs, dmThreadsLoaded, dmThreadsUnavailable, crewUnreadUnavailable };
}
