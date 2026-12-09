#!/usr/bin/env node
// check:push-crypto — the phone-notification sender (supabase/functions/_shared/webpush.ts, 0562) encrypts
// and signs the way browsers and push services require.
//
// Push encryption fails SILENTLY: the push service accepts the bytes (201), and the phone drops a
// message it cannot decrypt without telling anyone. So this checks the code against the standard itself,
// not against our own idea of it:
//   1. RFC 8291 Appendix A, byte for byte — the RFC's own keys, salt and plaintext must give the RFC's
//      own header and ciphertext.
//   2. A fresh message (random salt, fresh sender key) decrypts with the receiving browser's private key.
//   3. The VAPID JWT verifies with the public key, is ES256, names the push service's origin, expires
//      inside 24 hours (RFC 8292), and the header carries the key.
//   4. The endpoint allow-list: the push services pass, anything else (another host, http, a port,
//      credentials, a look-alike host) is refused.
// No network, no database.
import { encryptPushPayload, decryptPushPayload, vapidAuthorization, allowedPushEndpoint, b64u, unb64u, isYoungAndUnproven, YOUNG_DEVICE_MS, pushTopic } from "../supabase/functions/_shared/webpush.ts";

let failed = 0;
const ok = (cond, msg) => { if (cond) console.log("  ok  " + msg); else { failed++; console.log("  FAIL " + msg); } };
const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// ── 1. RFC 8291 Appendix A ──
const V = {
  plaintext: "V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24",
  asPublic: "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  asPrivate: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
  uaPublic: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  uaPrivate: "q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94",
  salt: "DGv6ra1nlYgDCS1FRnbzlw",
  auth: "BTBZMqHH6r4Tts7J_aSIgg",
  header: "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  ciphertext: "8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ",
};
console.log("RFC 8291 Appendix A");
const body = await encryptPushPayload(unb64u(V.plaintext), V.uaPublic, V.auth, { salt: unb64u(V.salt), asPublic: unb64u(V.asPublic), asPrivate: unb64u(V.asPrivate) });
const want = new Uint8Array([...unb64u(V.header), ...unb64u(V.ciphertext)]);
ok(body.length === 86 + unb64u(V.ciphertext).length, "message is the 86-octet header plus the ciphertext");
ok(eq(body.slice(0, 86), unb64u(V.header)), "header (salt, rs=4096, keyid = as_public) matches the RFC");
ok(eq(body, want), "whole message matches the RFC byte for byte");
const back = await decryptPushPayload(body, V.uaPublic, V.uaPrivate, V.auth);
ok(new TextDecoder().decode(back) === "When I grow up, I want to be a watermelon", "the RFC's message decrypts with the user agent's key");

// ── 2. A fresh message round-trips ──
console.log("Round trip");
const ua = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
const uaPub = b64u(new Uint8Array(await crypto.subtle.exportKey("raw", ua.publicKey)));
const uaPriv = (await crypto.subtle.exportKey("jwk", ua.privateKey)).d;
const authSecret = b64u(crypto.getRandomValues(new Uint8Array(16)));
const msg = JSON.stringify({ title: "Sam", body: "Are you still up for Saturday? I can drive — leaving 5am ⛰", url: "?push=dm&id=x", tag: "dm-x" });
const m1 = await encryptPushPayload(new TextEncoder().encode(msg), uaPub, authSecret);
const m2 = await encryptPushPayload(new TextEncoder().encode(msg), uaPub, authSecret);
ok(new TextDecoder().decode(await decryptPushPayload(m1, uaPub, uaPriv, authSecret)) === msg, "a fresh message decrypts to the same JSON (UTF-8 intact)");
ok(!eq(m1.slice(0, 16), m2.slice(0, 16)) && !eq(m1.slice(21, 86), m2.slice(21, 86)), "each message gets its own salt and its own sender key");
let refused = false;
try { await decryptPushPayload(m1, uaPub, uaPriv, b64u(crypto.getRandomValues(new Uint8Array(16)))); } catch (_e) { refused = true; }
ok(refused, "the wrong auth secret cannot decrypt it");

