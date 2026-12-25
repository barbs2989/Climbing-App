// The owner's queue for data requests (0685): the reading half of Settings -> Your data.
//
// The Privacy Policy and Settings say these are answered by a person, and until 2026-12-25 no screen, count or
// email ever showed one to anybody. They wait on the Review desk now (review.html#datarequests), counted
// beside the section's tab. data_request_queue() refuses a non-admin by itself, so the desk's gate is cosmetic.
import { useState } from "react";
import { useDataRequestQueue, setDataRequestStatus } from "./db";
import { C } from "../ClimbMatchCore";
import LoadingRows from "../src/components/LoadingRows.tsx";
import { safeHref } from "./safeUrl.js";

const KINDS = { export: "A copy of their data", access: "To see their data", delete: "To delete their data", correction: "A correction", optout: "To opt out of a use of their data", other: "Something else" };
// A month is the shortest deadline the privacy laws set for an answer, so three weeks is when it turns red.
const waited = (iso) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return { text: d < 1 ? "asked today" : d === 1 ? "waiting 1 day" : "waiting " + d + " days", late: d >= 21 };
};

export function DataRequestQueue({ notify }) {
  const { data, isLoading, error } = useDataRequestQueue(true, "open");
  const [busy, setBusy] = useState(null);
  if (isLoading) return <LoadingRows C={C} label="Loading data requests…" style={{ padding: "12px 2px" }} />;
  if (error) return <div style={{ fontSize: 12.5, color: C.red, padding: "12px 2px" }}>{"Couldn't load data requests — " + ((error && error.message) || "try again") + ". Do not read this as 'no requests'."}</div>;
  if (!data || !data.length) return <div style={{ fontSize: 12.5, color: C.textMuted, padding: "12px 2px" }}>No open data requests.</div>;
  const close = (r) => {
    setBusy(r.id);
    setDataRequestStatus(r.id, "done")
      .then(() => notify && notify("Marked as answered."))
      .catch((e) => notify && notify("That didn't work — " + ((e && e.message) || "try again")))
      .finally(() => setBusy(null));
  };
  return <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    {data.map((r) => {
      const w = waited(r.created_at);
      const mail = r.reply_to ? "mailto:" + encodeURIComponent(r.reply_to) + "?subject=" + encodeURIComponent("Your ClimbMatch data request") : null;
      return <div key={r.id} style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: "12px 12px" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{KINDS[r.kind] || r.kind}</span>
          <span style={{ fontSize: 11.5, color: w.late ? C.red : C.textMuted, fontWeight: w.late ? 700 : 400, marginLeft: "auto" }}>{w.text}</span>
        </div>
        {r.note ? <div style={{ fontSize: 12.5, color: C.textSub, marginTop: 6, lineHeight: 1.45, whiteSpace: "pre-wrap" }}>{r.note}</div> : null}
        <div style={{ fontSize: 12, color: C.textMuted, marginTop: 6 }}>{"From " + (r.requester_name || "a climber") + (r.reply_to ? " · " + r.reply_to : " · no email on the account")}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 9, flexWrap: "wrap" }}>
          {mail ? <a href={safeHref(mail)} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid " + C.blueDim, background: C.blueBg, color: C.onSolid, fontSize: 12.5, fontWeight: 700, textDecoration: "none" }}>Reply by email</a> : null}
          <button disabled={busy === r.id} onClick={() => close(r)} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid " + C.border, background: C.surface, color: C.textSub, fontSize: 12.5, fontWeight: 600, cursor: busy === r.id ? "default" : "pointer" }}>{busy === r.id ? "Working…" : "Mark as answered"}</button>
        </div>
      </div>;
    })}
  </div>;
}
