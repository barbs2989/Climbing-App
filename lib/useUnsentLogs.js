// lib/useUnsentLogs.js — puts the logs kept on this device (lib/unsentLogs.js) back in the logbook when the account
// loads, and sends them: at once, when the signal returns, when the app is opened again, and once a minute while any wait.
import { useEffect, useRef } from "react";
import { listUnsent } from "./unsentLogs.js";

/**
 * @param {{ uid: string | null | undefined,
 *   busy: boolean,
 *   adopt: (rows: import("./unsentLogs.js").UnsentLog[]) => void,
 *   send: (row: import("./unsentLogs.js").UnsentLog) => Promise<string | null>,
 *   showToast: (t: string, ms?: number) => void }} o  busy: the log form is open; it sends its own log, and an older
 *   copy sent from here could land after it.
 */
export function useUnsentLogs(o) {
  const now = useRef(o);
  useEffect(() => { now.current = o; });
  const uid = o.uid;
  useEffect(() => {
    if (!uid) return undefined;
    let stopped = false, running = false;
    const flush = async () => {
      if (running || stopped || now.current.busy || navigator.onLine === false) return;
      running = true;
      let sent = 0;
      try {
        for (const r of await listUnsent(uid)) {
          if (stopped || now.current.busy) break;
          if (r.refused) continue;
          if (await now.current.send(r)) sent++;
          else break; /* still no way through: the rest wait for the next try */
        }
      } finally { running = false; }
      if (sent && !stopped) now.current.showToast(sent === 1 ? "A log kept on this device is now saved to your account" : sent + " logs kept on this device are now saved to your account");
    };
    const seen = () => { if (document.visibilityState === "visible") flush(); };
    listUnsent(uid).then((rows) => { if (stopped) return; if (rows.length) now.current.adopt(rows); flush(); });
    const every = setInterval(flush, 60000);
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", seen);
    return () => { stopped = true; clearInterval(every); window.removeEventListener("online", flush); document.removeEventListener("visibilitychange", seen); };
  }, [uid]);
}
