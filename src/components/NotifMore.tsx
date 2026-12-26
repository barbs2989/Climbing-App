import { C } from "../../ClimbMatchCore.jsx";
import { TYPE, RADIUS } from "../../lib/scale.js";

export interface NotifMoreProps {
  /** What the notification is, in a word or two ("Reply", "Crew invite"). */
  kind: string;
  /** The rest of the sentence, or the message in full; nothing is drawn without it. */
  more?: string;
  /** The group or place it belongs to, when the row carries one. */
  sub?: string;
  /** The words on the button that goes there; no button without them. */
  openLabel?: string | null;
  onOpen?: () => void;
  onArchive?: () => void;
  onClear?: () => void;
  /** Left inset in px, so the text lines up under the row's own. */
  inset?: number;
}

/**
 * What a notification unfolds to when it is tapped (owner note, 2026-12-26: "click on a notification to read more
 * about what it is and the message"): what it is, the rest of its text in full, and the buttons that act on it. The
 * bell, Home and the website's panel all draw this under the row, so one notification reads the same in each.
 */
export default function NotifMore({ kind, more, sub, openLabel, onOpen, onArchive, onClear, inset = 12 }: NotifMoreProps) {
  const QUIET = { minHeight: 36, padding: "8px 12px", borderRadius: RADIUS.md, border: "1px solid " + C.border, background: "transparent", fontSize: TYPE.md, fontWeight: 700, cursor: "pointer" } as const;
  return (
    <div data-cm-notif-more="" style={{ padding: "0 12px 12px " + inset + "px" }}>
      <div style={{ fontSize: TYPE.sm, color: C.textMuted, fontWeight: 700, overflowWrap: "anywhere" }}>{sub ? kind + " · " + sub : kind}</div>
      {more ? <div style={{ marginTop: 4, fontSize: TYPE.md, color: C.text, lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{more}</div> : null}
      {openLabel || onArchive || onClear ? <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        {openLabel && onOpen ? <button type="button" onClick={onOpen} style={{ ...QUIET, border: "1px solid " + C.brand, color: C.brand }}>{openLabel + " ›"}</button> : null}
        {onArchive ? <button type="button" onClick={onArchive} style={{ ...QUIET, color: C.text }}>Archive</button> : null}
        {onClear ? <button type="button" onClick={onClear} style={{ ...QUIET, background: C.card, color: C.red }}>Clear</button> : null}
      </div> : null}
    </div>
  );
}
