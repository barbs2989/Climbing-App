-- 0700: claiming an email invite asks both sides of a block.
--
-- Since 0697 the crew invite an email invite becomes names the crew's organizer as inviter, so
-- guard_crew_invite_not_blocked() reads it as an invite and asks only the climber's side. Both claims now ask the
-- organizer's side as well, as a request to join always has. An invite either side does not want stays waiting:
-- nothing is raised, so the climber's other invites are still claimed and creating an account never fails.
--
-- No rows need repairing: on 2026-12-26 no email invite on the live database had been claimed yet.
-- Safe to run twice: create or replace of the two functions 0697 wrote, with that one condition added.

begin;

create or replace function public.claim_my_crew_email_invites()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid   uuid := auth.uid();
  v_email text;
  v_n     integer := 0;
begin
  if v_uid is null or not public.is_active_user(v_uid) then
    return 0;
  end if;

  -- Authoritative: the account's own email, not the JWT claim (which can be
  -- absent depending on how the session was minted).
  select lower(email) into v_email from auth.users where id = v_uid and email_confirmed_at is not null;
  if v_email is null or v_email = '' then
    return 0;
  end if;

  -- The inviter is the crew's organizer (0697): the row can then be accepted, and the invite test is asked of them.
  insert into public.crew_members (crew_id, user_id, status, note, invited_by)
  select i.crew_id, v_uid, 'invited', coalesce(i.note, ''), c.created_by
    from public.crew_email_invites i
    join public.crews c on c.id = i.crew_id
   where lower(i.email) = v_email
     and i.claimed_by is null
     and c.created_by is not null
     and private.crew_invite_allowed(c.created_by, v_uid)
     and not exists (select 1 from public.blocked_users b where b.blocker = c.created_by and b.blocked = v_uid)
  on conflict (crew_id, user_id) do nothing;

  update public.crew_email_invites i
     set claimed_by = v_uid, claimed_at = now()
    from public.crews c
   where c.id = i.crew_id
     and lower(i.email) = v_email
     and i.claimed_by is null
     and c.created_by is not null
     and private.crew_invite_allowed(c.created_by, v_uid)
     and not exists (select 1 from public.blocked_users b where b.blocker = c.created_by and b.blocked = v_uid);

  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

create or replace function public.claim_crew_email_invites()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.email_confirmed_at is null then return new; end if;

  -- As claim_my_crew_email_invites() (0697). An invite this account does not take is left unclaimed, never raised:
  -- this runs inside creating the account.
  insert into public.crew_members (crew_id, user_id, status, note, invited_by)
  select i.crew_id, new.id, 'invited', coalesce(i.note, ''), c.created_by
    from public.crew_email_invites i
    join public.crews c on c.id = i.crew_id
   where lower(i.email) = lower(new.email)
     and i.claimed_by is null
     and c.created_by is not null
     and private.crew_invite_allowed(c.created_by, new.id)
     and not exists (select 1 from public.blocked_users b where b.blocker = c.created_by and b.blocked = new.id)
  on conflict (crew_id, user_id) do nothing;

  update public.crew_email_invites i
     set claimed_by = new.id, claimed_at = now()
    from public.crews c
   where c.id = i.crew_id
     and lower(i.email) = lower(new.email)
     and i.claimed_by is null
     and c.created_by is not null
     and private.crew_invite_allowed(c.created_by, new.id)
     and not exists (select 1 from public.blocked_users b where b.blocker = c.created_by and b.blocked = new.id);

  return new;
end;
$$;

commit;
