// "Verify your email" on the Profile tab: email a code, type it in, get the ✓ (0306).
//
// Why a code: sign-up runs with autoconfirm on, so an account's email is "confirmed" the moment it
// exists and proves nothing. The ✓ other climbers see now needs a session that came from the inbox --
// this code, or the sign-in link in the same email -- and verify_my_email() checks that server-side.
//
// Inline, not an overlay: the open/closed state lives here, so App holds no modal flag. `nudge` is a
// counter App bumps when "Verify" is tapped elsewhere (the Home checklist, the trust card); each bump
// opens the panel and scrolls it into view.
import { tx } from "./tapWords.js";
import { useEffect, useRef, useState } from "react";
import { C } from "../ClimbMatchCore.jsx";
import { sendEmailCode, confirmEmailCode } from "./auth";
import { verifyMyEmail } from "./db";
import { CAPTCHA_ON, Turnstile } from "./captcha.jsx";
import Chevron from "../src/components/Chevron.tsx";

// What the send call's failure means to the climber. Supabase's built-in mailer delivers only to the
// project's own team until a mail provider (SMTP) is connected, and refuses everyone else -- say that
// plainly rather than "try again", which would never work.
function sendError(error) {
  const msg = String((error && (error.code || error.message)) || "").toLowerCase();
  if ((error && error.status === 429) || msg.includes("rate_limit") || msg.includes("rate limit"))
    return "Too many codes requested. Wait a while, then try again.";
  if (msg.includes("not_authorized") || msg.includes("not authorized") || msg.includes("smtp"))
    return "We can’t email codes to this address yet — email sending is still being set up.";
  return "Couldn’t send the code — try again shortly.";
}

export default function VerifyEmailPanel({ email, nudge, onVerified }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [captchaRound, setCaptchaRound] = useState(0);
  const [nudged, setNudged] = useState(false);
  const box = useRef(null);
  // A nudge lands on the Profile tab, whose rows above this one settle after first paint, so one
  // scroll fell short: re-check for two seconds, stopping the moment the climber scrolls (the same
  // rule the profile editor uses for its Home rows). `nudged` outlines the panel and says why.
  useEffect(() => {
    if (!nudge) return;
    setOpen(true); setNudged(true);
    let n = 0, mine = false;
    const stop = () => { mine = true; };
    window.addEventListener("wheel", stop, { passive: true }); window.addEventListener("touchstart", stop, { passive: true });
    const go = () => { n++; const el = box.current; if (!el || mine || !el.scrollIntoView) return; const r = el.getBoundingClientRect(); if (r.top < 60 || r.bottom > window.innerHeight) el.scrollIntoView({ block: "center" }); };
    go();
    const t = setInterval(() => { go(); if (n >= 10) clearInterval(t); }, 200);
    return () => { clearInterval(t); window.removeEventListener("wheel", stop); window.removeEventListener("touchstart", stop); };
  }, [nudge]);
  if (!email) return null;

  const send = async () => {
    if (busy) return;
    if (CAPTCHA_ON && !captcha) { setErr("Complete the security check first."); return; }
    setBusy(true); setErr("");
    const { error } = await sendEmailCode(email, CAPTCHA_ON ? captcha : undefined);
    setBusy(false); setCaptcha(""); setCaptchaRound((n) => n + 1);
    if (error) { setErr(sendError(error)); return; }
    setSent(true); setCode("");
  };
  const confirm = async () => {
    const c = code.replace(/\s+/g, "");
    if (busy || !/^\d{6,10}$/.test(c)) { setErr("Enter the code from the email."); return; }
    setBusy(true); setErr("");
    const { error } = await confirmEmailCode(email, c);
    if (error) { setBusy(false); setErr("That code didn’t work. Check it, or send a new one."); return; }
    try { await verifyMyEmail(); } catch (e) { setBusy(false); setErr(tx("Your code worked, but saving the ✓ failed — tap Verify again.")); return; }
    setBusy(false); setOpen(false); setSent(false); setCode("");
    onVerified && onVerified();
  };

  const btn = { padding: "8px 16px", borderRadius: 8, border: "none", background: C.blue, color: C.onSolid, fontSize: 13, fontWeight: 700, cursor: busy ? "default" : "pointer", opacity: busy ? 0.6 : 1 };
  const link = { background: "transparent", border: "none", color: C.textSub, fontSize: 12, fontWeight: 600, cursor: "pointer", padding: "8px 0", textDecoration: "underline" };
  return (<div ref={box} style={{ ...(nudged && open ? { background: C.blueBg, border: "1.5px solid " + C.blue, borderRadius: 12, padding: 16 } : { borderBottom: "1px solid " + C.borderLight, padding: "12px 0 16px" }), marginBottom: 16 }}>
    {!open ? <button onClick={() => setOpen(true)} aria-label="Verify your email" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", background: "transparent", border: "none", color: C.text, cursor: "pointer", padding: 0, textAlign: "left" }}>
      <span><span style={{ display: "block", fontSize: 14, fontWeight: 700 }}>Verify your email</span><span style={{ display: "block", fontSize: 12, color: C.textMuted, marginTop: 2 }}>Get the ✓ other climbers see — we email you a code.</span></span>
      <span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={16} color={C.textMuted}/></span>
    </button> : <div>
      {nudged ? <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase", color: C.label, marginBottom: 3 }}>Finish setting up</div> : null}
      <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 4 }}>Verify your email</div>
      {nudged ? <div style={{ fontSize: 13, color: C.textSub, marginBottom: 8, lineHeight: 1.45 }}>Other climbers see a ✓ on your profile, so they know a working email is behind the account.</div> : null}
      {!sent ? <div>
        <div style={{ fontSize: 13, color: C.textSub, marginBottom: 12 }}>We’ll email a one-time code to <b>{email}</b>.</div>
        {CAPTCHA_ON && <Turnstile resetKey={"verify:" + captchaRound} onToken={(t) => { setCaptcha(t); if (t) setErr(""); }} onError={setErr} />}
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <button onClick={send} disabled={busy} style={btn}>{busy ? "Sending…" : "Email me a code"}</button>
          <button onClick={() => { setOpen(false); setErr(""); }} style={link}>Not now</button>
        </div>
      </div> : <div>
        <div style={{ fontSize: 13, color: C.textSub, marginBottom: 12 }}>Enter the code we sent to <b>{email}</b>{tx(", or tap the link in that email on this device.")}</div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <input aria-label="Code from the email" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") confirm(); }} inputMode="numeric" autoComplete="one-time-code" maxLength={12} placeholder="123456" style={{ width: 130, padding: "9px 12px", borderRadius: 8, border: "1px solid " + C.field, background: C.bg, color: C.text, fontSize: 16, letterSpacing: 2 }} />
          <button onClick={confirm} disabled={busy} style={btn}>{busy ? "Checking…" : "Verify"}</button>
        </div>
        <div style={{ display: "flex", gap: 16, marginTop: 8 }}>
          <button onClick={() => { setSent(false); setErr(""); }} style={link}>Send a new code</button>
          <button onClick={() => { setOpen(false); setSent(false); setErr(""); }} style={link}>Cancel</button>
        </div>
      </div>}
      {err ? <div role="alert" style={{ fontSize: 12, color: C.amber, marginTop: 8 }}>{err}</div> : null}
    </div>}
  </div>);
}
