// Web Push, by hand, on WebCrypto (0562, owner 2026-12-02: phone notifications, Web Push first).
//
// Two standards and nothing else:
//   RFC 8291 + RFC 8188 — the message is encrypted to the browser's key (aes128gcm), so the push
//                         service (Google, Mozilla, Apple) carries it without being able to read it.
//   RFC 8292 (VAPID)    — a short ES256 JWT that proves the sender is this app, the key the browser
//                         was subscribed with.
// No npm package: the common one (web-push) is built on node:crypto's ECDH, which the edge runtime's
// Node compatibility does not promise. WebCrypto is the same API in Deno, in Node and in the browser.
//
// PURE (no Deno.env, no fetch), so scripts/check-push-crypto.mjs runs it under Node against RFC 8291's
// own worked example, byte for byte, and decrypts a fresh message with the receiving side's key.

const enc = new TextEncoder();
const subtle = globalThis.crypto.subtle;

export function b64u(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function unb64u(str: string): Uint8Array {
  const s = String(str || "").replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(s + "===".slice((s.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
async function hmac(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await subtle.sign("HMAC", k, data));
}
// HKDF with one output block, which is all RFC 8291 ever asks for (32, 16 and 12 octets).
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number): Promise<Uint8Array> {
  const prk = await hmac(salt, ikm);
  return (await hmac(prk, concat(info, new Uint8Array([1])))).slice(0, len);
}

// A P-256 key as JWK, from the uncompressed public point (65 octets: 0x04 || x || y) and, for a
// private key, the scalar d. WebCrypto cannot import a raw PRIVATE EC key, only a JWK or PKCS8.
function p256Jwk(pub: Uint8Array, d?: Uint8Array): JsonWebKey {
  if (pub.length !== 65 || pub[0] !== 4) throw new Error("not an uncompressed P-256 public key");
  const jwk: JsonWebKey = { kty: "EC", crv: "P-256", x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), ext: true };
  if (d) jwk.d = b64u(d);
  return jwk;
}

export interface EncryptOptions {
  /** Fixed salt: tests only (RFC 8291 Appendix A). Otherwise 16 random octets. */
  salt?: Uint8Array;
  /** Fixed sender key pair: tests only. Otherwise a fresh ECDH key pair per message, as the RFC requires. */
  asPublic?: Uint8Array;
  asPrivate?: Uint8Array;
}

/** RFC 8291: the request body for one push message. `p256dh` and `auth` are the subscription's keys. */
export async function encryptPushPayload(plaintext: Uint8Array, p256dh: string, auth: string, opts: EncryptOptions = {}): Promise<Uint8Array> {
  const uaPublic = unb64u(p256dh), authSecret = unb64u(auth);
  if (authSecret.length !== 16) throw new Error("auth secret must be 16 octets");
  const salt = opts.salt || globalThis.crypto.getRandomValues(new Uint8Array(16));
  let asPrivKey: CryptoKey, asPublic: Uint8Array;
  if (opts.asPrivate && opts.asPublic) {
    asPublic = opts.asPublic;
    asPrivKey = await subtle.importKey("jwk", p256Jwk(asPublic, opts.asPrivate), { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
  } else {
    const kp = await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
    asPrivKey = kp.privateKey;
    asPublic = new Uint8Array(await subtle.exportKey("raw", kp.publicKey));
  }
  const uaKey = await subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(await subtle.deriveBits({ name: "ECDH", public: uaKey }, asPrivKey, 256));

  const keyInfo = concat(enc.encode("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);

  // One record: the plaintext, then the 0x02 "last record" delimiter, no padding.
  const rs = 4096;
  if (plaintext.length + 1 + 16 > rs) throw new Error("push payload too large for one record");
  const key = await subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const ct = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, concat(plaintext, new Uint8Array([2]))));
  const header = concat(salt, new Uint8Array([(rs >>> 24) & 255, (rs >>> 16) & 255, (rs >>> 8) & 255, rs & 255]), new Uint8Array([asPublic.length]), asPublic);
  return concat(header, ct);
}

/** The receiving side of RFC 8291 — what a browser does. Used by the check script to prove a round trip. */
export async function decryptPushPayload(body: Uint8Array, uaPublicB64: string, uaPrivateB64: string, authB64: string): Promise<Uint8Array> {
  const salt = body.slice(0, 16), idlen = body[20], asPublic = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  const uaPublic = unb64u(uaPublicB64);
  const uaPriv = await subtle.importKey("jwk", p256Jwk(uaPublic, unb64u(uaPrivateB64)), { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
  const asKey = await subtle.importKey("raw", asPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(await subtle.deriveBits({ name: "ECDH", public: asKey }, uaPriv, 256));
  const ikm = await hkdf(unb64u(authB64), ecdhSecret, concat(enc.encode("WebPush: info\0"), uaPublic, asPublic), 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["decrypt"]);
  const pt = new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv: nonce }, key, ct));
  let end = pt.length - 1;
  while (end >= 0 && pt[end] === 0) end--;
  if (pt[end] !== 2) throw new Error("missing last-record delimiter");
  return pt.slice(0, end);
}

/** RFC 8292: the Authorization header for one push service. Keys are base64url: the 65-octet public point and the 32-octet d. */
export async function vapidAuthorization(endpoint: string, subject: string, publicKey: string, privateKey: string, nowSec = Math.floor(Date.now() / 1000)): Promise<string> {
  const pub = unb64u(publicKey);
  const key = await subtle.importKey("jwk", p256Jwk(pub, unb64u(privateKey)), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  // 12 hours: under the 24 hours RFC 8292 allows, with room for a slow clock.
  const claims = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: nowSec + 12 * 3600, sub: subject })));
  // WebCrypto's ECDSA signature is already r || s (IEEE P1363), which is what JWS ES256 wants.
  const sig = new Uint8Array(await subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(head + "." + claims)));
  return "vapid t=" + head + "." + claims + "." + b64u(sig) + ", k=" + publicKey;
}

/* The push services a browser subscription can name. The database and the function both refuse any
   other address: the function POSTs to whatever endpoint a climber registered, so an open list would
   let anyone point the server at an address of their choosing. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /(^|\.)push\.apple\.com$/, /\.notify\.windows\.com$/];
export function allowedPushEndpoint(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.username && !u.password && !u.port && PUSH_HOSTS.some((re) => re.test(u.hostname));
  } catch (_e) { return false; }
}

/* A push service can answer 404/410 ("not registered") to a subscription made seconds ago, while the browser is still
   registering it. send-push deletes a device on 404/410 — except one that has never received a push and is under this
   age, which is kept for the next try (measured 2026-12-09: 2 of 6 brand-new devices were deleted for good). */
export const YOUNG_DEVICE_MS = 10 * 60 * 1000;
export function isYoungAndUnproven(createdAt: string | null | undefined, lastOkAt: string | null | undefined, nowMs = Date.now()): boolean {
  if (lastOkAt) return false;
  const t = Date.parse(String(createdAt || ""));
  return Number.isFinite(t) && nowMs - t >= 0 && nowMs - t < YOUNG_DEVICE_MS;
}

// RFC 8030 5.4 TOPIC: a push service keeps only the newest WAITING message per topic for a device that is offline, so a
// phone back in signal wakes to one buzz per chat, not a backlog (review 2026-12-09). The topic must be at most 32
// characters of the URL-safe base64 alphabet, and our tags ("crewchat-<uuid>") are longer, so it is a hash of the tag:
// the same tag always gives the same topic, and the tag itself never reaches the push service.
export async function pushTopic(tag: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(tag)));
  return b64u(h).slice(0, 32);
}
