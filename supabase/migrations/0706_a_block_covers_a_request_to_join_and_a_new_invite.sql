-- 0706 (owner's decision): a block covers a request to join a crew, and an organizer's own new invites.
--
-- 1. cancel_crew_invites_on_block() (0705) cancelled an unanswered INVITE between a crew's organizer and the other
--    climber. It now cancels a REQUEST TO JOIN still waiting (pending) between the two as well, whichever of them
--    blocks. Everything 0705 says still holds: the block always stands, each crew is cancelled on its own, nobody is
--    told (crew_answer_notice() is silent across a block), and lifting the block brings nothing back.
--
-- 2. guard_crew_invite_not_blocked() (0094, 0498, 0687) asked only whether the invited climber had blocked the
--    organizer. An organizer who has blocked a climber is now refused too, and told why: the block is their own.
--    It is asked only when the inviter is the one signed in. An organizer inviting somebody in the app always is
--    ("join or invite" demands it). A claimed EMAIL invite never is: it is written by the climber claiming it, or while
--    their account is being made, where nothing may raise and no block may be named; 0700 leaves those waiting.
--    Asking to join, and the organizer's own row, keep the rules they had.
--
-- Rows already stored are not touched. Two functions replaced, no trigger changed. To take it back, run the previous
-- versions again: cancel_crew_invites_on_block() from 0705, guard_crew_invite_not_blocked() from 0687.

begin;

create or replace function public.cancel_crew_invites_on_block() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r record;
begin
  for r in
    select m.crew_id, m.user_id
      from crew_members m join crews c on c.id = m.crew_id
     where m.status in ('invited', 'pending')
       and ((c.created_by = new.blocker and m.user_id = new.blocked)
         or (c.created_by = new.blocked and m.user_id = new.blocker))
  loop
    begin
      -- The status is asked again: one accepted a moment ago is a membership, and stays.
      delete from crew_members where crew_id = r.crew_id and user_id = r.user_id and status in ('invited', 'pending');
    exception when others then
      raise warning 'cancel_crew_invites_on_block, crew %: %', r.crew_id, sqlerrm;
    end;
  end loop;
  return null;
end;
$$;

create or replace function public.guard_crew_invite_not_blocked()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_from text;
begin
  -- Someone else did the adding: the invitee must not have blocked the inviter (0094).
  if new.invited_by is not null and new.invited_by <> new.user_id then
    -- The inviter's own block (0706): said plainly, and only ever to them.
    if new.invited_by = auth.uid()
       and exists (select 1 from blocked_users where blocker = new.invited_by and blocked = new.user_id) then
      raise exception 'You’ve blocked this climber. Unblock them to invite them.';
    end if;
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

commit;
