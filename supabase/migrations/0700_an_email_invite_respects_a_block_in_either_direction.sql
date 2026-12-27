-- 0700: an email invite respects a block in either direction.
--
-- claim_my_crew_email_invites() (run at each sign-in) and claim_crew_email_invites() (run when an account is created)
-- turn an invite sent to an email address into a crew_members row naming the crew's organizer as inviter (0697).
-- private.crew_invite_allowed() asks whether the CLIMBER has blocked the organizer and whether they take the invite.
-- Both claims now also ask whether the ORGANIZER has blocked the climber, the test guard_crew_invite_not_blocked()
-- (0094) makes of a request to join. Such an invite is left unclaimed, as one the climber does not take is: no
-- crew_members row, nothing raised, and the climber's invites to other crews are claimed as usual. The organizer
-- asked is the crew's organizer now (crews.created_by), the person the row would name.
--
-- Asked here, and not in the two shared places, on purpose: crew_invite_allowed() also decides direct invites, and
-- guard_crew_invite_not_blocked() can only RAISE, which would refuse every invite in the claim and, at sign-up, the
-- account itself.
--
-- Everything else is 0697's, word for word. Safe to run twice: create or replace of two functions.
-- To take it back: run 0697's two "create or replace function" statements again, as a new migration.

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
  -- A block by either of the two leaves the invite waiting (0700).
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

  -- As claim_my_crew_email_invites() (0697, 0700). An invite this account does not take, or whose organizer has
  -- blocked it, is left unclaimed, never raised: this runs inside creating the account.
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
