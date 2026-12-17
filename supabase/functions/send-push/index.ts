// send-push — delivers ONE queued phone notification (0562). Called by the database (pg_net, from push_enqueue) with
// { kind: "push", id: <push_outbox id> } once the row that caused it is committed. The phone answers { kind: "shown" }
// when it put the push on screen (0600; public/sw.js).
//
// Every DECISION was made in SQL before this runs (allow-list, block, the climber's switches, one push per crew chat):
// this only encrypts the queued message to each of the recipient's devices (RFC 8291) and posts it to that device's
// push service with a VAPID signature (RFC 8292). A device the push service says is gone (404/410) is deleted.
//
// The caller is the database, so there is no user JWT: deploy with --no-verify-jwt. The database SIGNS each call
// (0429's scheme: HMAC over timestamp, kind and id, 10-minute freshness) with app_secrets.push_hook_secret, which 0562
// made inside the database and this function reads with the service key. A forged or replayed call is refused before
// anything is read, and a valid one can only deliver a row that is already queued, once (sent_at is claimed first).
//
// THE VAPID KEY PAIR is made by this function, not by a person: { kind: "setup" } creates it when there is none and
// does nothing when there is one, so it needs no signature. The public half goes to app_settings.push_vapid_public,
// which push_config() hands the app; until it exists the app does not offer the switch.
//
// Deploy:  npx supabase functions deploy send-push --no-verify-jwt
// Then once: curl -X POST <project>/functions/v1/send-push -H 'Content-Type: application/json' -d '{"kind":"setup"}'
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { checkHook } from "../_shared/hooksig.ts";
import { encryptPushPayload, vapidAuthorization, allowedPushEndpoint, b64u, isYoungAndUnproven } from "../_shared/webpush.ts";
import { fetchFiresNear, fetchFireWeatherAt } from "../_shared/fireData.js";
import { runFireScan } from "../_shared/fireScan.js";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// RFC 8292 asks for a contact; the app's public address is one.
const SUBJECT = "https://barbs2989.github.io/Climbing-App/";

const db = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
type Db = ReturnType<typeof db>;

async function secret(sb: Db, key: string): Promise<string | null> {
  const { data, error } = await sb.from("app_secrets").select("value").eq("key", key).maybeSingle();
  if (error) throw error;
  return data ? data.value : null;
}

// The key pair, made once. Both halves live in ONE row, so two first calls racing cannot leave a public key that does
// not match the private one: the second insert loses, and both read back the winner.
async function vapidKeys(sb: Db, create: boolean): Promise<{ pub: string; priv: string } | null> {
  let raw = await secret(sb, "push_vapid");
  if (!raw && create) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
    const pub = b64u(new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey)));
    const priv = (await crypto.subtle.exportKey("jwk", kp.privateKey)).d as string;
    const { error } = await sb.from("app_secrets").upsert({ key: "push_vapid", value: JSON.stringify({ pub, priv }) }, { onConflict: "key", ignoreDuplicates: true });
    if (error) throw error;
    raw = await secret(sb, "push_vapid");
  }
  if (!raw) return null;
  const k = JSON.parse(raw);
  // Keep the public half where push_config() reads it, every time, so the two can never drift.
  await sb.from("app_settings").upsert({ key: "push_vapid_public", value: k.pub }, { onConflict: "key" });
  return k;
}

serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let payload: { kind?: string; id?: string; ack?: string };
  try { payload = await req.json(); } catch (_e) { return json({ error: "bad body" }, 400); }
  const sb = db();

  if (payload.kind === "setup") {
    const k = await vapidKeys(sb, true);
    return json({ ok: !!k });
  }

  // SHOWN (0600): the phone reports a push it actually put on screen. No signature, the device is not ours to sign
  // for: the ack token is a random value that only reached that device, inside the encrypted payload, and it marks
  // only its own row. A crew chat counts only a shown push as its "once until read".
  if (payload.kind === "shown") {
    const sid = String(payload.id || ""), ack = String(payload.ack || "");
    if (!UUID_RE.test(sid) || !UUID_RE.test(ack)) return json({ error: "bad request" }, 400);
    const { error } = await sb.from("push_outbox").update({ shown_at: new Date().toISOString() }).eq("id", sid).eq("ack", ack).is("shown_at", null);
    if (error) throw error;
    return json({ ok: true });
  }

  const id = String(payload.id || "");
  const kind = payload.kind === "fire-scan" ? "fire-scan" : payload.kind === "push" ? "push" : null;
  if (!kind || !UUID_RE.test(id)) return json({ error: "bad request" }, 400);
  const hookSecret = await secret(sb, "push_hook_secret");
  if (!hookSecret) return json({ error: "not configured" }, 503);
  // The kind is part of what is signed, so a captured "push" call cannot be replayed as a scan.
  const check = await checkHook(hookSecret, req.headers.get("x-screen-timestamp"), req.headers.get("x-screen-signature"), kind, id);
  if (check !== "ok") return json({ error: check }, 401);

  // FIRE SCAN (0592): pg_cron's hourly call. Who may hear and what is sent once is decided in SQL
  // (push_fire_targets, push_fire_alert -> push_enqueue); the rule is the app's own (fireScan.js).
  // A replay inside the signature's 10 minutes re-reads the feeds and sends nothing new.
  if (kind === "fire-scan") {
    // Every target, a page at a time: the API answers at most 1000 rows a call, and a cut list would
    // silently drop the climbers who sort last (review 2026-12-09).
    const targets: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error: tErr } = await sb.rpc("push_fire_targets").range(from, from + 999);
      if (tErr) throw tErr;
      targets.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
    const work = runFireScan({
      targets,
      fetchFires: (lat: number, lng: number) => fetchFiresNear(lat, lng),
      fetchWx: (lat: number, lng: number) => fetchFireWeatherAt(lat, lng),
      send: async (userId: string, alertId: string, m: { title: string; body: string; url: string; tag: string }) => {
        const { data, error } = await sb.rpc("push_fire_alert", { p_user: userId, p_alert: alertId, p_title: m.title, p_body: m.body, p_url: m.url, p_tag: m.tag });
        if (error) { console.warn("push_fire_alert failed", error.message); return false; }
        return data === true;
      },
    }).then((s) => { console.log("fire-scan", JSON.stringify(s)); return s; },
             (e) => { console.error("fire-scan failed", String(e)); return null; });
    // The caller is pg_net, which stops waiting after 5 s (review 2026-12-09: a scan reads two feeds per place,
    // ~4 s for 15 places). A quick scan answers with its summary; a longer one is handed to the runtime to FINISH
    // after the reply (EdgeRuntime.waitUntil), so a caller giving up can never cut a scan short before it sends.
    // Handed to the runtime as soon as the scan starts, before the 3 s race (review 2026-12-09). The secret read,
    // the signature check and the target pages are awaited first; they are quick, but they do count against
    // pg_net's 5 s, which is why the race is 3 s and not 5.
    // deno-lint-ignore no-explicit-any
    const rt = (globalThis as any).EdgeRuntime;
    const background = !!(rt && typeof rt.waitUntil === "function");
    if (background) rt.waitUntil(work);
    const quick = await Promise.race([work, new Promise((r) => setTimeout(() => r("pending"), 3000))]);
    if (quick !== "pending") return json({ ok: quick !== null, ...(quick || {}) });
    if (background) return json({ ok: true, accepted: true }, 202);
    const s = await work;
    return json({ ok: s !== null, ...(s || {}) });
  }

  // Claim it: a second delivery of the same call finds sent_at set and sends nothing.
  const { data: rows, error: claimErr } = await sb.from("push_outbox").update({ sent_at: new Date().toISOString() })
    .eq("id", id).is("sent_at", null).select("user_id,title,body,url,tag,ack");
  if (claimErr) throw claimErr;
  const msg = rows && rows[0];
  if (!msg) return json({ ok: true });

  const keys = await vapidKeys(sb, false);
  if (!keys) return json({ ok: true });
  const { data: subs, error: subErr } = await sb.from("push_subscriptions").select("id,endpoint,p256dh,auth,created_at,last_ok_at").eq("user_id", msg.user_id).eq("channel", "web");
  if (subErr) throw subErr;

  const body = new TextEncoder().encode(JSON.stringify({ title: msg.title, body: msg.body, url: msg.url, tag: msg.tag,
    ack: { u: Deno.env.get("SUPABASE_URL") + "/functions/v1/send-push", id, t: msg.ack } }));
  // NO Topic header (review 2026-12-09): FCM maps it to a collapse key and keeps at most FOUR per device, so a phone
  // offline for a day could silently lose pushes about a fifth chat, or a fire alert that is sent only once. A burst
  // after a phone comes back is damped on the phone instead (public/sw.js: one buzz per chat a minute).
  await Promise.all((subs || []).map(async (s) => {
    if (!allowedPushEndpoint(s.endpoint)) { await sb.from("push_subscriptions").delete().eq("id", s.id); return; }
    // Keys that cannot even be encrypted to (a malformed p256dh or auth) never will be: the device is unusable.
    let payload: Uint8Array;
    try { payload = await encryptPushPayload(body, s.p256dh, s.auth); }
    catch (_e) { await sb.from("push_subscriptions").delete().eq("id", s.id); return; }
    try {
      const res = await fetch(s.endpoint, {
        method: "POST",
        headers: {
          Authorization: await vapidAuthorization(s.endpoint, SUBJECT, keys.pub, keys.priv),
          "Content-Encoding": "aes128gcm",
          "Content-Type": "application/octet-stream",
          TTL: "86400",
          Urgency: "high",
        },
        body: payload,
      });
      if (res.status === 404 || res.status === 410) {
        // A BRAND-NEW subscription can be answered "not registered" for its first seconds while the browser finishes
        // registering with the push service (measured 2026-12-09: a message 2 s after subscribing deleted the device for
        // good in 2 runs of 6; 15 s later, 3 of 3 delivered). So a device that has never received a push and is under
        // 10 minutes old is kept; any other is gone and is deleted.
        if (!isYoungAndUnproven(s.created_at, s.last_ok_at)) await sb.from("push_subscriptions").delete().eq("id", s.id);
      }
      else if (res.ok) await sb.from("push_subscriptions").update({ last_ok_at: new Date().toISOString() }).eq("id", s.id);
      else console.warn("push refused", res.status, new URL(s.endpoint).host, (await res.text()).slice(0, 200));
    } catch (e) {
      console.warn("push failed", new URL(s.endpoint).host, String(e));
    }
  }));
  return json({ ok: true });
});