// ── 3. VAPID ──
console.log("VAPID (RFC 8292)");
const vk = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const vPub = b64u(new Uint8Array(await crypto.subtle.exportKey("raw", vk.publicKey)));
const vPriv = (await crypto.subtle.exportKey("jwk", vk.privateKey)).d;
const now = 1_800_000_000;
const hdr = await vapidAuthorization("https://fcm.googleapis.com/fcm/send/abc:def", "mailto:test@example.com", vPub, vPriv, now);
const mm = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(hdr);
ok(!!mm, "header has the shape `vapid t=<jwt>, k=<key>`");
if (mm) {
  const [, h, c, s, k] = mm;
  const head = JSON.parse(new TextDecoder().decode(unb64u(h))), claims = JSON.parse(new TextDecoder().decode(unb64u(c)));
  ok(head.alg === "ES256" && head.typ === "JWT", "JWT header is ES256");
  ok(claims.aud === "https://fcm.googleapis.com", "aud is the push service's origin, not the full endpoint");
  ok(claims.exp > now && claims.exp - now <= 24 * 3600, "exp is in the future and within 24 hours");
  ok(claims.sub === "mailto:test@example.com", "sub is the contact");
  ok(k === vPub, "k is the public key the browser subscribed with");
  const verifyKey = await crypto.subtle.importKey("raw", unb64u(vPub), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  ok(unb64u(s).length === 64 && await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, verifyKey, unb64u(s), new TextEncoder().encode(h + "." + c)), "signature verifies with the public key (64-octet r||s)");
}

// ── 4. Endpoint allow-list ──
console.log("Endpoint allow-list");
for (const u of ["https://fcm.googleapis.com/fcm/send/x", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://web.push.apple.com/QK1", "https://api.push.apple.com/3/device/x", "https://wns2-par02p.notify.windows.com/w/?token=x"])
  ok(allowedPushEndpoint(u), "allowed: " + u);
for (const u of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com:8443/x", "https://user:pw@fcm.googleapis.com/x", "https://fcm.googleapis.com.evil.example/x", "https://evilpush.apple.com.example/x", "https://169.254.169.254/latest", "https://example.com/", "not a url"])
  ok(!allowedPushEndpoint(u), "refused: " + u);

// ── 5. Which device a 404/410 deletes ──
// A brand-new subscription can be "not registered" for its first seconds (measured live, 2026-12-09). send-push keeps a
// device that has never received a push and is under YOUNG_DEVICE_MS old; every other 404/410 deletes it.
console.log("A 404/410 and the device's age");
const T = Date.parse("2026-12-09T18:00:00Z"), iso = (ms) => new Date(ms).toISOString();
ok(isYoungAndUnproven(iso(T - 5000), null, T), "kept: subscribed 5 s ago, never delivered");
ok(!isYoungAndUnproven(iso(T - 5000), iso(T - 1000), T), "deleted: young, but it HAS received a push (really gone)");
ok(!isYoungAndUnproven(iso(T - YOUNG_DEVICE_MS - 1), null, T), "deleted: older than the grace, never delivered");
ok(!isYoungAndUnproven(null, null, T) && !isYoungAndUnproven("not a date", null, T), "deleted: no usable created_at (never kept forever)");
ok(!isYoungAndUnproven(iso(T + 60000), null, T), "deleted: a created_at in the future is not 'young'");

// RFC 8030 5.4: a Topic is at most 32 URL-safe base64 characters; a push service refuses the whole push otherwise.
const tA = await pushTopic("crewchat-10000000-0000-4000-8000-000000000001"), tB = await pushTopic("crewchat-10000000-0000-4000-8000-000000000002");
ok(/^[A-Za-z0-9_-]{1,32}$/.test(tA) && /^[A-Za-z0-9_-]{1,32}$/.test(tB), "a push topic is at most 32 URL-safe base64 characters (" + tA + ")");
ok(tA === await pushTopic("crewchat-10000000-0000-4000-8000-000000000001"), "...the same chat always gives the same topic, so a waiting push is replaced");
ok(tA !== tB, "...and two chats give two topics, so one never replaces the other");

console.log(failed ? `\ncheck:push-crypto FAILED (${failed})` : "\ncheck:push-crypto passed");
process.exit(failed ? 1 : 0);
