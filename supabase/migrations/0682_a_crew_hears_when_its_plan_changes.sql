-- 0682 — A CREW HEARS WHEN ITS PLAN CHANGES.
--
-- Owner note, 2026-12-24: go through Crews › Mine as a real climber on an objective with two other real accounts.
-- Three accounts, one climb, start to finish. What the database side got wrong:
--   1. "Send reminder" on an INVITED climber was a line in the crew chat, which only confirmed members can read: the
--      organizer was told "Nudged Blake" and Blake got nothing. crew_remind_invitee() puts it in their bell and on
--      their phone, at most once a day per crew.
--   2. A member who LEFT a crew with a day locked in vanished without a word, and an organizer who DISBANDED one took
--      it off everybody's screen just as quietly. Everyone still in is now told, and so is somebody voted off.
--      In the bell only: nothing waits on their answer (0562, decision 3).
--   3. Gear items live on the row of the member who ADDED them, so when that member left the crew's list lost the
--      item, even one another member was bringing. The list now passes to the organizer.
--   4. The log form says a partner you tag "is asked to confirm the climb", but only a FRIEND was. A crewmate who is
--      not a friend, whom the form tags by itself, was never asked. Both confirmed on one crew now counts too.
--      Points still need a friend: rankable_logs (0568) checks the friendship itself. A "Wasn’t me" from a crewmate
--      now stops the climb counting, which is what the form already says.
--   5. Safety answers are private (0314), so a crewmate's never reached an open screen: all three were ready and two
--      cards still read "waiting on". crews.safety_rev counts changes, never whose, on the row every member hears live.

begin;

alter table public.user_notices drop constraint if exists user_notices_kind_check;
alter table public.user_notices add constraint user_notices_kind_check check (kind = any (array[
  'contribution_approved', 'contribution_rejected', 'contribution_warning', 'contribution_restricted',
  'contribution_banned', 'contribution_reinstated', 'flag_resolved', 'contribution_withdrawn', 'safety_report',
  'group_approved', 'group_event_cancelled',
  'crew_joined', 'crew_request_declined', 'crew_invite_declined',  -- 0681
  'crew_reminder', 'crew_member_left', 'crew_removed', 'crew_disbanded']));

-- 1. the reminder. true = sent; false = this climber was already reminded about this crew today.
create or replace function public.crew_remind_invitee(p_crew uuid, p_user uuid) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid();
  v_place text;
begin
  if me is null then raise exception 'sign in to send a reminder' using errcode = '42501'; end if;
  if not public.is_active_user(me) then
    raise exception 'This account cannot post right now.' using errcode = '42501';
  end if;
  if not exists (select 1 from crew_members m where m.crew_id = p_crew and m.user_id = me and m.status = 'confirmed') then
    raise exception 'only someone in the crew can send a reminder' using errcode = '42501';
  end if;
  -- Locked, so two members reminding at once send one.
  perform 1 from crew_members m where m.crew_id = p_crew and m.user_id = p_user and m.status = 'invited' for update;
  if not found then
    raise exception 'They have already answered this invite.' using errcode = '22023';
  end if;
  if exists (select 1 from user_notices n where n.user_id = p_user and n.kind = 'crew_reminder'
               and n.link ->> 'crew' = p_crew::text and n.created_at > now() - interval '1 day') then
    return false;
  end if;
  -- Somebody they blocked or restricted (0270) reaches them quietly, and is not told so.
  if exists (select 1 from blocked_users b where (b.blocker = p_user and b.blocked = me) or (b.blocker = me and b.blocked = p_user))
     or exists (select 1 from restricted_users r where r.restrictor = p_user and r.restricted = me) then
    return true;
  end if;
  v_place := push_crew_place(p_crew);
  perform _notify(p_user, 'crew_reminder', push_name(me) || ' is waiting for your answer',
                  'You’re invited to the ' || v_place || ' crew. Accept or decline it in Requests.', jsonb_build_object('crew', p_crew));
  if not push_sent_lately(p_user, 'cremind-' || p_crew) then
    perform push_enqueue(p_user, 'crew', me, push_name(me), 'Is waiting for your answer on the ' || v_place || ' crew',
                         '?push=requests', 'cremind-' || p_crew);
  end if;
  return true;
end $$;
revoke all on function public.crew_remind_invitee(uuid, uuid) from public, anon;
grant execute on function public.crew_remind_invitee(uuid, uuid) to authenticated;

-- 2 and 3. somebody who was in is not any more
create or replace function public.crew_member_gone() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid();
  c crews%rowtype;
  v_items text[];
