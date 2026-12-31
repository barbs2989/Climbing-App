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
  const PAGE = 50, THREADS = 100;
  const COULD_NOT_LOAD = "Couldn’t load this chat’s history — check your connection and reopen it";
  const partnerId = chatWith ? chatWith.id : null;

  /* false once a chat has no earlier page left */
  const [crewMsgMore, setCrewMsgMore] = useState({}), [dmMore, setDmMore] = useState({});
  const [msgPaging, setMsgPaging] = useState(false);
  const [dmThreadsLoaded, setDmThreadsLoaded] = useState(false), [dmThreadsUnavailable, setDmThreadsUnavailable] = useState(false);
  const [crewUnreadUnavailable, setCrewUnreadUnavailable] = useState(false);

  /* What an answer or a live message must compare itself with is what is true WHEN IT ARRIVES, not when it was asked
     for: which account is signed in, which chat is open, which crews there are. */
  const now = useRef({ uid: uid, partnerId: partnerId, chatCrew: chatCrew, crews: crews, msgs: msgs, crewMsgs: crewMsgs });
  now.current = { uid: uid, partnerId: partnerId, chatCrew: chatCrew, crews: crews, msgs: msgs, crewMsgs: crewMsgs };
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
  /* A message you send gets its row's id when the answer comes back (lib/useChatSending.js). If the answer was lost, or
     is still on its way, the row is known by its kind (words, a photo, a video), its words or caption and a time close
     to it; a photo also by the picture itself, which the row stores as it was sent. A video's row names the stored
     file, which the message on screen does not know, so two videos with one caption cannot be told apart. */
  const kindOf = function (m) { return m.video || m.videoPath ? "video" : m.image ? "photo" : "words"; };
  const withoutRow = function (chat, message) {
    const kind = kindOf(message);
    return message.from !== "me" ? -1 : chat.findIndex(function (m) {
      return m.from === "me" && m._dbId == null && kindOf(m) === kind && (kind !== "photo" || m.image === message.image) && (m.text || "") === (message.text || "") && Math.abs(m.ts - message.ts) < 10 * 60 * 1000;
    });
  };
  /* What the chat does not hold yet goes in at its time. The same chat when nothing is missing, so a climber who has
     scrolled up is left where they are. */
  const withRows = function (chat, rows) {
    const next = chat.slice();
    let changed = false;
    rows.forEach(function (m) {
      if (isIn(next, m._dbId)) return;
      changed = true;
      const mine = withoutRow(next, m);
      if (mine >= 0) { next[mine] = Object.assign({}, next[mine], { _dbId: m._dbId, moderation: m.moderation, ts: m.ts, unsent: false }); return; }
      let at = next.length;
      while (at > 0 && next[at - 1].ts > m.ts) at--;
      next.splice(at, 0, m);
    });
    return changed ? next : chat;
  };
  /* True when more was missed than `newest` holds, so the chat's older messages do not reach it. The first read of a
     chat brings its latest page: there is a gap when that page does not reach the chat. A later read asks only for
     what is newer (`full` is then true or false, not undefined), so it never reaches the chat, and there is a gap
     only when it came back full: there may be more just below it. */
  const leavesGap = function (chat, newest, full) {
    return newest.length > 0 && (full === undefined ? !isIn(chat, newest[0]._dbId) : full) && (chat || []).some(function (m) { return m._dbId != null && m.ts < newest[0].ts; });
  };
  const addOlder = function (setChats, id, older) {
    setChats(function (all) {
      const chat = all[id] || [], next = withRows(chat, older);
      return next === chat ? all : Object.assign({}, all, { [id]: next });
    });
  };
  /* The latest messages of a chat, read again. Across a gap the older ones are let go, and "Load earlier" reads them
     back in order; one that FAILED to send stays, because the screen is the only place it is. */
  const addMissing = function (setChats, id, newest, full) {
    setChats(function (all) {
      const chat = all[id] || [];
      const kept = leavesGap(chat, newest, full) ? chat.filter(function (m) { return m.unsent || m.ts >= newest[0].ts; }) : chat;
      const next = withRows(kept, newest);
      return next === chat ? all : Object.assign({}, all, { [id]: next });
    });
  };
  const oneMore = function (setCounts, id) { setCounts(function (n) { return Object.assign({}, n, { [id]: (n[id] || 0) + 1 }); }); };
  const noneEarlier = function (setMore, id) { setMore(function (m) { return Object.assign({}, m, { [id]: false }); }); };
  /* Offered whenever a read comes back FULL, whatever is on screen: a chat opened empty was told "none earlier", and
     more than a page may have arrived since. If there is none after all, "Load earlier" says so. */
  const someEarlier = function (setMore, id) { setMore(function (m) { return Object.assign({}, m, { [id]: true }); }); };

  /* ---------- ONCE PER ACCOUNT, AND AGAIN AFTER BEING AWAY ---------- */

  /* What has been read already: "threads", "crewUnread", "c_<crew>" and "d_<climber>". A read that FAILED takes
     itself off, so the next chance tries again. */
  const readRef = useRef({});
  /* THE SECOND TIME IS SMALL. By the same names, the time of the newest row a read has brought back, as the database
     wrote it. The first read of a sign-in takes the latest page; every later one asks only for rows newer than that,
     because a row carries its photo inside it and the latest page can be megabytes. It is what a READ returned, not
     the newest message on screen: one that came over the live channel, or that you sent, may stand above others that
     were missed, and a floor taken from it would leave them out for good. So such a message is read once more, once. */
  const seenRef = useRef({});
  /* Reads on their way, when the oldest of them began, and whether another was asked for meanwhile. */
  const flightRef = useRef({ n: 0, began: 0, again: false });
  const forUidRef = useRef(uid);
  /* A new account has read nothing. This effect stays FIRST: the ones below look at what it clears. */
  useEffect(function () {
    if (forUidRef.current === uid) return;
    forUidRef.current = uid;
    readRef.current = {};
    seenRef.current = {};
    flightRef.current.again = false;
    setDmThreadsLoaded(false);
  }, [uid]);

  /* BACK AFTER BEING AWAY. A sleeping phone drops the live channels, and they never send again what was missed. So when
     the app returns to the front, and when the channel for the whole sign-in reconnects, nothing counts as read: the
     effects below read the list, the counts and the open chat again, and any other chat when it is opened. */
  const [returns, setReturns] = useState(0);
  /* An answer that a newer read, or another account, has overtaken says nothing: `read` is readRef's object when it was asked. */
  const overtaken = function (read) { return accountChanged() || read !== readRef.current; };
  /* Waking fires this twice (the app is in front; the channel is back), and a weak connection that keeps rejoining
     fires it over and over. A read on its way is left to land, and then everything is read ONCE more: starting again
     each time would throw away answers already paid for. One that has not landed in 30 seconds is waited for no longer. */
  const readAgain = function () {
    if (document.visibilityState === "hidden") return;
    const flight = flightRef.current;
    if (flight.n > 0 && Date.now() - flight.began < 30000) { flight.again = true; return; }
    flight.again = false;
    readRef.current = {};
    setReturns(function (n) { return n + 1; });
  };
  const takeOff = function () {
    const flight = flightRef.current;
    if (flight.n === 0) flight.began = Date.now();
    flight.n++;
  };
  const landed = function () {
    const flight = flightRef.current;
    flight.n--;
    if (flight.n > 0 || !flight.again) return;
    readAgain();
  };
  useEffect(function () {
    if (!uid) return;
    document.addEventListener("visibilitychange", readAgain);
    return function () { document.removeEventListener("visibilitychange", readAgain); };
  }, [uid]);

  /* YOUR CHATS WITH CLIMBERS, so a message from somebody you never wrote to is in the inbox. */
  useEffect(function () {
    if (!uid || readRef.current.threads) return;
    const read = readRef.current, since = seenRef.current.threads || null;
    read.threads = true;
    takeOff();
    fetchMyDirectMessages(uid, THREADS, since).then(function (rows) {
      if (overtaken(read)) return;
      setDmThreadsUnavailable(false);
      setDmThreadsLoaded(true);
      if (!rows.length) return;
      seenRef.current.threads = rows[rows.length - 1].created_at;
      /* a later read that comes back full may have left some out of any chat in it */
      const full = since ? rows.length >= THREADS : undefined;
      const byClimber = {}, unread = {};
      rows.forEach(function (r) {
        const them = r.sender_id === uid ? r.recipient_id : r.sender_id;
        (byClimber[them] = byClimber[them] || []).push(directMessage(r));
        /* a later read holds only what is new, so it ADDS to the count, and never a message the live channel already counted */
        if (r.recipient_id === uid && !r.read && them !== now.current.partnerId && !(since && isIn(now.current.msgs[them], r.id))) unread[them] = (unread[them] || 0) + 1;
      });
      Object.keys(byClimber).forEach(function (id) {
        const chat = now.current.msgs[id] || [];
        if (chat.length && id === now.current.partnerId) return; /* the open chat reads its own page, below */
        if (rows.length >= THREADS || leavesGap(chat, byClimber[id], full)) someEarlier(setDmMore, id);
        addMissing(setMsgs, id, byClimber[id], full);
      });
      if (!Object.keys(unread).length) return;
      setDmUnread(function (n) {
        const next = Object.assign({}, n);
        Object.keys(unread).forEach(function (id) { next[id] = (since ? next[id] || 0 : 0) + unread[id]; });
        return next;
      });
    }).catch(function () {
      read.threads = false;
      if (overtaken(read)) return;
      setDmThreadsUnavailable(true);
      setDmThreadsLoaded(true);
    }).then(landed);
  }, [uid, returns]); // eslint-disable-line react-hooks/exhaustive-deps -- once per sign-in and return; the row mappers are rebuilt every render

  /* UNREAD IN YOUR CREWS, counted since you last opened each chat (crew_reads, 0072). */
  useEffect(function () {
    const ids = crews.filter(function (c) { return c._dbId; }).map(function (c) { return c._dbId; });
    if (!uid || !ids.length || readRef.current.crewUnread) return;
    const read = readRef.current;
    read.crewUnread = true;
    takeOff();
    fetchCrewLastReads(uid).then(function (marks) {
      if (overtaken(read)) return null;
      setCrewUnreadUnavailable(false);
      if (!marks) return null;
      const since = {};
      marks.forEach(function (m) { since[m.crew_id] = m.last_read_at; });
      return Promise.all(ids.map(function (id) { return countCrewUnread(id, uid, since[id]); }));
    }).then(function (counts) {
      if (!counts || overtaken(read)) return;
      const unread = {};
      counts.forEach(function (n, i) {
        const id = crewScreenId(ids[i]);
        if (n > 0 && id != null && id !== now.current.chatCrew) unread[id] = n;
      });
      if (Object.keys(unread).length) setCrewUnread(function (n) { return Object.assign({}, n, unread); });
    }).catch(function () {
      /* A failed count is not "nothing new": try again at the next change to the crews, and let the inbox say so. */
      read.crewUnread = false;
      if (!overtaken(read)) setCrewUnreadUnavailable(true);
    }).then(landed);
  }, [uid, crews, returns]); // eslint-disable-line react-hooks/exhaustive-deps -- once per sign-in and return, when the crews arrive; overtaken and crewScreenId read refs

  /* ---------- OPENING A CHAT ---------- */

  /* The latest page is read the first time a chat is opened, whatever is on screen already: something that arrived
     while it was closed may be missing. A failed read says so, and opening the chat again tries again. App marks a
     chat read as it opens; what this read finds in a chat that was open all along is marked here. A later read asks
     only for what is newer (`seenRef`), so it says nothing about whether there are earlier messages. */
  useEffect(function () {
    if (!uid || !openCrewDbId) return;
    const read = readRef.current, key = "c_" + openCrewDbId, since = seenRef.current[key] || null;
    if (read[key]) return;
    read[key] = true;
    takeOff();
    fetchOlderCrewMessages(openCrewDbId, PAGE, null, clearedBefore(crewKey(chatCrew)) || null, since).then(function (rows) {
      if (overtaken(read)) return;
      if (rows.length) seenRef.current[key] = rows[rows.length - 1].created_at;
      if (!since && rows.length < PAGE) noneEarlier(setCrewMsgMore, chatCrew);
      const newest = rows.map(crewMessage), chat = now.current.crewMsgs[chatCrew], full = since ? rows.length >= PAGE : undefined;
      if (rows.length >= PAGE || leavesGap(chat, newest, full)) someEarlier(setCrewMsgMore, chatCrew);
      addMissing(setCrewMsgs, chatCrew, newest, full);
      if (now.current.chatCrew === chatCrew && newest.some(function (m) { return m.from !== "me" && !isIn(chat, m._dbId); })) markCrewRead(openCrewDbId, uid).catch(function () {});
    }).catch(function () { read[key] = false; if (!overtaken(read)) showToast(COULD_NOT_LOAD); }).then(landed);
  }, [uid, openCrewDbId, chatCrew, returns]); // eslint-disable-line react-hooks/exhaustive-deps -- keyed on which chat is open; the helpers are rebuilt every render

  useEffect(function () {
    if (!uid || !partnerId || !isUid(partnerId)) return;
    const read = readRef.current, key = "d_" + partnerId, since = seenRef.current[key] || null;
    if (read[key]) return;
    read[key] = true;
    takeOff();
    fetchOlderDirectMessages(uid, partnerId, PAGE, null, clearedBefore(dmKey(partnerId)) || null, since).then(function (rows) {
      if (overtaken(read)) return;
      if (rows.length) seenRef.current[key] = rows[rows.length - 1].created_at;
      if (!since && rows.length < PAGE) noneEarlier(setDmMore, partnerId);
      const newest = rows.map(directMessage), full = since ? rows.length >= PAGE : undefined;
      if (rows.length >= PAGE || leavesGap(now.current.msgs[partnerId], newest, full)) someEarlier(setDmMore, partnerId);
      addMissing(setMsgs, partnerId, newest, full);
      if (now.current.partnerId === partnerId && rows.some(function (r) { return r.recipient_id === uid && !r.read; })) markDmThreadRead(uid, partnerId).catch(function () {});
    }).catch(function () { read[key] = false; if (!overtaken(read)) showToast(COULD_NOT_LOAD); }).then(landed);
  }, [uid, partnerId, returns]); // eslint-disable-line react-hooks/exhaustive-deps -- keyed on which chat is open; the helpers are rebuilt every render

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
  /* Of the messages that are stored: one that failed to send may stand above a gap, and must not hide it. */
  const oldest = function (chat) {
    const times = (chat || []).filter(function (m) { return m._dbId != null; }).map(function (m) { return m.ts; });
    return times.length ? Math.min.apply(null, times) : null;
  };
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
    let joined = false;
    channel.subscribe(function (status) {
      if (status !== "SUBSCRIBED") return;
      if (joined) readAgain();
      joined = true;
    });
    return function () { supabase.removeChannel(channel); };
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps -- once per sign-in; what changes later is read from `now`

  return { crewMsgMore, dmMore, msgPaging, loadMoreCrewMsgs, loadMoreDMs, dmThreadsLoaded, dmThreadsUnavailable, crewUnreadUnavailable };
}
