import { C } from "../../ClimbMatchCore.jsx";

export interface NewTagProps {
  /** Whether the row is new; nothing is drawn when it is not. */
  on: boolean;
}

/** The word NEW at the start of a notification or request that has not been shown before (`lib/newAlerts.js`). */
export default function NewTag({ on }: NewTagProps) {
  return on ? <span style={{ color: C.blue, fontWeight: 800, fontSize: 11, letterSpacing: 0.4, marginRight: 8 }}>NEW</span> : null;
}
