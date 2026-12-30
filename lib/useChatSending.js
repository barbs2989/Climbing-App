// lib/useChatSending.js — sending a message, a photo or a video, to one climber (`sendMsg`) or to a crew
// (`sendCrewMsg`).
//
// The message is put in the thread on screen at once and then sent. If the send fails the message STAYS on screen (it
// is what the climber typed) and the toast says it was not saved, or gives the database's own reason when it refused
// it: a block, a limit, a video that is too large. A climber or crew with no database id keeps the message in this
// tab only.
//
// `text` is the words, or, with `opts.image` / `opts.video`, the picture's or video's address; `opts.alt` is then the
// caption, and `opts.file` the video to upload.
//
// This file holds no state: the threads live in App, which hands in their setters. Moved out of App (ClimbMatch.jsx)
// on 2026-12-26; the code is the same. The guards still read it as App's text (MOVED in
// scripts/lib/guard-sources.mjs), which is why this file has exactly one `export default function` and every import
// on one line.
import { sendCrewMessage, sendDirectMessage, uploadChatVideo } from "./db";
import { isUid as isDbId } from "./isUid.js";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   crews: any[],
 *   setMsgs: (fn: (threads: Record<string, any[]>) => Record<string, any[]>) => void,
 *   setCrewMsgs: (fn: (threads: Record<string, any[]>) => Record<string, any[]>) => void,
 *   maybeAskPush: () => void,
 *   save: (o: { send: () => Promise<any>, couldnt: string, say?: (e: any) => string | null }) => Promise<unknown>,
 * }} o  setMsgs: threads by climber id. setCrewMsgs: threads by crew id (the crew's id on screen, not its row's).
 */
export default function useChatSending(o) {
  const { uid, crews, setMsgs, setCrewMsgs, maybeAskPush, save } = o;

  /* The database's own sentence about why it refused a message, or null when the failure is not a refusal. */
  const chatSendRefusal = e => {
    const m = e && e.message ? String(e.message) : "";
    if (e && e.code === "P0001" && m) return (m.charAt(0).toUpperCase() + m.slice(1)).replace(/([^.!?])$/, "$1.") + " It wasn’t sent.";
    if (/^(That video|Sign in to send)/.test(m)) return m;
    if (e && (e.statusCode === "413" || e.status === 413 || /exceeded the maximum allowed size/i.test(m))) return "That video is too large to send — videos can be up to 50 MB.";
    return null;
  };
  const _msgFailed = e => chatSendRefusal(e) || "Couldn’t send that message — it’s on your screen but not saved. Try again.";

  const sendCrewMsg = (cid, text, opts) => {
    maybeAskPush();
    const isImage = !!(opts && opts.image);
    const isVideo = !!(opts && opts.video && opts.file);
    if (!isImage && !isVideo && !text.trim()) return;
    const crew = crews.find(c => c.id === cid);
    if (!crew) return;
    const _imgAlt = (isImage || isVideo) ? String((opts && opts.alt) || "").trim().slice(0, 300) : "";
    const myMsg = isVideo ? { from: "me", name: "You", video: text, text: _imgAlt || undefined, ts: Date.now() } : isImage ? { from: "me", name: "You", image: text, text: _imgAlt || undefined, ts: Date.now() } : { from: "me", name: "You", text, ts: Date.now() };
    setCrewMsgs(m => ({ ...m, [cid]: [...(m[cid] || []), myMsg] }));
    /* A VIDEO is uploaded to the private chat-videos bucket first (0539), then the row names it; a refused row takes
       the file down again (sendCrewMessage). */
    if (isVideo) {
      if (uid && isDbId(crew._dbId)) { save({ send: () => uploadChatVideo(opts.file).then(path => sendCrewMessage(crew._dbId, uid, _imgAlt, null, path)), couldnt: "send that video", say: e => chatSendRefusal(e) || "Couldn’t send that video — it’s on your screen but not saved. Try again." }); }
      return;
    }
    if (uid && isDbId(crew._dbId)) { save({ send: () => sendCrewMessage(crew._dbId, uid, isImage ? _imgAlt : text, isImage ? text : null), couldnt: "send that message", say: _msgFailed }); }
  };

  const sendMsg = (pid, text, opts) => {
    maybeAskPush();
    const isImage = !!(opts && opts.image);
    const isVideo = !!(opts && opts.video && opts.file);
    if (!isImage && !isVideo && !text.trim()) return;
    const _imgAlt = (isImage || isVideo) ? String((opts && opts.alt) || "").trim().slice(0, 300) : "";
    const myMsg = isVideo ? { from: "me", video: text, text: _imgAlt || undefined, ts: Date.now() } : isImage ? { from: "me", image: text, text: _imgAlt || undefined, ts: Date.now() } : { from: "me", text, ts: Date.now() };
    setMsgs(m => ({ ...m, [pid]: [...(m[pid] || []), myMsg] }));
    if (isVideo) {
      if (uid && isDbId(pid)) { save({ send: () => uploadChatVideo(opts.file).then(path => sendDirectMessage(pid, uid, _imgAlt, null, path)), couldnt: "send that video", say: e => chatSendRefusal(e) || "Couldn’t send that video — it’s on your screen but not saved. Try again." }); }
      return;
    }
    if (uid && isDbId(pid)) { save({ send: () => sendDirectMessage(pid, uid, isImage ? _imgAlt : text, isImage ? text : null), couldnt: "send that message", say: _msgFailed }); }
  };

  return { sendMsg, sendCrewMsg };
}
