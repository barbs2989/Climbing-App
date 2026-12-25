// lib/db-photo-files.js — a photo's FILE goes when the last thing showing it does.
// Import from "./db.js", which re-exports every public name; import this file only inside the lib/db-*.js files.
import { supabase } from "./supabase";
import { photoStorageKey } from "./db-moderation.js";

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
