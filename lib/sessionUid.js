import { supabase } from "./supabase.js";

// Who is signed in, from the stored session (no network). Signed out, or with no backend, null.
export async function sessionUid() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return (data && data.session && data.session.user && data.session.user.id) || null;
}
