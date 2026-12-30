// lib/isUid.js — is this id a real account's id (a uuid)? A climber on a build with no database, and "me" (0),
// have other ids, and nothing is written to the database for them.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** @param {unknown} v */
export function isUid(v) {
  return typeof v === "string" && UUID.test(v);
}
