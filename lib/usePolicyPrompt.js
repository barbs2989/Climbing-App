// lib/usePolicyPrompt.js — the notice that asks a signed-in climber to accept the CURRENT Terms and Privacy Policy
// (POLICY_VERSION in lib/policy.js). It is fixed at the bottom of every screen and cannot be dismissed, only
// accepted, so it shows for every account each time POLICY_VERSION is bumped.
//
// WHEN IT SHOWS: signed in, the read of what this account accepted has answered without an error, and the answer
// is not the current version. Never while that read is in flight (it would flash a legal notice at somebody who
// has already accepted), and never on a failed read (we do not know).
//
// Moved out of App (ClimbMatch.jsx) on 2026-12-26, the sixth piece of App's state to get its own file; the code is
// the same. The guards still read it as App's text (MOVED in scripts/lib/guard-sources.mjs), which is why this
// file has exactly one `export default function` and every import on one line.
import { useEffect, useState } from "react";
import { useMyPolicyAcceptance, acceptCurrentPolicy } from "./db";
import { POLICY_VERSION } from "./policy";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   save: (o: { send: () => Promise<unknown>, couldnt: string, done?: () => void, undo?: () => void }) => Promise<unknown>,
 *   setLegal: (page: string | null) => void,
 * }} o  setLegal opens (or, with null, closes) one of the legal pages; "Read Terms" on the notice opens one.
 */
export default function usePolicyPrompt(o) {
  const { uid, save, setLegal } = o;

  /* `data === undefined` is loading; `null` is a profile row that genuinely carries nothing. */
  const policyQ = useMyPolicyAcceptance(uid);
  /* true while the acceptance is being saved */
  const [policyBusy, setPolicyBusy] = useState(false);
  /* the version accepted in THIS visit, so the notice goes the moment the write lands, not when the re-read does */
  const [policyDoneV, setPolicyDoneV] = useState(/** @type {string | null} */ (null));

  /* the version this account accepted before, if any: the notice words itself differently for a first acceptance */
  const acceptedVersion = policyQ && policyQ.data ? policyQ.data.terms_accepted_version : undefined;
  const needsPolicy = !!uid && !policyQ.isLoading && !policyQ.error && acceptedVersion !== POLICY_VERSION && policyDoneV !== POLICY_VERSION;

  const acceptPolicy = function () {
    setPolicyBusy(true);
    save({
      send: () => acceptCurrentPolicy(uid, POLICY_VERSION),
      couldnt: "record that",
      done: function () {
        /* Accepting finishes the job, so it closes what the notice opened: the Terms or Privacy page read from
           "Read Terms" used to stay on screen under the toast. */
        setPolicyDoneV(POLICY_VERSION);
        setLegal(null);
        policyQ.refetch && policyQ.refetch();
      },
    }).finally(function () { setPolicyBusy(false); });
  };

  /* THE NOTICE MUST NOT COVER THE PAGE. It is fixed at the bottom, so without this the last ~200px of every screen
     is unreachable for as long as it is up (measured at 390x844: 39 controls across six tabs;
     scripts/oneoff/probe-policy-notice-covers-content.mjs). The notice reports its own height (the buttons wrap and
     the copy has two wordings, so it is not a constant), and that height goes on <html>: #appscroll reserves it
     (check:bottom-panels), and ONE rule in index.html ends every popup at the notice's top edge, because a popup
     is its own fixed layer and the notice used to sit on its Send button (2026-11-23). */
  const [policyH, setPolicyH] = useState(0);
  useEffect(function () {
    const r = document.documentElement;
    if (needsPolicy && policyH) {
      r.style.setProperty("--cm-policy-h", policyH + "px");
      r.setAttribute("data-policy-notice", "");
    } else {
      r.style.removeProperty("--cm-policy-h");
      r.removeAttribute("data-policy-notice");
    }
  }, [needsPolicy, policyH]);

  /* policyH goes back to App too: the phone's tab bar sits that far above the bottom while the notice is up. */
  return { needsPolicy, acceptedVersion, policyBusy, acceptPolicy, policyH, setPolicyH };
}
