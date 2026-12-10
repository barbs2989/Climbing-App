// Phase 2 — login / signup modal over Supabase Auth (lib/auth.js).
// Self-contained (own styles, no dependency on the C palette) so it can't regress the app.
// Email pre-fills from the last sign-in; the session persists, so this appears only when signed
// out -- with one exception: `recovery` opens it over a signed-in session, because a reset link
// authenticates you before you have chosen the new password. Password is never stored.
import { useRef, useState } from "react";
import { usePaneTop } from "./usePaneTop.js";
import { createPortal } from "react-dom";
import { signIn, signUp, rememberEmail, recallEmail, requestPasswordReset, updatePassword, useOAuthProviders, signInWithGoogle, signInWithApple } from "./auth";

// Must match the project's Auth setting `password_min_length` (raised 6 -> 8 on
// 2026-09-23). The server is what enforces it; this only gives a clear message before
// the round trip. Signing IN is deliberately not checked -- an account created under
// the old 6-character minimum must still be able to sign in.
const MIN_PASSWORD = 8;
import { POLICY_VERSION } from "./policy";
import { POP_CLOSE } from "./popupChrome.js";
import { TEXT_TAP, TEXT_TAP_INLINE } from "./buttonStyles.js";
import { CAPTCHA_ON, Turnstile } from "./captcha.jsx";
import BrandMark from "../src/components/BrandMark.tsx";
import { TOPO } from "./ScreenHero";

// The sign-in screen wears the contour texture at the one size every header and the splash use, so the hand-over does not jump.
const TOPO_GATE = TOPO;

const c = { bg: "#12110f", card: "#1a1916", border: "#514a41", field: "#776e62", text: "#f1ede6", sub: "#a69d90", blue: "#62aee8", brand: "#ff8a3d", red: "#f85149", green: "#3fb950" };
const provBtn = { width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: 12, minHeight: 46, borderRadius: 11, border: "1px solid " + c.border, fontSize: 15, fontWeight: 600, cursor: "pointer" };
// A provider the project has not switched on yet ("coming soon") is drawn DARK and outlined: as two
// white slabs at 60% opacity they were the brightest thing on the sign-in screen and read as broken.
// Live, each keeps its own white brand button. Both stay the same shape, for guideline 4.8's equal prominence.
const provSoon = { background: "transparent", color: c.sub, border: "1px solid " + c.border };
const hint = { color: c.sub, fontSize: 12, marginTop: -6, marginBottom: 10 };
const field = { width: "100%", boxSizing: "border-box", background: "#12110f", border: "1px solid " + c.field, borderRadius: 12, padding: "11px 13px", color: c.text, fontSize: 15, marginBottom: 10, outline: "none" };

// "Did you mean …@gmail.com?" -- the common misspellings of the big mail domains, and a .con/.cmo ending.
// Create account asks for the email twice for a reason (below); this catches the typo typed twice.
const DOMAIN_FIX = { "gmial.com": "gmail.com", "gmal.com": "gmail.com", "gnail.com": "gmail.com", "gmaill.com": "gmail.com", "gamil.com": "gmail.com", "gmail.co": "gmail.com", "gmai.com": "gmail.com", "hotmial.com": "hotmail.com", "hotmal.com": "hotmail.com", "hotmail.co": "hotmail.com", "yaho.com": "yahoo.com", "yahooo.com": "yahoo.com", "yahoo.co": "yahoo.com", "outlok.com": "outlook.com", "outlook.co": "outlook.com", "iclod.com": "icloud.com", "icloud.co": "icloud.com", "icoud.com": "icloud.com" };
export function emailTypo(e) {
  const m = /^([^@\s]+)@([^@\s]+)$/.exec(String(e || "").trim().toLowerCase());
  if (!m) return "";
  let d = DOMAIN_FIX[m[2]] || "";
  if (!d && /\.(con|cmo|ocm|vom)$/.test(m[2])) d = m[2].replace(/\.(con|cmo|ocm|vom)$/, ".com");
  return d && d !== m[2] ? m[1] + "@" + d : "";
}

