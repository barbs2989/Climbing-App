-- 0703 — INVITE MORE CLIMBERS THAN YOU NEED; THE FIRST TO SAY YES ARE IN, AND A FULL CREW HAS NOBODY WAITING ON IT.
--
-- Owner note, 2026-12-30: "What if you invite multiple people to your crew beyond the limit you want? Do the first
-- people who confirm are accepted in the crew and those that don't confirm are removed? I don't want people lingering
-- around as not confirmed when the group already has a full crew of people that are confirmed."
--
-- Until now an unanswered invite HELD a spot (0410, 0415), so a crew of four could never have more than three invites
-- out, and one climber who never answered kept a spot from everyone else. This replaces that rule:
--
--   * ONLY A CONFIRMED MEMBER TAKES A SPOT. Invites, by profile or by email, may go past the size.
--   * THE LAST SPOT CLOSES THE REST. When the confirmed members reach the size, every unanswered invite, email invite
--     and request to join on that crew is deleted, and each climber is told in their bell. The organizer is told how
--     many closed. The same when the organizer makes the crew smaller and that fills it.
--   * A FULL CREW TAKES NOTHING NEW: no invite, no email invite, no request to join.
--   * Two people taking the last spot at once: the crew row is locked first, so one is in and the other is refused.
--     (If each holds what the other waits for, Postgres ends one of them, 40P01; the app asks once more.)
--
-- A size of 0 is still no limit (0499). Crews already full are swept once at the end; a trip that is over says nothing.

begin;

alter table public.user_notices drop constraint if exists user_notices_kind_check;
alter table public.user_notices add constraint user_notices_kind_check check (kind = any (array[
  'contribution_approved', 'contribution_rejected', 'contribution_warning', 'contribution_restricted',
  'contribution_banned', 'contribution_reinstated', 'flag_resolved', 'contribution_withdrawn', 'safety_report',
  'group_approved', 'group_event_cancelled',
  'crew_joined', 'crew_request_declined', 'crew_invite_declined',
  'crew_reminder', 'crew_member_left', 'crew_removed', 'crew_disbanded',
  'crew_full',      -- to a climber whose invite or request closed: the crew filled first
  'crew_filled'])); -- to the organizer: full, and how many closed

-- Is every spot taken by somebody who is in? `p_except` leaves one climber out of the count.
create or replace function public.crew_at_size(p_crew uuid, p_cap int, p_except uuid default null) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(p_cap, 0) > 0
     and (select count(*) from public.crew_members m
           where m.crew_id = p_crew and m.status = 'confirmed' and m.user_id is distinct from p_except) >= p_cap
$$;
revoke all on function public.crew_at_size(uuid, int, uuid) from public, anon, authenticated;

create or replace function public.crew_members_respect_cap() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_cap int;
begin
  if tg_op = 'UPDATE' and (old.status = 'confirmed' or new.status is not distinct from old.status) then
    return new;  -- already in, or nothing changed
  end if;
  if coalesce(current_setting('crew.creator_joins', true), '') = 'on' then
    return new;  -- the organizer's own row
  end if;
  select c.cap into v_cap from public.crews c where c.id = new.crew_id for update;
  if not public.crew_at_size(new.crew_id, v_cap, new.user_id) then
    return new;
  end if;
  -- Claiming an email invite (0070, 0076) as the crew fills: write nothing, and never raise. At sign-up a raise here
  -- would refuse the ACCOUNT.
  if tg_op = 'INSERT' and new.status = 'invited'
     and (auth.uid() = new.user_id or (auth.uid() is null and pg_trigger_depth() > 1)) then
    return null;
  end if;
  raise exception 'This crew is full'
    using errcode = 'P0001', hint = 'Raise the crew''s size to add more climbers.';
end $$;

create or replace function public.crew_email_invites_respect_cap() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_cap int;
begin
  select c.cap into v_cap from public.crews c where c.id = new.crew_id for update;
  if public.crew_at_size(new.crew_id, v_cap) then
    raise exception 'This crew is full'
      using errcode = 'P0001', hint = 'Raise the crew''s size to add more climbers.';
  end if;
  return new;
end $$;

drop function if exists public.crew_spots_held(uuid, uuid, text);

