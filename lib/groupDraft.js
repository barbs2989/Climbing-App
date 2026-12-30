// lib/groupDraft.js — the group form's draft, turned into the fields a group is saved with, or into the one thing
// that still has to be fixed. Pure: nothing is written here (lib/useGroupFormActions.js does that).
//
// Each limit is the database's own, so a save is not refused for a length the form allowed.
import { cleanGroupLinks } from "./groupRules.js";
import { regionOfPlace } from "./db";

const MAX = { questions: 5, options: 8, rules: 10 };
const trimmed = (text) => String(text || "").trim();
const clip = (text, max) => trimmed(text).slice(0, max);

/* Rules with no title are blanks the organizer left open. */
function cleanRules(rules) {
  return (rules || [])
    .map(function (r) { return { title: clip(r && r.title, 100), details: clip(r && r.details, 600) }; })
    .filter(function (r) { return r.title; })
    .slice(0, MAX.rules)
    .map(function (r) { return r.details ? r : { title: r.title }; });
}

/* The membership questions: { questions } or { err }. A question with no words is dropped; a multiple-choice one
   needs two different answers. */
function cleanQuestions(questions) {
  const out = [];
  for (const q of questions || []) {
    const prompt = clip(q && q.prompt, 200);
    if (!prompt) continue;
    const question = { prompt: prompt, type: q.type === "choice" ? "choice" : "text", required: !!q.required };
    if (question.type === "choice") {
      const options = [...new Set((q.options || []).map(function (x) { return clip(x, 80); }).filter(Boolean))];
      if (options.length < 2) return { err: "“" + prompt + "” needs at least two answers to choose from." };
      question.options = options.slice(0, MAX.options);
    }
    out.push(question);
  }
  return { questions: out.slice(0, MAX.questions) };
}

/* WHERE IT CLIMBS (0516): a catalog area, or a place typed with its state or province, stored as "Squamish, BC" so
   the state survives in the text. */
function placeFields(draft) {
  if (draft.areaId) {
    const areaRegion = draft.areaRegion || "", location = trimmed(draft.location);
    return { areaId: draft.areaId, areaName: draft.areaName || "", areaRegion: areaRegion, location: location, region: areaRegion || regionOfPlace(location) || null };
  }
  if (draft.placeMode !== "custom") return { err: "Pick where the group climbs, or enter a place yourself." };
  const typed = trimmed(draft.placeText);
  if (!typed) return { err: "Name the place the group climbs." };
  if (!draft.placeState) return { err: "Pick the state or province it is in." };
  const location = typed + ", " + draft.placeState;
  return { areaId: null, areaName: "", areaRegion: "", location: location, region: regionOfPlace(location) || null };
}

/**
 * @param {any} draft  the form's draft
 * @returns {{ err: string, fields?: undefined } | { err?: undefined, fields: any }}
 */
export default function groupDraftFields(draft) {
  const asked = cleanQuestions(draft.questions);
  if (asked.err) return { err: asked.err };
  const links = cleanGroupLinks(draft.links || []);
  if (links.err) return { err: links.err };
  const place = placeFields(draft);
  if (place.err) return { err: place.err };
  return {
    fields: Object.assign({
      name: trimmed(draft.name),
      disciplines: draft.disciplines || [],
      blurb: trimmed(draft.blurb),
      policy: draft.policy || "open",
      eventPolicy: draft.eventPolicy || "anyone",
      invitePolicy: draft.invitePolicy || "members",
      visibility: draft.visibility || "public",
      joinQuestions: asked.questions,
      rules: cleanRules(draft.rules),
      avatarUrl: draft.avatarUrl || "",
      coverUrl: draft.coverUrl || "",
      accent: draft.accent || "",
      announcement: clip(draft.announcement, 300),
      welcomeText: clip(draft.welcomeText, 600),
      links: links.links,
      modTitle: clip(draft.modTitle, 24),
    }, place),
  };
}
