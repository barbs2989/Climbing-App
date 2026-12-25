import type { CSSProperties, ReactNode } from "react";
import type { C as Palette } from "../../ClimbMatchCore.jsx";
import EmptyState from "./EmptyState.tsx";
import LoadingRows from "./LoadingRows.tsx";

export interface ListStateProps {
  /** The dark-theme palette the caller renders with (core's `C`); passed in so `lib/` files that must not import core can use it. */
  C: typeof Palette;
  /** The first read is still in flight and there is nothing to show yet. */
  loading: boolean;
  /** "Loading friends…" — what is loading. */
  loadingLabel: string;
  /** Placeholder rows under it (default 2). */
  rows?: number;
  /** The read failed and there is nothing to show. Never fold this into `empty`: an outage is not an empty account. */
  failed: boolean;
  /** The sentence for that, saying what could not load. A string is the amber line; an element is drawn as it is. */
  whenFailed: ReactNode;
  /** Draws "Try again" under the sentence. */
  onRetry?: () => void;
  /** The look of that button, where the screen's others differ. */
  retryStyle?: CSSProperties;
  /** The read answered, and there is nothing in it. */
  empty: boolean;
  /** The sentence for that. A string is the shared empty mark; an element is drawn as it is. */
  whenEmpty: ReactNode;
  /** Layout only (margin, padding) for the loading rows, and for the failed sentence — never the look. */
  style?: CSSProperties;
  failedStyle?: CSSProperties;
  /** The list. A function, so it is only built once there is something in it. */
  children: () => ReactNode;
}

/**
 * The one place a list decides what it is showing: still loading, could not load, nothing here, or the list
 * (cleanup item 14). Every one of the four is a required prop, so a screen cannot forget one: "Your contributions"
 * said "nothing yet" over a failed read because its author had to remember. A failure wins over the rest.
 */
export default function ListState({ C, loading, loadingLabel, rows, failed, whenFailed, onRetry, retryStyle, empty, whenEmpty, style, failedStyle, children }: ListStateProps) {
  if (failed) {
    const line = typeof whenFailed === "string" ? <div style={{ fontSize: 12.5, color: C.amber, lineHeight: 1.5, ...failedStyle }}>{whenFailed}</div> : whenFailed;
    if (!onRetry) return <>{line}</>;
    return <div>{line}<button onClick={onRetry} style={retryStyle || { marginTop: 9, background: C.surface, color: C.blue, border: "1px solid " + C.border, borderRadius: 8, padding: "8px 12px", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>Try again</button></div>;
  }
  if (loading) return <LoadingRows C={C} label={loadingLabel} rows={rows} style={style} />;
  if (empty) return typeof whenEmpty === "string" ? <EmptyState C={C}>{whenEmpty}</EmptyState> : <>{whenEmpty}</>;
  return <>{children()}</>;
}
