-- 0691 — a block stops what the VOUCHER writes, not every write to the vouch (vouch audit, 2026-12-25).
--
-- Found by reading: 0669's guard is a BEFORE INSERT OR UPDATE trigger that raises whenever the
-- receiver has blocked the voucher, whatever the update is. But a vouch row is also updated by
-- things that are not the voucher speaking:
--   1. THE LOG IT RESTS ON IS DELETED. vouches.log_id is ON DELETE SET NULL (0640), an update of the
--      vouch. Under a block that update raised "you cannot vouch for this climber", so the voucher
--      could not delete their OWN log, and the error told them they had been blocked. 0640's
--      vouch_rules allows exactly this update ("or a vouch would stop its own log being deleted");
--      this trigger ran beside it and refused.
--   2. THE TEAM HOLDS OR REMOVES THE VOUCH (_set_content_moderation), or removes everything a banned
--      climber posted (update vouches ... where from_id = p_user). One receiver who had blocked that
--      climber aborted the whole action, and a climber people block is the one it is for.
--   3. THE RECEIVER HIDES IT (hidden_at).
-- The guard now refuses only what 0669 meant to refuse: a NEW vouch, new WORDS, or pointing the vouch
-- at ANOTHER climb. An update that leaves the words alone and at most clears the climb goes through.
create or replace function guard_vouch_not_blocked() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'UPDATE'
     and new.reason is not distinct from old.reason
     and new.from_id is not distinct from old.from_id
     and new.to_id is not distinct from old.to_id
     and (new.log_id is null or new.log_id is not distinct from old.log_id)
     and (new.trip_crew is null or new.trip_crew is not distinct from old.trip_crew)
     and (new.trip_date is null or new.trip_date is not distinct from old.trip_date) then
    return new;
  end if;
  if exists (select 1 from blocked_users where blocker = new.to_id and blocked = new.from_id) then
    raise exception 'you cannot vouch for this climber';
  end if;
  return new;
end;
$$;
