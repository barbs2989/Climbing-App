-- 0669 — a block now covers vouches (audit of vouches, 2026-12-17).
--
-- Found: `vouches` was written in 0038, before blocks existed (0088/0094/0095), and no block
-- migration ever reached it. The Blocked-climbers screen promises a blocked climber cannot
-- message you, add you to a crew or open your profile, but through this table they could still:
--   1. POST A VOUCH ABOUT YOU. `give vouches` checks only auth.uid() = from_id. A blocked climber
--      could write public text under your name onto your profile, and since only the author may
--      delete a vouch you could not take it down. Edits (`reason` is the one writable column) are
--      the same hole, so the guard is on INSERT and UPDATE.
--   2. READ YOUR VOUCHES. `view vouches` was `using (true)`, so someone you blocked, who can no
--      longer open your profile, still read every vouch you received or gave with a plain select.
-- Signed-out readers are unchanged, exactly as for profiles in 0095 (blocking hides you from an
-- ACCOUNT, it does not make a public page private).
--
-- Reuses profile_owner_blocked_me() (0095, SECURITY DEFINER, pinned search_path): a policy that read
-- blocked_users directly would run as the blocked party, who cannot see the row (0088), and enforce
-- nothing. The trigger is DEFINER for the same reason and says nothing about a block, as 0088 and
-- 0094 do not.
create or replace function guard_vouch_not_blocked() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from blocked_users where blocker = new.to_id and blocked = new.from_id) then
    raise exception 'you cannot vouch for this climber';
  end if;
  return new;
end;
$$;

drop trigger if exists vouches_guard_blocked on vouches;
create trigger vouches_guard_blocked before insert or update on vouches
  for each row execute function guard_vouch_not_blocked();

drop policy if exists "view vouches" on vouches;
create policy "view vouches" on vouches for select
  using (
    auth.uid() is null
    or auth.uid() = from_id
    or auth.uid() = to_id
    or (not profile_owner_blocked_me(from_id) and not profile_owner_blocked_me(to_id))
  );
