// lib/useUnsentTopos.js — sends the topo photos kept on this device (lib/unsentTopos.js): when the account loads,
// when the signal returns, when the app is opened again, and once a minute while any wait.
import { useEffect, useRef } from "react";
import { listUnsentTopos, sendKeptTopo, topoStillKept } from "./unsentTopos.js";

/** @param {{ uid: string | null | undefined, showToast: (t: string, ms?: number) => void }} o */
export function useUnsentTopos(o) {
  const now = useRef(o);
  useEffect(() => { now.current = o; });
  const uid = o.uid;
  useEffect(() => {
    if (!uid) return undefined;
    let stopped = false, running = false;
    const flush = async () => {
      if (running || stopped || navigator.onLine === false) return;
      running = true;
      let sent = 0;
      try {
        for (const r of await listUnsentTopos(uid)) {
          if (stopped) break;
          try { await sendKeptTopo(r); sent++; } catch (e) {
            if (topoStillKept(e)) break; /* still no way through (no signal, or the sign-in ran out): it and the rest wait for the next try */
            if (!stopped) now.current.showToast("A topo photo kept on this device couldn’t be added to its climb. Add it again from the climb’s Photos tab.", 6000);
          }
        }
      } finally { running = false; }
      if (sent && !stopped) now.current.showToast(sent === 1 ? "A topo photo kept on this device is now on its climb" : sent + " topo photos kept on this device are now on their climbs");
    };
    const seen = () => { if (document.visibilityState === "visible") flush(); };
    flush();
    const every = setInterval(flush, 60000);
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", seen);
    return () => { stopped = true; clearInterval(every); window.removeEventListener("online", flush); document.removeEventListener("visibilitychange", seen); };
  }, [uid]);
}
