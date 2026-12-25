import { C, relTime } from "../../ClimbMatchCore.jsx";
import { alertTime } from "../../lib/alertState.js";

export interface NotifWhenProps {
  /** When it happened: milliseconds or an ISO moment. Nothing is drawn without one (a reminder has no such moment). */
  ts?: number | string | null;
}

/** How long ago a notification happened ("5m", "3h", "yesterday", "Oct 2"), at the right of its row in every list. */
export default function NotifWhen({ ts }: NotifWhenProps) {
  const label = relTime(alertTime(ts));
  return label ? <span style={{ flexShrink: 0, fontSize: 12, fontWeight: 400, color: C.textMuted, whiteSpace: "nowrap" }}>{label}</span> : null;
}
