// TEXT THAT ONLY SAYS A FACT IS MISSING ("Route-specific crux not recorded.", "Season not specified; check current
// conditions.") is not a value. Stored, it prints as the crux or the season and hides the add prompt or the crag's own
// answer behind it; 2,300 climbs carried it before 2026-12-25 (owner: "audit all fields for extra things that don't
// fit the section"). A field with nothing known is null. And routes.rock holds the rock type alone (lib/rockType.js).
import { rockName } from "../../lib/rockType.js";

const FIELDS = ["crux", "sun", "best_season", "season", "aspect", "start_type", "anchor", "landing", "approach", "location", "pro_needs", "hazards", "watch_out", "rock", "rock_quality", "wet", "fixed_gear"];
const MISSING = /\b(?:not|un)[ -]?(?:been )?(?:specified|recorded|stated|described|detailed)\b|^unknown\b|^confirm (?:the )?(?:exact )?(?:start|sit)\b/i;

// The clause at fault, or null. Long prose is left alone: an honest "the bail is not documented" belongs in it.
export function missingClaim(text) {
  if (typeof text !== "string" || text.length > 240) return null;
  return text.trim().split(/(?<=[.;])\s+/).find((c) => MISSING.test(c)) || null;
}

// [{ path, text }] for every value field of a row about to be written that states nothing or carries more than its fact.
export function statesNothing(body) {
  const out = [];
  for (const k of FIELDS) {
    const v = body ? body[k] : null;
    for (const t of Array.isArray(v) ? v : [v]) { const c = missingClaim(t); if (c) out.push({ path: k, text: c }); }
  }
  if (body && typeof body.rock === "string" && rockName(body.rock) !== body.rock.trim().replace(/\.$/, "")) out.push({ path: "rock", text: body.rock });
  return out;
}
