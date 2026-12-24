import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4"
import { allow, clientIp, DAY, HOUR, WEEK } from "../_shared/ratelimit.ts"

// The climber's email is NEVER read from the request body: a body field let any caller
// store an address that notify-gps-climber / notify-gps-admin would then mail. It comes
// only from the caller's verified session (auth.getUser on the bearer token). A
// signed-out caller (bearer = the public key) stores no email and gets no receipt.

// CORS on EVERY response, including errors. The browser sends apikey/authorization
// headers (the gateway needs them), so the preflight has to allow them; and an error
// response without Allow-Origin is unreadable to the page, which then shows a
// generic failure instead of "try again tomorrow".
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  // Responses carry per-user results; never let a CDN or browser cache hold one.
  "Cache-Control": "no-store",
}
const JSON_HEADERS = { ...corsHeaders, "Content-Type": "application/json" }

// Caps on what one submission may carry. A real track is a few thousand points;
// these exist so the endpoint cannot be used to park megabytes in the review queue.
const MAX_POINTS = 20000
const MAX_TEXT = 1000
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : undefined)
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") || "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""
)

interface GpsSubmission {
  routeId: string
  gpxData: [number, number][]
  climberName?: string
  deviceType?: string
  climbDate?: string
  notes?: string
}

function haversineDistance(coord1: [number, number], coord2: [number, number]): number {
  const [lat1, lng1] = coord1
  const [lat2, lng2] = coord2
  const R = 3959 // Earth radius in miles
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

function validateGpsQuality(
  coordinates: [number, number][],
  expectedPeakCoords?: [number, number]
): { valid: boolean; issues: string[]; score: number } {
  const issues: string[] = []

  // Rule 1: Minimum 5 waypoints
  if (coordinates.length < 5) {
    issues.push(`Need at least 5 waypoints (has ${coordinates.length})`)
  }

  // Rule 2: Check bounds
  if (expectedPeakCoords) {
    const [peakLat, peakLng] = expectedPeakCoords
    const tolerance = 0.5
    for (const [lat, lng] of coordinates) {
      if (Math.abs(lat - peakLat) > tolerance || Math.abs(lng - peakLng) > tolerance) {
        issues.push("Some coordinates way outside expected area")
        break
      }
    }
  }

  // Rule 3: Check for duplicates
  const uniquePoints = new Set(coordinates.map(c => c.join(",")))
  if (uniquePoints.size < 3) {
    issues.push("Track has too many duplicate points")
  }

  // Rule 4: Check distance progression
  let totalDistance = 0
  for (let i = 1; i < coordinates.length; i++) {
    const dist = haversineDistance(coordinates[i - 1], coordinates[i])
    totalDistance += dist
    if (dist > 10) {
      issues.push("Large jump detected between points (possible GPS dropout)")
    }
  }

  // Rule 5: Check if track is too short
  if (totalDistance < 0.5) {
    issues.push("Track is very short, may need more waypoints")
  }

  // Calculate quality score
  let score = 50
  const pointBonus = Math.min(30, (coordinates.length - 5) * 2)
  score += pointBonus

  if (totalDistance > 2 && totalDistance < 20) {
    score += 10
  }

  const lats = coordinates.map(c => c[0])
  const lngs = coordinates.map(c => c[1])
  const latSpread = Math.max(...lats) - Math.min(...lats)
  const lngSpread = Math.max(...lngs) - Math.min(...lngs)
  if (latSpread > 0.05 || lngSpread > 0.05) {
    score += 10
  }

  if (expectedPeakCoords) {
    // Closest approach, not the average of every point. This rule was dead until
    // the handler started passing coords, and as written it averaged the whole
    // track: on any route with a real approach the midpoint sits kilometres from
    // the summit by definition, so switching it on would have penalised exactly
    // the long alpine tracks this catalog is mostly made of. What actually
    // distinguishes a good track from someone else's mountain is whether it ever
    // reaches the route at all.
    const peak = expectedPeakCoords
    const closest = Math.min(
      ...coordinates.map((c) => haversineDistance(c, peak))
    )
    if (closest > 2) {
      score -= Math.min(30, closest * 5)
    }
  }

  score = Math.max(0, Math.min(100, Math.round(score)))

  return {
    valid: issues.length === 0,
    issues,
    score
  }
}

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: JSON_HEADERS
      })
    }

    const body: GpsSubmission = await req.json()
    const { routeId, gpxData, climberName, deviceType, climbDate, notes } = body

    // Validate input
    if (!routeId || !gpxData || !Array.isArray(gpxData) || gpxData.length === 0) {
      return new Response(
        JSON.stringify({ error: "Missing or invalid routeId or gpxData" }),
        { status: 400, headers: JSON_HEADERS }
      )
    }

    if (typeof routeId !== "string" || routeId.length > 200 || gpxData.length > MAX_POINTS ||
        !gpxData.every((pt) => Array.isArray(pt) && pt.length >= 2 &&
          Number.isFinite(pt[0]) && Number.isFinite(pt[1]) &&
          Math.abs(pt[0]) <= 90 && Math.abs(pt[1]) <= 180)) {
      return new Response(
        JSON.stringify({ error: `Invalid track: need up to ${MAX_POINTS} [lat, lng] points` }),
        { status: 400, headers: JSON_HEADERS }
      )
    }
    // Receipt address: from a verified session only; any body `climberEmail` is ignored.
    // getUser finds no user for the public key, which just means no email is stored.
    let climberEmail: string | null = null
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "")
    if (token) {
      try {
        const { data: userData } = await supabase.auth.getUser(token)
        const email = userData?.user?.email
        if (typeof email === "string" && email.length <= 254 && EMAIL_RE.test(email)) climberEmail = email
      } catch (_e) {
        climberEmail = null
      }
    }

    // Per-IP limits. The email limit below is keyed on an OPTIONAL field the caller
    // chooses, so on its own it stopped nobody who left it blank. The IP comes from
    // the platform's forwarding headers, not from the request body.
    const ip = clientIp(req)
    const ipOk = await allow(supabase, [
      { bucket: "gps:submit:ip:hour", key: ip, limit: 10, windowSec: HOUR },
      { bucket: "gps:submit:ip:day", key: ip, limit: 30, windowSec: DAY },
      // Per route PER CALLER: the old global per-route cap let one stranger use up a
      // route's weekly allowance and lock everyone else out of it.
      { bucket: "gps:submit:route-ip", key: routeId + "|" + ip, limit: 5, windowSec: WEEK },
    ])
    if (!ipOk) {
      return new Response(
        JSON.stringify({ error: "Too many submissions from this connection. Try again later." }),
        { status: 429, headers: { ...JSON_HEADERS, "Retry-After": "3600" } }
      )
    }

    // Two more limits on top of the per-IP ones above: 10 per email per 24h (when the
    // caller is signed in), and a global 25 per route per week so no single route's review
    // queue can be flooded from many connections.
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    if (climberEmail) {
      const { count: emailCount } = await supabase
        .from("gps_submissions")
        .select("*", { count: "exact", head: true })
        .eq("climber_email", climberEmail)
        .gte("submitted_at", oneDayAgo)
      if ((emailCount ?? 0) >= 10) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded: max 10 submissions per day. Try again tomorrow." }),
          { status: 429, headers: { ...JSON_HEADERS, "Retry-After": "86400" } }
        )
      }
    }
    const { count: routeCount } = await supabase
      .from("gps_submissions")
      .select("*", { count: "exact", head: true })
      .eq("route_id", routeId)
      .gte("submitted_at", oneWeekAgo)
    if ((routeCount ?? 0) >= 25) {
      return new Response(
        JSON.stringify({ error: "This route already has several recent submissions under review. Please check back next week." }),
        { status: 429, headers: { ...JSON_HEADERS, "Retry-After": "604800" } }
      )
    }

    // Look up where this route actually is, so the proximity rules in
    // validateGpsQuality can run. They take `expectedPeakCoords`, but this call
    // passed one argument, so the parameter was always undefined and BOTH blocks
    // that use it -- the "way outside expected area" bounds check and the
    // distance-to-peak score penalty -- were dead. A track on the wrong continent
    // scored the same as one on the route.
    //
    // Prefer the route's own coords, fall back to its area (peaks carry lat/lng on
    // `areas`). If neither is known we pass undefined and the rules stay off rather
    // than rejecting a good track against a coordinate we do not have.
    let expectedPeakCoords: [number, number] | undefined
    const { data: routeRow } = await supabase
      .from("routes")
      .select("lat, lng, areas ( lat, lng )")
      .eq("id", routeId)
      .maybeSingle()
    const areaRow = Array.isArray(routeRow?.areas) ? routeRow?.areas[0] : routeRow?.areas
    const srcLat = routeRow?.lat ?? areaRow?.lat
    const srcLng = routeRow?.lng ?? areaRow?.lng
    if (typeof srcLat === "number" && typeof srcLng === "number") {
      expectedPeakCoords = [srcLat, srcLng]
    }

    // Validate quality
    const validation = validateGpsQuality(gpxData, expectedPeakCoords)

    // Store submission in database
    const { data: submission, error: submitError } = await supabase
      .from("gps_submissions")
      .insert({
        route_id: routeId,
        gpx_data: gpxData,
        climber_email: climberEmail || null,
        climber_name: clip(climberName, 80) || "Anonymous",
        device_type: clip(deviceType, 80),
        climb_date: clip(climbDate, 10),
        notes: clip(notes, MAX_TEXT),
        quality_score: validation.score,
        // Always pending. This endpoint is unauthenticated, so it must never
        // be able to mark a submission approved -- approval is the admin-only
        // job of the app (approveGpsSubmission, 0397), which is what merges GPX into the
        // route. A high score only *recommends* approval (see `recommendation`).
        status: "pending",
        issues: validation.issues
      })
      .select()
      .single()

    if (submitError) {
      console.error("Database error:", submitError)
      return new Response(
        JSON.stringify({ error: "Failed to store submission" }),
        { status: 500, headers: JSON_HEADERS }
      )
    }

    // Determine recommendation
    let recommendation = "manual_review"
    if (validation.score >= 90) recommendation = "auto_approve"
    if (validation.score < 70) recommendation = "reject"

    const response = {
      success: true,
      valid: validation.valid || validation.score >= 70,
      qualityScore: validation.score,
      issues: validation.issues,
      recommendation: recommendation,
      submissionId: submission.id,
      message:
        validation.score >= 90
          ? "Excellent track! Queued for review — it should clear quickly."
          : validation.score >= 70
            ? "Good track! Will be reviewed within 24 hours."
            : "Track needs improvement. Please provide more waypoints or check coordinates."
    }

    return new Response(JSON.stringify(response), {
      headers: JSON_HEADERS
    })
  } catch (error) {
    console.error("Error:", error)
    return new Response(
      JSON.stringify({
        error: "Internal server error"
      }),
      { status: 500, headers: JSON_HEADERS }
    )
  }
})
