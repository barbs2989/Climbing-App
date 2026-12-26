export interface SaveMarkProps {
  /** The climb is saved: the mark is filled. */
  saved: boolean;
  /** The tap that saved it was just now: the mark is drawn in, once. */
  draw: boolean;
  size?: number;
}

/**
 * The Save button's bookmark on a route page (owner 2026-12-26, the "alive and interactive" mock-ups: "do rest").
 * An outline until the climb is saved, filled once it is, and on the tap that saves it the outline is drawn round and
 * then filled (`cm-mark`, .3s). The same shape and stroke as ActionIcon's bookmark; it takes the button's colour.
 */
export default function SaveMark({ saved, draw, size = 17 }: SaveMarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" focusable="false" data-save-mark={saved ? (draw ? "drawn" : "saved") : "open"} style={{ flexShrink: 0 }}>
      <path d="M6 3h12v18l-6-4.5L6 21z" pathLength={60} fill={saved ? "currentColor" : "none"} strokeDasharray={saved && draw ? 60 : undefined} style={saved && draw ? { animation: "cm-mark .3s ease-out" } : undefined} />
    </svg>
  );
}
