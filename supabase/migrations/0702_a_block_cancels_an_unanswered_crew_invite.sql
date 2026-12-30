-- 0702 (owner's decision): when one climber blocks another, an UNANSWERED crew invite between the two is cancelled.
--
-- Unanswered = a crew_members row still 'invited', where one of the two organizes the crew (crews.created_by) and the
-- other is the climber invited. Whichever of them blocks. The row is deleted, as Withdraw invite does, so the spot it
-- held is free again. Lifting the block does not bring it back; the organizer can invite again.
--
-- Not touched: somebody already in (confirmed), a request to join (pending), a crew neither of them organizes, and an
-- email invite nobody has claimed (0700 leaves that waiting). Invites sent before this migration are not repaired.
--
-- NOBODY IS TOLD. crew_answer_notice() is silent between two climbers with a block, and this runs AFTER the block is
-- written, so it sees it. The other delete triggers on crew_members that write to anyone act only on a confirmed row.
--
-- THE BLOCK ALWAYS STANDS. crew_settle_day_after_change() also runs on the delete and may update the crew, whose own
-- rules can refuse. Each crew is therefore cancelled on its own, and one that fails is logged and left as it was.
--
-- Its own trigger, beside 0257's end_connection_on_block(). To take it back:
--   drop trigger blocked_users_cancel_crew_invites on public.blocked_users;
--   drop function public.cancel_crew_invites_on_block();

begin;

create or replace function public.cancel_crew_invites_on_block() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r record;
begin
  for r in
    select m.crew_id, m.user_id
      from crew_members m join crews c on c.id = m.crew_id
     where m.status = 'invited'
       and ((c.created_by = new.blocker and m.user_id = new.blocked)
         or (c.created_by = new.blocked and m.user_id = new.blocker))
  loop
    begin
      -- The status is asked again: an invite accepted a moment ago is a membership, and stays.
      delete from crew_members where crew_id = r.crew_id and user_id = r.user_id and status = 'invited';
    exception when others then
      raise warning 'cancel_crew_invites_on_block, crew %: %', r.crew_id, sqlerrm;
    end;
  end loop;
  return null;
end;
$$;

revoke all on function public.cancel_crew_invites_on_block() from public, anon, authenticated;

drop trigger if exists blocked_users_cancel_crew_invites on public.blocked_users;
create trigger blocked_users_cancel_crew_invites after insert on public.blocked_users
  for each row execute function public.cancel_crew_invites_on_block();

commit;
