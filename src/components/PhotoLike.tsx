import { useState } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import { usePhotoLikes, setPhotoLike } from "../../lib/db";

export interface PhotoLikeProps {
  /** The climb the photo is on; a like is kept under the climb and the photo's address (0686). */
  routeId: string;
  /** The photo showing. */
  url: string;
  /** Every photo the viewer can swipe to, so one read answers for all of them. */
  urls: ReadonlyArray<string>;
  /** The signed-in account; without it there is no Like to tap, only the count. */
  userId?: string | null;
}

/**
 * Like under a photo, and how many climbers like it. The like is a stored row, seen by everyone as a count and
 * by nobody as a name. A photo that is only on this device (a blob: address) has nothing to keep a like on, so
 * nothing is drawn; nor is it when the count cannot be read, because "Like" would then be a guess about you.
 */
export default function PhotoLike({ routeId, url, urls, userId }: PhotoLikeProps) {
  const q = usePhotoLikes(routeId, urls, userId);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!/^https:/.test(url || "") || !q.data) return null;
  const cur = q.data[url] || { likes: 0, mine: false };
  const tap = () => {
    if (busy) return;
    setBusy(true); setErr(null);
    setPhotoLike(userId, routeId, url, !cur.mine).catch(() => setErr(url)).finally(() => setBusy(false));
  };
  const count = cur.likes + (cur.likes === 1 ? " like" : " likes");
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
    {userId ? <button type="button" onClick={tap} aria-pressed={cur.mine} aria-label={cur.mine ? "Liked. Tap to take your like back" : "Like this photo"} style={{ minHeight: 44, padding: 0, background: "none", border: "none", fontSize: 13, fontWeight: 700, color: cur.mine ? C.blue : C.textMuted, cursor: "pointer" }}>{cur.mine ? "Liked" : "Like"}</button> : null}
    {cur.likes ? <span style={{ fontSize: 13, color: C.textMuted }}>{count}</span> : null}
    {err === url ? <span role="alert" style={{ fontSize: 12, color: C.red }}>{"Couldn’t save your like — try again."}</span> : null}
  </span>;
}
