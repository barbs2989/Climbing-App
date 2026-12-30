-- 0697: a crew's email invites are read by its CONFIRMED members, and an email invite that becomes a crew invite
-- names the crew's organizer as its inviter, so it can be accepted.
--
-- 1. crew_email_invites, "crew or invitee can read email invites" (0070). The crew's side of the rule now asks for
--    a confirmed crew_members row. The inviter still reads the invites they sent, and the account holding the
--    invited address still reads the invite addressed to it. Nobody gains a read.
--
-- 2. claim_my_crew_email_invites() (0076, 0427, 0687; run at each sign-in) and claim_crew_email_invites() (0070,
--    0427; run when an account is created) turn an email invite into a crew_members row with status 'invited'.
--    Neither said who invited, so crew_members.invited_by took its default: the claiming climber, or nobody at
--    sign-up. "member updates own membership" (0086) lets a climber confirm only a row whose invited_by is the
--    crew's organizer, so the invite showed under Requests and Accept was refused.
--    Both now write the crew's organizer (crews.created_by) as the inviter. Only the organizer can send an email
--    invite, and 0474's hand-over already moves the outstanding ones to the new organizer, so that is who invited.
--
--    With an inviter on the row, guard_crew_invite_not_blocked() (0687) reads it as an invite and RAISES for one the
--    climber does not take. So each claim asks the same test first, of the same person the row will name
--    (private.crew_invite_allowed(organizer, climber)), and leaves a refused invite unclaimed: the organizer's list
--    keeps showing it as waiting, exactly as 0687 left it. That matters most at sign-up, where the claim runs inside
--    creating the account and must never raise.
--
-- No rows need repairing: on 2026-12-26 no email invite on the live database had been claimed yet.
-- Safe to run twice: drop/create of one policy, create or replace of two functions.

begin;

drop policy if exists "crew or invitee can read email invites" on public.crew_email_invites;
create policy "crew or invitee can read email invites" on public.crew_email_invites for select using (
  invited_by = (select auth.uid())
  or exists (select 1 from public.crew_members m
              where m.crew_id = crew_email_invites.crew_id
                and m.user_id = (select auth.uid())
                and m.status = 'confirmed')
  or lower(email) = lower(coalesce((select auth.jwt()) ->> 'email', ''))
);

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
  on conflict (crew_id, user_id) do nothing;

  update public.crew_email_invites i
     set claimed_by = v_uid, claimed_at = now()
    from public.crews c
   where c.id = i.crew_id
     and lower(i.email) = v_email
     and i.claimed_by is null
     and c.created_by is not null
     and private.crew_invite_allowed(c.created_by, v_uid);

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
  on conflict (crew_id, user_id) do nothing;

  update public.crew_email_invites i
     set claimed_by = new.id, claimed_at = now()
    from public.crews c
   where c.id = i.crew_id
     and lower(i.email) = lower(new.email)
     and i.claimed_by is null
     and c.created_by is not null
     and private.crew_invite_allowed(c.created_by, new.id);

  return new;
end;
$$;

commit;