-- Closes everything unanswered on a crew that is full. Does nothing on one that is not.
create or replace function public.crew_close_if_full(p_crew uuid, p_tell_organizer boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c crews%rowtype;
  r record;
  v_place text;
  v_over boolean;
  v_closed int := 0;
  v_emails int := 0;
begin
  select * into c from crews where id = p_crew for update;
  if not found or not public.crew_at_size(p_crew, c.cap) then return; end if;
  v_place := push_crew_place(p_crew);
  v_over := coalesce(c.agreed_date::text, (select max(d) from jsonb_array_elements_text(c.dates) d), '9999') < (current_date - 1)::text;

  -- crew_answer_notice() (0681) would call the organizer's own accept a "no" to everybody else who asked.
  perform set_config('crew.closing_full', 'on', true);
  for r in delete from crew_members m where m.crew_id = p_crew and m.status in ('invited', 'pending') returning m.user_id, m.status loop
    v_closed := v_closed + 1;
    if not v_over and not exists (select 1 from blocked_users b where (b.blocker = c.created_by and b.blocked = r.user_id)
                                                                   or (b.blocker = r.user_id and b.blocked = c.created_by)) then
      perform _notify(r.user_id, 'crew_full', 'The ' || v_place || ' crew is full',
                      case when r.status = 'invited' then 'The spots went to the first climbers to say yes, so your invite is closed.'
                           else 'The spots are taken, so your request to join is closed.' end,
                      jsonb_build_object('crew', p_crew));
    end if;
  end loop;
  perform set_config('crew.closing_full', 'off', true);

  delete from crew_email_invites e where e.crew_id = p_crew and e.claimed_by is null;
  get diagnostics v_emails = row_count;
  v_closed := v_closed + v_emails;

  if v_closed > 0 and p_tell_organizer and not v_over then
    perform _notify(c.created_by, 'crew_filled', 'Your ' || v_place || ' crew is full',
                    case when v_closed = 1 then '1 invite or request nobody had answered was closed.'
                         else v_closed || ' invites and requests nobody had answered were closed.' end,
                    jsonb_build_object('crew', p_crew));
  end if;
end $$;
revoke all on function public.crew_close_if_full(uuid, boolean) from public, anon, authenticated;

create or replace function public.crew_member_fills_crew() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' or old.status is distinct from 'confirmed' then
    perform public.crew_close_if_full(new.crew_id, true);
  end if;
  return null;
end $$;
revoke all on function public.crew_member_fills_crew() from public, anon, authenticated;
drop trigger if exists crew_members_fill_crew on public.crew_members;
create trigger crew_members_fill_crew after insert or update of status on public.crew_members
  for each row when (new.status = 'confirmed') execute function public.crew_member_fills_crew();

-- A smaller size. The organizer has just been asked about this in the app, so they are not told again.
create or replace function public.crew_size_fills_crew() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.crew_close_if_full(new.id, false);
  return null;
end $$;
revoke all on function public.crew_size_fills_crew() from public, anon, authenticated;
drop trigger if exists crews_size_fills_crew on public.crews;
create trigger crews_size_fills_crew after update of cap on public.crews
  for each row when (new.cap is distinct from old.cap) execute function public.crew_size_fills_crew();

-- 0681's function, unchanged but for its first line.
create or replace function public.crew_answer_notice() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_me    uuid := auth.uid();
  v_org   uuid;
  v_place text;
begin
  if v_me is null or coalesce(current_setting('crew.closing_full', true), '') = 'on' then return null; end if;
  select c.created_by into v_org from crews c where c.id = old.crew_id;
  if v_org is null or v_org = old.user_id then return null; end if;
  if not exists (select 1 from profiles p where p.id = old.user_id) then return null; end if;
  if exists (select 1 from blocked_users b where (b.blocker = v_org and b.blocked = old.user_id)
                                              or (b.blocker = old.user_id and b.blocked = v_org)) then return null; end if;
  v_place := push_crew_place(old.crew_id);

  if tg_op = 'UPDATE' then
    if v_me = old.user_id then return null; end if;
    perform _notify(old.user_id, 'crew_joined', 'You’re in the ' || v_place || ' crew',
                    'Your request to join was accepted.', jsonb_build_object('crew', old.crew_id));
  elsif old.status = 'invited' and v_me = old.user_id then
    perform _notify(v_org, 'crew_invite_declined', push_name(old.user_id) || ' can’t join your ' || v_place || ' crew',
                    'They declined your invite.', jsonb_build_object('crew', old.crew_id));
  elsif old.status = 'pending' and v_me = v_org then
    perform _notify(old.user_id, 'crew_request_declined', 'You didn’t get a spot on the ' || v_place || ' crew',
                    'Look for another open crew, or start your own.', jsonb_build_object('crew', old.crew_id));
  end if;
  return null;
exception when others then  -- telling somebody must never refuse the answer itself
  raise warning 'crew_answer_notice: %', sqlerrm;
  return null;
end $$;

-- Crews that are full today with somebody still waiting on them.
do $$
declare r record;
begin
  for r in select c.id from public.crews c
            where public.crew_at_size(c.id, c.cap)
              and (exists (select 1 from public.crew_members m where m.crew_id = c.id and m.status in ('invited', 'pending'))
                or exists (select 1 from public.crew_email_invites e where e.crew_id = c.id and e.claimed_by is null)) loop
    perform public.crew_close_if_full(r.id, true);
  end loop;
end $$;

commit;
