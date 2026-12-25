-- 0681 — A CREW'S ANSWER REACHES THE PERSON WAITING ON IT.
--
-- Three climbers walked through finding each other (owner note, 2026-12-24: "test out trying to find partners and
-- crews"). Three answers were given and nobody was told:
--   1. A climber asked to join a crew and was let in. Their bell stayed empty: the crew just turned up on another tab.
--   2. A climber asked and was turned down. Their button went on reading "Requested" for the rest of the visit.
--   3. A climber declined an invite. Declining deletes the row, so the organizer's "Waiting on Riley" silently became
--      "Just you so far".
-- Each is now a notice, as an approved group request has been since 0679. In the bell only: the owner asked for fewer
-- pushes (0660), and a group approval does not push either.
--
-- NOT TOLD: leaving a crew you were in (the roster shows it), an invite the organizer took back, a crew removed whole
-- (its own row is gone, so there is no name to give), an account being deleted, and anything between two climbers
-- where one has blocked the other.

begin;

alter table public.user_notices drop constraint if exists user_notices_kind_check;
alter table public.user_notices add constraint user_notices_kind_check check (kind = any (array[
  'contribution_approved', 'contribution_rejected', 'contribution_warning', 'contribution_restricted',
  'contribution_banned', 'contribution_reinstated', 'flag_resolved', 'contribution_withdrawn', 'safety_report',
  'group_approved', 'group_event_cancelled', 'crew_joined', 'crew_request_declined', 'crew_invite_declined']));

create or replace function public.crew_answer_notice() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_me    uuid := auth.uid();
  v_org   uuid;
  v_place text;
begin
  if v_me is null then return null; end if;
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
                    'They declined your invite, so their spot is open again.', jsonb_build_object('crew', old.crew_id));
  elsif old.status = 'pending' and v_me = v_org then
    perform _notify(old.user_id, 'crew_request_declined', 'You didn’t get a spot on the ' || v_place || ' crew',
                    'Look for another open crew, or start your own.', jsonb_build_object('crew', old.crew_id));
  end if;
  return null;
exception when others then  -- telling somebody must never refuse the answer itself
  raise warning 'crew_answer_notice: %', sqlerrm;
  return null;
end $$;
revoke all on function public.crew_answer_notice() from public, anon, authenticated;

drop trigger if exists crew_members_answer_accepted on public.crew_members;
create trigger crew_members_answer_accepted after update of status on public.crew_members
  for each row when (old.status = 'pending' and new.status = 'confirmed')
  execute function public.crew_answer_notice();
drop trigger if exists crew_members_answer_declined on public.crew_members;
create trigger crew_members_answer_declined after delete on public.crew_members
  for each row when (old.status in ('invited', 'pending'))
  execute function public.crew_answer_notice();

commit;