begin
  if old.status is distinct from 'confirmed' then return null; end if;
  select * into c from crews where id = old.crew_id;
  if not found then return null; end if;  -- the crew itself went; crew_disbanded_notice tells everyone

  -- The list belongs to the crew: what they added stays, on the organizer's row. What they were BRINGING goes with them.
  select coalesce(array_agg(g order by i), '{}') into v_items
    from unnest(old.gear_extras) with ordinality u(g, i)
   where not exists (select 1 from crew_members m, unnest(m.gear_extras) x where m.crew_id = old.crew_id and lower(x) = lower(g));
  if cardinality(v_items) > 0 then
    update crew_members m
       set gear_extras = m.gear_extras || v_items,
           gear_wanted = coalesce((select jsonb_object_agg(w.key, w.value) from jsonb_each(old.gear_wanted) w
                                    where w.key = any (select lower(v) from unnest(v_items) v)), '{}'::jsonb) || m.gear_wanted
     where m.crew_id = old.crew_id and m.user_id = c.created_by;
  end if;

  -- A trip that is over is not news.
  if coalesce(c.agreed_date::text, (select max(d) from jsonb_array_elements_text(c.dates) d), '9999') < (current_date - 1)::text then return null; end if;
  if me is not null and me <> old.user_id then
    perform _notify(old.user_id, 'crew_removed', 'You’re no longer on the ' || push_crew_place(c.id) || ' crew',
                    'Most of the crew agreed to the change.', null);
  else
    perform _notify(m.user_id, 'crew_member_left', push_name(old.user_id) || ' left your ' || push_crew_place(c.id) || ' crew',
                    'Check your party size, gear and rides.', jsonb_build_object('crew', c.id))
       from crew_members m where m.crew_id = c.id and m.status = 'confirmed' and m.user_id <> old.user_id;
  end if;
  return null;
exception when others then  -- telling the crew must never stop somebody leaving it
  raise warning 'crew_member_gone: %', sqlerrm;
  return null;
end $$;
revoke all on function public.crew_member_gone() from public, anon, authenticated;
drop trigger if exists crew_member_gone on public.crew_members;
create trigger crew_member_gone after delete on public.crew_members
  for each row execute function public.crew_member_gone();

-- BEFORE the delete: the roster goes with the crew.
create or replace function public.crew_disbanded_notice() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(old.agreed_date::text, (select max(d) from jsonb_array_elements_text(old.dates) d), '9999') < (current_date - 1)::text then return old; end if;
  perform _notify(m.user_id, 'crew_disbanded', 'The ' || push_crew_place(old.id) || ' crew was disbanded',
                  'The organizer ended it, so this trip is off unless you start your own crew.',
                  case when old.agreed_date is null then null else jsonb_build_object('date', old.agreed_date) end)
     from crew_members m where m.crew_id = old.id and m.status = 'confirmed' and m.user_id is distinct from old.created_by;
  return old;
exception when others then  -- telling them must never refuse the delete itself
  raise warning 'crew_disbanded_notice: %', sqlerrm;
  return old;
end $$;
revoke all on function public.crew_disbanded_notice() from public, anon, authenticated;
drop trigger if exists crew_disbanded_notice on public.crews;
create trigger crew_disbanded_notice before delete on public.crews
  for each row execute function public.crew_disbanded_notice();

-- 4. a friend, or somebody who was on a crew with you: both of you said you were in
create or replace function public.log_tag_eligible(author uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select auth.uid() is not null
     and author <> auth.uid()
     and (exists (select 1 from connections c where c.status = 'accepted'
                   and ((c.requester = auth.uid() and c.addressee = author)
                     or (c.addressee = auth.uid() and c.requester = author)))
          or exists (select 1 from crew_members a join crew_members b on b.crew_id = a.crew_id
                      where a.user_id = auth.uid() and a.status = 'confirmed'
                        and b.user_id = author and b.status = 'confirmed'))
     and not exists (select 1 from blocked_users b
                      where (b.blocker = auth.uid() and b.blocked = author)
                         or (b.blocker = author and b.blocked = auth.uid()));
$$;
revoke all on function public.log_tag_eligible(uuid) from public, anon;
grant execute on function public.log_tag_eligible(uuid) to authenticated;

-- 5. safety changes reach the crew's open screens
alter table public.crews add column if not exists safety_rev integer not null default 0;
comment on column public.crews.safety_rev is 'Goes up by one whenever any member answers the safety check or marks themselves ready (0682), so every member''s app asks for the crew''s counts again. Says nothing about who or what.';
create or replace function public.crew_safety_touched() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update crews set safety_rev = safety_rev + 1 where id = coalesce(new.crew_id, old.crew_id);
  return null;
end $$;
revoke all on function public.crew_safety_touched() from public, anon, authenticated;
drop trigger if exists crew_safety_touched on public.crew_safety_answers;
create trigger crew_safety_touched after insert or update or delete on public.crew_safety_answers
  for each row execute function public.crew_safety_touched();

commit;
