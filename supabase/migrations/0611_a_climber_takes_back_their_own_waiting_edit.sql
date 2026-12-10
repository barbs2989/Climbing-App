-- 0611: a climber can take back, or replace, their OWN waiting edit.
--
-- Owner, 2026-12-09 (design review of route-field editing): "a climber can withdraw or replace their own
-- waiting edit, with no strike. A new value for the same field replaces the waiting one."
--
-- Until now neither was possible:
--   * the DELETE policy on contributions covers a climber's own photo, pairing and sun vote only, so a
--     field edit sent with a typo sat in the owner's queue until it was decided, and a turn-down of it
--     counted as a strike;
--   * the edit sheet has told the sender "Sending another value replaces it" since 0351, and nothing made
--     that true: the second row was added beside the first, and the Review desk showed both.
--
-- Two pieces, both narrow:
--   1. withdraw_my_field_edit(id): deletes ONE row, and only when it is the caller's own, kind 'field' and
--      still 'pending'. A decided row (approved or rejected) is history and stays. No strike, no notice.
--   2. trg_contribution_replaces_own_waiting (AFTER INSERT): a new field edit removes the SAME climber's
--      other pending rows for the same field of the same route or area. Other climbers' rows are never
--      touched, so the desk's clustering of independent agreement is unchanged.
--
-- The policies are untouched: a climber still cannot DELETE from the table directly, so nothing but these
-- two definer functions can remove a field row, and neither can reach a decided row or another climber's.

begin;

create or replace function public.withdraw_my_field_edit(p_id uuid) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); n integer;
begin
  if me is null then
    raise exception 'Sign in to take back an edit.' using errcode = '42501';
  end if;
  delete from public.contributions c
   where c.id = p_id and c.kind = 'field' and c.status = 'pending' and c.contributor = me::text;
  get diagnostics n = row_count;
  if n = 0 then
    raise exception 'That edit is no longer waiting, so it cannot be taken back.' using errcode = 'P0001';
  end if;
  return true;
end;
$$;
revoke all on function public.withdraw_my_field_edit(uuid) from public, anon;
grant execute on function public.withdraw_my_field_edit(uuid) to authenticated;
comment on function public.withdraw_my_field_edit(uuid) is
  '0611: the caller takes back ONE of their own waiting field edits (kind field, status pending). No strike.';

create or replace function public.contribution_replaces_own_waiting() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from public.contributions c
   where c.id <> new.id
     and c.kind = 'field' and c.status = 'pending'
     and c.contributor = new.contributor
     and c.field = new.field
     and c.route_id is not distinct from new.route_id
     and c.area_id  is not distinct from new.area_id;
  return null;
end;
$$;
revoke all on function public.contribution_replaces_own_waiting() from public, anon, authenticated;

drop trigger if exists trg_contribution_replaces_own_waiting on public.contributions;
create trigger trg_contribution_replaces_own_waiting
  after insert on public.contributions
  for each row
  when (new.kind = 'field' and new.field is not null and new.contributor is not null and new.status = 'pending')
  execute function public.contribution_replaces_own_waiting();

commit;