const TITLE = { in: "Welcome back", up: "Create your account", forgot: "Reset your password", reset: "Choose a new password" };
const BLURB = {
  in: "Sign in — you'll stay logged in on this device.",
  up: "Find climbing partners, log your climbs and share conditions.",
  forgot: "We'll email you a link that opens ClimbMatch and lets you set a new password.",
  reset: "You opened a reset link, so you're signed in — pick a new password now and it will be the one that works next time.",
};
const ACTION = { in: "Sign in", up: "Create account", forgot: "Email me a reset link", reset: "Save new password" };

// The Terms open with "By creating an account or using ClimbMatch you agree to these Terms",
// and until now this screen -- the real one -- never mentioned them. The DEMO LoginScreen in
// ClimbMatchCore.jsx did, which is the wrong way round: the fake door carried the notice and
// the real one did not. `onLegal` is what lets the host show them; when it is absent (the
// `recovery` modal, where you are already a user mid-password-reset) nothing renders, so this
// cannot break a call site that does not pass it.
// `onGuest` (LOGIN_FIRST, ClimbMatch.jsx) adds "View as guest": the sign-in screen is the first
// thing a visitor meets, and browsing the app without an account stays one tap away.
// `arrival` ("climb" | "list") names what a shared link the visitor came in on will open.
export default function LoginScreen({ onClose, onAuthed, recovery, onRecovered, onLegal, onGuest, arrival }) {
  const [mode, setMode] = useState(recovery ? "reset" : (recallEmail() ? "in" : "up")); // a NEW visitor lands on Create account (owner, 2026-11-14); a returning one, whose email this device remembers, on Sign in // "in" | "up" | "forgot" | "reset"
  // Sign in, Create account and Forgot password are different screens on ONE pane, switched from its foot: each opens at the top.
  const paneRef = useRef(null); usePaneTop(paneRef, mode);
  // AS THE APP'S FIRST SCREEN (no onClose: the real gate, or LOGIN_FIRST since #2688) the sign-in
  // form fills the screen under a branded header -- the mark, the wordmark and what the app is for --
  // the way Strava, AllTrails and Gora open, instead of a bare modal over a black page. It stays the
  // sign-in screen itself (owner, 2026-10-23: the app opens ON sign-in, with View as guest), so this
  // adds no step in front of it. Opened from inside the app (onClose) it stays the modal it was.
  const gate = !onClose && !recovery;
  const [email, setEmail] = useState(recallEmail());
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  // Create account asks for the EMAIL twice (owner, 2026-10-23): a typo makes an account nobody can
  // sign in to, and with autoconfirm on no mail arrives to catch it. The PASSWORD is asked once since
  // 2026-11-14, with a show/hide eye instead (owner: "make it look professional"): a mistyped password
  // is recovered by "Forgot password?" through the right email, which a mistyped email is not.
  // Paste is allowed in both -- blocking it fails WCAG 3.3.8 and pushes people to weaker passwords.
  const [email2, setEmail2] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [adult, setAdult] = useState(false); // 18+ attestation, create-account only
  // App Review asks that users AGREE to terms with zero tolerance for objectionable content before
  // they can post -- an affirmative box, not a "by continuing" line. Create-account only.
  const [agreed, setAgreed] = useState(false);
  // Turnstile (lib/captcha.jsx). Off until a site key is set, and then asked on the three forms
  // that reach Supabase with a password or an email: sign in, create account, forgot password.
  // A token is spent by ONE attempt, so every attempt ends by asking for a fresh widget.
  const [captcha, setCaptcha] = useState("");
  const [captchaRound, setCaptchaRound] = useState(0);
  const needsCaptcha = CAPTCHA_ON && (mode === "in" || mode === "up" || mode === "forgot");
  const spendCaptcha = () => { setCaptcha(""); setCaptchaRound((n) => n + 1); };
  const captchaMissing = () => { if (needsCaptcha && !captcha) { setErr("Complete the security check first."); return true; } return false; };
  // Asked, not assumed -- see useOAuthProviders. Until the project has Google enabled this is
  // false and the button never renders, so nobody is offered a sign-in that cannot complete.
  const providers = useOAuthProviders();
  const googleOn = !!providers && providers.indexOf("google") >= 0;
  const appleOn = !!providers && providers.indexOf("apple") >= 0;
  // Known to be off (the settings read answered and left it out): the button SAYS "coming soon"
  // on its face, so it never poses as a sign-in that works. Unknown (still loading) says nothing.
  const appleSoon = !!providers && !appleOn, googleSoon = !!providers && !googleOn;
  // NEITHER ON = NEITHER SHOWN (owner, 2026-11-14, reversing "both always render" of 2026-10-23): two
  // "coming soon" buttons were the first thing a new climber saw, above the form that works. Once one
  // provider is switched on BOTH render again, Apple first and equal in size (App Store 4.8), and the
  // other still says "coming soon".
  const providersLive = appleOn || googleOn;
  const sameEmail = email.trim().toLowerCase() === email2.trim().toLowerCase();

  // Deliberately the same message whether or not the address has an account. Saying "no account
  // for that email" turns this box into a membership oracle for anyone who wants to know which
  // climbers are here, and Supabase returns success either way for the same reason.
  const sendReset = async () => {
    if (!email.trim()) { setErr("Enter the email you signed up with."); return; }
    if (captchaMissing()) return;
    setErr(""); setInfo(""); setBusy(true);
    const { error } = await requestPasswordReset(email.trim(), needsCaptcha ? captcha : undefined);
    setBusy(false); if (needsCaptcha) spendCaptcha();
    if (error) { setErr(error.message); return; }
    rememberEmail(email.trim());
    setInfo("If that email has an account, a reset link is on its way. The link opens ClimbMatch and asks for a new password.");
  };

  const saveNewPassword = async () => {
    if (password.length < MIN_PASSWORD) { setErr(`Use at least ${MIN_PASSWORD} characters.`); return; }
    setErr(""); setInfo(""); setBusy(true);
    const { error } = await updatePassword(password);
    setBusy(false);
    if (error) { setErr(error.message); return; }
    // The reset link already signed them in, so there is nothing left to do -- but dropping
    // straight into the app reads as "did that work?". Confirm it, then let them dismiss.
    setPassword(""); setDone(true);
    setInfo("Password updated. This is the one to use next time you sign in.");
  };

  const submit = async () => {
    if (!email.trim() || !password) { setErr("Email and password are required."); return; }
    // The Terms say 18+, and until now nothing asked. An ATTESTATION rather than a date of
    // birth on purpose: a birthdate is a new piece of personal data on every account, and it
    // would not be verified either -- so it collects more and proves the same. Gate the write,
    // not just the checkbox, or the rule is decoration.
    if (mode === "up" && !adult) { setErr("You must be 18 or older to create an account."); return; }
    if (mode === "up" && !agreed) { setErr("Agree to the Terms of Service and Community Guidelines to create an account."); return; }
    if (mode === "up" && !sameEmail) { setErr("The two email addresses don't match."); return; }
    if (mode === "up" && password.length < MIN_PASSWORD) { setErr(`Use at least ${MIN_PASSWORD} characters.`); return; }
    if (captchaMissing()) return;
    setErr(""); setInfo(""); setBusy(true);
    const token = needsCaptcha ? captcha : undefined;
    const { data, error } = mode === "in"
      ? await signIn(email.trim(), password, token)
      : await signUp(email.trim(), password, name.trim(), POLICY_VERSION, token);
    setBusy(false); if (needsCaptcha) spendCaptcha();
    // A BANNED account (0264) is refused by GoTrue itself with "User is banned". Say what that means
    // in the app's own words; the reason they were banned was shown in-app before the ban took effect.
    if (error && (error.code === "user_banned" || /user is banned/i.test(error.message || ""))) {
      setErr("This account has been banned by ClimbMatch Safety for breaking the Community Guidelines, so it can’t sign in.");
      return;
    }
    if (error) { setErr(error.message); return; }
    // Signing up with an address that already has an account is NOT an error:
    // to avoid leaking which emails are registered, Supabase returns a decoy user
    // with an empty `identities` array, no session, and error === null. That fell
    // through to the "check your email" branch below, so the user waited for a
    // confirmation mail that was never coming, for an account already theirs.
    if (mode === "up" && data && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setInfo("That email already has an account — sign in instead.");
      setMode("in"); setPassword(""); return;
    }
    rememberEmail(email.trim());
    if (mode === "up" && data && data.user && !data.session) {
      setInfo("Account created — check your email to confirm, then sign in.");
      setMode("in"); setPassword(""); return;
    }
    onAuthed && onAuthed(data && data.session);
    onClose && onClose();
  };

  const go = () => (mode === "forgot" ? sendReset() : mode === "reset" ? saveNewPassword() : submit());

  // A successful call navigates to Apple or Google and never comes back to this line, so reaching the
  // error branch means the redirect did not happen at all -- surface it rather than leaving the
  // button looking dead. Coming back, the tokens are in the URL hash and detectSessionInUrl
  // (on by default) turns them into a session, which useSession picks up and the gate closes.
  const goProvider = async (provider) => {
    // Shown before the provider is switched on, so the screen has the buttons it will have -- but
    // a tap must say so rather than send anyone to a sign-in that cannot complete.
    if (!(provider === "apple" ? appleOn : googleOn)) { setErr(""); setInfo((provider === "apple" ? "Sign in with Apple" : "Google sign-in") + " is coming soon. Use your email for now."); return; }
    // Google on "up" creates an account too, so it has to clear the same 18+ gate as the email
    // form. Without this the attestation would be a checkbox you could simply walk around, and
    // the Terms would again assert an age nothing checks. Google is not enabled on the project
    // today, so this is closing the hole before it opens rather than fixing a live one.
    if (mode === "up" && !adult) { setErr("You must be 18 or older to create an account."); return; }
    if (mode === "up" && !agreed) { setErr("Agree to the Terms of Service and Community Guidelines to create an account."); return; }
    setErr(""); setInfo(""); setBusy(true);
    const { error } = await (provider === "apple" ? signInWithApple() : signInWithGoogle());
    setBusy(false);
    if (error) setErr(error.message);
  };

  const legalLink = { background: "none", border: "none", color: c.blue, fontSize: 11.5, fontWeight: 700, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: "2px", ...TEXT_TAP_INLINE };
  const legalLine = (verb) => onLegal ? (
    <div style={{ marginTop: 12, fontSize: 11.5, color: c.sub, lineHeight: 1.5, textAlign: "center" }}>
      By {verb} you agree to our{" "}
      <button onClick={() => onLegal("terms")} style={legalLink}>Terms of Service</button>
      {", "}
      <button onClick={() => onLegal("guidelines")} style={legalLink}>Community Guidelines</button>
      {" "}and{" "}
      <button onClick={() => onLegal("privacy")} style={legalLink}>Privacy Policy</button>.
    </div>
  ) : null;
  const a11yLink = onLegal ? (
    <div style={{ marginTop: 8, textAlign: "center" }}>
      <button onClick={() => onLegal("accessibility")} style={{ background: "none", border: "none", color: c.blue, fontSize: 12.5, fontWeight: 700, cursor: "pointer", padding: "4px 8px", minHeight: 24 }}>Accessibility — report a problem</button>
    </div>
  ) : null;

  // role/aria-modal live on the BACKDROP, not the inner panel — the other 39 dialogs in this
  // app do the same, and useDialogA11y (lib/dialogA11y.js) depends on it: Escape closes by
  // calling dlg.click() on the element carrying `role="dialog"`, expecting that element's own
  // handler to dismiss. With the role on the panel, that click hit
  // onClick={e=>e.stopPropagation()} and was swallowed, so Escape silently did nothing on the
  // sign-in modal — the one a keyboard user meets first.
  // PORTALLED: opened from the Menu it renders inside #appscroll, whose fade-in makes it a stacking
  // context under the app header -- so the header drew over this sheet's ✕ and the ✕ could not be
  // tapped (2026-10-24, check:pinned-dismiss). check:overlays explains the trap.
  return createPortal(
    <div ref={paneRef} onClick={onClose} role="dialog" aria-modal="true" aria-label={TITLE[mode]} style={gate ? { position: "fixed", inset: 0, background: TOPO_GATE + ", radial-gradient(120% 60% at 50% 0%, #2a1a12 0%, " + c.bg + " 58%)", zIndex: 100010, overflowY: "auto", overscrollBehavior: "contain", display: "flex", justifyContent: "center", padding: "calc(16px + env(safe-area-inset-top)) 16px 24px", boxSizing: "border-box" } : { position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 100010, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={gate ? { width: "100%", maxWidth: 420, color: c.text } : { width: "100%", maxWidth: 380, background: c.card, border: "1px solid " + c.border, borderRadius: 16, padding: 20, color: c.text }}>
        {gate && (mode === "in" || mode === "up") && (
          <div style={{ textAlign: "center", margin: "18px 0 26px" }}>
            <BrandMark size={76} color={c.brand} glow style={{ margin: "0 auto 14px" }} />
            <div style={{ fontSize: 31, fontWeight: 800, letterSpacing: -0.6 }}>Climb<span style={{ color: c.brand }}>Match</span></div>
            <div style={{ fontSize: 14, color: c.sub, lineHeight: 1.5, marginTop: 6 }}>Find partners, trusted beta, and a climbing community built on trust.</div>
          </div>
        )}
        {/* ARRIVED BY A SHARED LINK: someone sent a climb or a list, and this screen is the first thing the
            recipient sees. Say so, and that it opens either way: App read the link at load and holds it. */}
        {gate && arrival && (mode === "in" || mode === "up") && (
          <div role="status" style={{ margin: "-12px 0 20px", padding: "12px 12px", borderRadius: 12, border: "1px solid " + c.border, background: c.card, fontSize: 14, lineHeight: 1.5, textAlign: "center" }}>{"A " + arrival + " was shared with you. Sign in" + (onGuest ? ", or View as guest," : "") + " and it opens."}</div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
          <div style={{ fontSize: gate ? 26 : 19, fontWeight: 800, letterSpacing: gate ? -0.4 : 0 }}>{TITLE[mode]}</div>
          {/* Only offer a way out when there is one. Since #584 this component is also the
              production sign-in GATE (ClimbMatch.jsx renders <AuthModal onAuthed={...}/> with
              no onClose when realAuthGate is on), and React drops onClick={undefined} silently
              -- so the close button rendered, invited a click, and did nothing. Verified against
              the live site: Escape and × both left the modal up, with no page error to show for
              it. Worse for a screen reader, which announced an actionable "Close" that wasn't.
              The reset screen below is the same shape: also no onClose, also no ×. */}
          {onClose && <button onClick={onClose} aria-label="Close" style={POP_CLOSE}>✕</button>}
        </div>
        <div style={{ fontSize: 13, color: c.sub, marginBottom: 16, lineHeight: 1.5 }}>{BLURB[mode]}</div>
        {/* Sign-in and sign-up only: on "forgot" there is no account to federate yet, and on
            "reset" the climber is already signed in and owes us a password. Apple first and the
            same size as Google: App Store guideline 4.8 wants Sign in with Apple offered beside any
            other third-party login, with equal prominence. Both always render (owner, 2026-10-23);
            one the project has not switched on yet reads "coming soon" on tap (goProvider).
            aria-label so the decorative logo does not become part of the announced name. */}
        {(mode === "in" || mode === "up") && providersLive && (
          <div>
            <button onClick={() => goProvider("apple")} disabled={busy} aria-label={(mode === "up" ? "Sign up with Apple" : "Sign in with Apple") + (appleSoon ? ", coming soon" : "")} style={{ ...provBtn, ...(appleSoon ? provSoon : { background: "#fff", color: "#000" }), opacity: busy ? 0.7 : 1 }}>
              <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M16.37 12.6c-.03-2.64 2.16-3.91 2.26-3.97-1.23-1.8-3.15-2.05-3.83-2.08-1.63-.17-3.18.96-4.01.96-.83 0-2.1-.94-3.46-.91-1.78.03-3.42 1.03-4.34 2.63-1.85 3.21-.47 7.96 1.33 10.56.88 1.27 1.93 2.7 3.3 2.65 1.33-.05 1.83-.86 3.43-.86 1.6 0 2.05.86 3.45.83 1.43-.02 2.33-1.29 3.2-2.57 1.01-1.47 1.43-2.9 1.45-2.97-.03-.01-2.78-1.07-2.81-4.23zM13.74 4.83c.73-.89 1.22-2.12 1.09-3.35-1.05.04-2.32.7-3.07 1.58-.67.78-1.27 2.03-1.11 3.24 1.17.09 2.37-.6 3.09-1.47z" /></svg>
              {mode === "up" ? "Sign up with Apple" : "Sign in with Apple"}{appleSoon && <span style={{ fontWeight: 500, fontSize: 12.5, color: c.sub }}>· coming soon</span>}
            </button>
            <button onClick={() => goProvider("google")} disabled={busy} aria-label={"Continue with Google" + (googleSoon ? ", coming soon" : "")} style={{ ...provBtn, marginTop: 8, ...(googleSoon ? provSoon : { background: "#fff", color: "#1f2328" }), opacity: busy ? 0.7 : 1 }}>
              <span aria-hidden="true" style={{ fontWeight: 800, color: "#4285F4" }}>G</span> Continue with Google{googleSoon && <span style={{ fontWeight: 500, fontSize: 12.5, color: c.sub }}>· coming soon</span>}
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "14px 0" }}>
              <div style={{ flex: 1, height: 1, background: c.border }} />
              <span style={{ fontSize: 12, color: c.sub }}>or use email</span>
              <div style={{ flex: 1, height: 1, background: c.border }} />
            </div>
          </div>
        )}
        {/* aria-label on all three: their only visible naming is the placeholder, which is not
            an accessible name -- it is a hint, and it disappears the moment the field has text.
            A screen reader announced these as bare "edit text". This is the sign-in GATE, so
            since #584 made accounts mandatory it is the first screen every user meets.
            Each label repeats the placeholder verbatim, including the reset-mode wording, so
            the announced name and the visible words never diverge -- which is why #588 left
            placeholder-only fields alone in general and why these three are safe to name. */}
        {mode === "up" && (
          <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Display name" placeholder="Display name" autoComplete="name" style={field} />
        )}
        {mode !== "reset" && (
          <input value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} aria-label="Email" placeholder="Email" type="email" autoComplete="email" style={field} />
        )}
        {(mode === "in" || mode === "up") && emailTypo(email) && (
          <div style={hint}>Did you mean <button type="button" onClick={() => setEmail(emailTypo(email))} style={{ background: "none", border: "none", padding: 0, color: c.blue, fontWeight: 700, fontSize: 12, cursor: "pointer", textDecoration: "underline" }}>{emailTypo(email)}</button>?</div>
        )}
        {mode === "up" && (
          <input value={email2} onChange={(e) => setEmail2(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} aria-label="Confirm email" placeholder="Confirm email" type="email" autoComplete="email" aria-invalid={email2 && !sameEmail ? "true" : undefined} style={field} />
        )}
        {mode === "up" && email2 && !sameEmail && <div style={hint}>The emails don't match yet.</div>}
        {mode !== "forgot" && !done && (
          <div style={{ position: "relative" }}>
            <input value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} aria-label={mode === "reset" ? "New password" : "Password"} placeholder={mode === "reset" ? "New password" : "Password"} type={showPw ? "text" : "password"} autoComplete={mode === "in" ? "current-password" : "new-password"} style={{ ...field, paddingRight: 52 }} />
            <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Hide password" : "Show password"} aria-pressed={showPw} style={{ position: "absolute", right: 4, top: 2, height: 42, minWidth: 44, padding: "0 8px", background: "none", border: "none", color: c.blue, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>{showPw ? "Hide" : "Show"}</button>
          </div>
        )}
        {mode === "in" && (
          <div style={{ textAlign: "right", marginTop: -4, marginBottom: 12 }}>
            <button onClick={() => { setErr(""); setInfo(""); setPassword(""); setMode("forgot"); }} style={{ background: "none", border: "none", color: c.blue, fontSize: 12.5, fontWeight: 700, cursor: "pointer", ...TEXT_TAP }}>Forgot password?</button>
          </div>
        )}
        {/* A NATIVE checkbox, deliberately. The main app hand-builds controls out of divs and
            has to spread clickable() to get a tab stop, Enter/Space and a role; this file owns
            its own styles and already uses real inputs, so a native one is keyboard-operable
            and announced correctly with nothing added. */}
        {mode === "up" && (
          <label style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "8px 0", margin: "-8px 0 4px", fontSize: 12.5, color: c.sub, lineHeight: 1.45, cursor: "pointer" }}>
            <input type="checkbox" checked={adult} onChange={(e) => { setAdult(e.target.checked); if (e.target.checked) setErr(""); }} style={{ marginTop: 2, width: 16, height: 16, accentColor: c.blue, flexShrink: 0, cursor: "pointer" }} />
            <span>I am 18 or older.</span>
          </label>
        )}
        {mode === "up" && (
          <label style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "8px 0", margin: "-8px 0 4px", fontSize: 12.5, color: c.sub, lineHeight: 1.45, cursor: "pointer" }}>
            <input type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); if (e.target.checked) setErr(""); }} style={{ marginTop: 2, width: 16, height: 16, accentColor: c.blue, flexShrink: 0, cursor: "pointer" }} />
            <span>I agree to the Terms of Service and Community Guidelines. ClimbMatch has zero tolerance for objectionable content or abusive users.</span>
          </label>
        )}
        {needsCaptcha && <Turnstile resetKey={mode + ":" + captchaRound} onToken={(t) => { setCaptcha(t); if (t) setErr(""); }} onError={setErr} />}
        {err && <div role="alert" style={{ color: c.red, fontSize: 12.5, marginBottom: 10, lineHeight: 1.45 }}>{err}</div>}
        {info && <div role="status" style={{ color: c.green, fontSize: 12.5, marginBottom: 10, lineHeight: 1.45 }}>{info}</div>}
        <button onClick={done ? () => onRecovered && onRecovered() : go} disabled={busy} style={{ width: "100%", padding: 12, borderRadius: 8, border: "none", background: "#b45309", /* the solid action fill and its ledge: SOLID_FILL in buttonStyles.js, written out because this screen draws before the palette loads */ boxShadow: busy ? "none" : "0 2px 0 #7a3606", color: "#fff", fontSize: 15, fontWeight: 700, cursor: busy ? "default" : "pointer", opacity: busy ? 0.7 : 1 }}>
          {busy ? "…" : done ? "Continue to ClimbMatch" : ACTION[mode]}
        </button>
        {onGuest && (mode === "in" || mode === "up") && (
          <button onClick={onGuest} disabled={busy} style={{ width: "100%", marginTop: 10, padding: 12, borderRadius: 8, border: "1px solid " + c.border, background: "transparent", color: c.text, fontSize: 15, fontWeight: 700, cursor: busy ? "default" : "pointer" }}>View as guest</button>
        )}
        {/* Shown on BOTH sign-in and create-account, because the Terms bind on "creating an
            account OR using ClimbMatch" and when realAuthGate is on this screen is the only
            door into the app -- so both paths are the moment of acceptance. Not on forgot or
            reset: you are an existing user mid-recovery there, and it would be noise at the
            one point someone is locked out. */}
        {(mode === "in" || mode === "up") && legalLine(mode === "up" ? "creating an account" : "signing in")}
        {/* The Accessibility statement is reachable BEFORE signing in (0354): its report form takes a
            report from a visitor, and the visitor most likely to need it is one who cannot get past
            this screen. Not on forgot/reset, for the same reason as the line above. */}
        {(mode === "in" || mode === "up") && a11yLink}
        {mode === "forgot" ? (
          <div style={{ textAlign: "center", marginTop: 14, fontSize: 13, color: c.sub }}>
            <button onClick={() => { setErr(""); setInfo(""); setMode("in"); }} style={{ background: "none", border: "none", color: c.blue, fontWeight: 700, cursor: "pointer", fontSize: 13, padding: 0 }}>Back to sign in</button>
          </div>
        ) : mode === "reset" ? null : (
          <div style={{ textAlign: "center", marginTop: 14, fontSize: 13, color: c.sub }}>
            {mode === "in" ? "New here? " : "Already have an account? "}
            <button onClick={() => { setErr(""); setInfo(""); setMode(mode === "in" ? "up" : "in"); }} style={{ background: "none", border: "none", color: c.blue, fontWeight: 700, cursor: "pointer", fontSize: 13, ...TEXT_TAP }}>
              {mode === "in" ? "Create an account" : "Sign in"}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
