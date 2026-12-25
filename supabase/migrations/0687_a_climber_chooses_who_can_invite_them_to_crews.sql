-- 0687 (owner, 2026-12-25: "build the crew invite control"): Settings -> Privacy & safety -> Who can invite you to
-- crews: Everyone (the default, as before), My friends, or Nobody. The control was drawn behind a flag since 2026-07
-- because nothing enforced it; here the database does, as 0267 does for friend requests.
--
-- An invite reaches crew_members two ways, and both ask the same test, private.crew_invite_allowed():
--   1. the organizer adds a climber: guard_crew_invite_not_blocked(), the BEFORE INSERT trigger that already refuses a
--      block (0094, 0498). Asking to join, and the creator's own row, are not invites and are untouched.
--   2. an invite sent to an EMAIL, claimed when that climber signs in: claim_my_crew_email_invites(). The claim writes
--      the row as the climber, so the trigger reads it as their own act and never saw who invited them. That also let a
--      climber somebody had BLOCKED invite them by email. A refused invite is left unclaimed: the organizer's list
--      keeps showing it as waiting, exactly as an invite nobody has answered.
-- claim_crew_email_invites(), which runs at sign-up, is not changed: a new account has no setting and no blocks yet.
-- An invite already sent stays; the setting is about new ones.

begin;

alter table public.profiles add column if not exists crew_invites_from text not null default 'everyone';
alter table public.profiles drop constraint if exists profiles_crew_invites_from_chk;
alter table public.profiles add constraint profiles_crew_invites_from_chk check (crew_invites_from in ('everyone', 'friends', 'nobody'));
comment on column public.profiles.crew_invites_from is
  'Who may invite this climber to a crew: everyone, friends or nobody. Enforced by private.crew_invite_allowed(); readable by its owner alone (0687).';

create or replace function private.crew_invite_allowed(p_inviter uuid, p_invitee uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select not exists (select 1 from blocked_users b where b.blocker = p_invitee and b.blocked = p_inviter)
     and case (select p.crew_invites_from from profiles p where p.id = p_invitee)
           when 'nobody' then false
           when 'friends' then are_friends(p_inviter, p_invitee)
           else true
         end;
$$;
revoke all on function private.crew_invite_allowed(uuid, uuid) from public, anon, authenticated;

create or replace function public.guard_crew_invite_not_blocked()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_from text;
begin
  -- Someone else did the adding: the invitee must not have blocked the inviter (0094).
  if new.invited_by is not null and new.invited_by <> new.user_id then
    if exists (select 1 from blocked_users where blocker = new.user_id and blocked = new.invited_by) then
      -- Says nothing about a block, exactly as the message guard does not.
      raise exception 'this climber cannot be added to your crew';
    end if;
    -- ...and must take invites from them (0687).
    if not private.crew_invite_allowed(new.invited_by, new.user_id) then
      select crew_invites_from into v_from from profiles where id = new.user_id;
      if v_from = 'friends' then
        raise exception 'This climber only takes crew invites from friends.';
      end if;
      raise exception 'This climber isn’t taking crew invites.';
    end if;
  end if;
  -- The climber added themselves (a request to join): the crew's organizer must not have blocked them.
  if (new.invited_by is null or new.invited_by = new.user_id) and exists (
    select 1 from crews c join blocked_users b on b.blocker = c.created_by and b.blocked = new.user_id
    where c.id = new.crew_id
  ) then
    raise exception 'this crew is not taking your request';
  end if;
  return new;
end;
$$;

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

  insert into public.crew_members (crew_id, user_id, status, note)
  select i.crew_id, v_uid, 'invited', coalesce(i.note, '')
    from public.crew_email_invites i
   where lower(i.email) = v_email
     and i.claimed_by is null
     and private.crew_invite_allowed(i.invited_by, v_uid)
  on conflict (crew_id, user_id) do nothing;

  update public.crew_email_invites i
     set claimed_by = v_uid, claimed_at = now()
   where lower(i.email) = v_email
     and i.claimed_by is null
     and private.crew_invite_allowed(i.invited_by, v_uid);

  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

commit;
