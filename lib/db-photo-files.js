// lib/db-photo-files.js — a photo's FILE goes when the last thing showing it does.
// Import from "./db.js", which re-exports every public name; import this file only inside the lib/db-*.js files.
// It imports no other data-layer file, so photos, logs, groups and moderation can all use it (check:db-import-cycles).
import { supabase } from "./supabase";

// Replacing your avatar, taking a photo off a log or a group, deleting a log or a post: the row stopped pointing at
// the file and the file stayed in the public bucket, open to anyone still holding its address. Call this AFTER the
// write landed, with the addresses it let go of. my_unused_photos() (0688) answers which of them nothing points at any
// more, so an address handed here by mistake, or still used somewhere else, keeps its file.
// Never throws and is never waited on: the write it follows has succeeded, and a file left behind shows nowhere.
export async function removeUnusedPhotoFiles(urls) {
  try {
    if (!supabase) return;
    const keys = [...new Set((urls || []).map((u) => photoStorageKey(typeof u === "string" ? u.split("?")[0] : null)).filter(Boolean))];
    if (!keys.length) return;
    const { data, error } = await supabase.rpc("my_unused_photos", { p_keys: keys });
    if (error) throw error;
    if (Array.isArray(data) && data.length) await supabase.storage.from("topo-photos").remove(data);
  } catch (_e) { /* the file stays; nothing on screen depends on it */ }
}
// The addresses in a photos column: plain strings, or { url } objects.
export const photoUrlsIn = (photos) => (Array.isArray(photos) ? photos : []).map((p) => (p && typeof p === "object" ? p.url : p)).filter((u) => typeof u === "string");

// The storage object key behind one of our public photo URLs. Everything after
// `/topo-photos/` IS the object key -- getPublicUrl only appends -- so this is the reversal of
// a known transformation rather than a guess at a URL shape.
//
// Returns null for anything that is not one of ours, which is what a `blob:` preview and a
// seed https:// photo both look like. A caller must read null as "there is no object of ours
// to remove", never as a key it can pass on.
export function photoStorageKey(url) {
  const marker = "/topo-photos/";
  const at = typeof url === "string" ? url.indexOf(marker) : -1;
  return at >= 0 ? decodeURIComponent(url.slice(at + marker.length)) : null;
}
