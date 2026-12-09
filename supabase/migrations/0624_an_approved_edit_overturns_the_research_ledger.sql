-- 0624: an edit the owner APPROVES overturns the research ledger's record of that field.
--
-- Owner, 2026-12-09 (design review of route-field editing): "your approval overturns the ledger, in the same
-- step": the ledger row takes the approved value with the old value and its evidence kept as history, it
-- stays locked, the routes column is written (0623), and taking the approval back restores all of it.
--
-- Why it is needed. route_field_evidence (0437) is what research batches read: enrich:apply refuses to change
-- a locked field, and checks a batch's value against what the column holds. An approval the ledger never
-- heard of left two records disagreeing: the page showed the climber's value, the ledger still held the old
-- one with its evidence, and the next research agent saw a locked field whose evidence contradicted the
-- page, which is the "next agent fixed it differently" problem the ledger was built to end. Since 0622 a
-- climber can correct a LOCKED field, so this is no longer rare.
--
-- What happens to a route's ledger rows for the column an approved edit maps to (contribution_fields):
--   * the field is WRITTEN to its column (0623's allow-list, or the grade) and the column now holds the
--     approved value: the row takes that value, method 'owner', and stays locked if it was locked. A row
--     that was unconfirmed or disputed keeps its level (never-lock fields and paragraphs stay unlocked).
--   * the field is OVERLAY-ONLY (waypoints, the rappel table, the rack…) or the write was refused: the
--     column still holds the old value, so the ledger's value stays; a locked row becomes 'disputed', which
--     tells the next batch that the page and the column disagree here. Per-pin rows ('waypoints/<pin>')
--     follow their column.
--   * either way the previous state goes onto the row's history with `overturned_by` = the contribution.
-- Taking the approval back (withdraw_approval) pops that history entry and puts the row back, skipping any
-- owner state whose own approval has since been taken back.
--
-- A route with no ledger row for the field gets none: route_field_confidence's 'Approved by ClimbMatch' row
-- already locks it, and enrich:apply refuses to overwrite an approved fix (0623).
--
-- Third piece: a locked ledger row is mirrored into route_field_confidence only while no owner-set row is in
-- the way (0437). When that owner row is later deleted (withdraw_approval, or Unlock on the desk's Locks
-- tab), nothing put the mirror back, so a ledger-locked field silently read as unlocked. A delete trigger
-- now re-mirrors it.
--
-- Trigger order on contributions (same event, by name): trg_contribution_applies_agreed_grade and
-- trg_contribution_applies_approved_route_field write the column first; trg_contribution_overturns_ledger
-- runs after them and reads it.

begin;

create or replace function public._ledger_follow_approval() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  col text; wcol text; raw jsonb; expected jsonb; cur jsonb; written boolean := false;
  e route_field_evidence; h jsonb;
begin
  if new.kind <> 'field' or new.route_id is null or new.field is null then return null; end if;
  select cf.column_name into col from contribution_fields cf where cf.form_key = new.field;
  if col is null then return null; end if;

  -- One approval call can approve several climbers' rows (p_also), and the desk groups values that are
  -- close, not identical. Row triggers run once the whole UPDATE is done, so every row is approved by now:
  -- only the row apply_approved_route_field wrote to the column (the latest approved) speaks for the
  -- ledger. Without this each row pushed its own history entry and the losers marked the row disputed.
  if new.id is distinct from (
       select c.id from contributions c
        where c.route_id = new.route_id and c.kind = 'field' and c.field = new.field and c.status = 'approved'
        order by c.reviewed_at desc nulls last, c.created_at desc limit 1) then
    return null;
  end if;

  raw  := coalesce(new.applied_value, new.value);
  wcol := case when new.field = 'grade' then 'grade' else _route_field_column(new.field) end;
  if wcol is not null and wcol = col then
    expected := case when new.field = 'grade' then raw else _route_field_to_column(new.field, raw) end;
    cur      := _route_column_value(new.route_id, col);
    written  := expected is not null and cur is not distinct from expected;
  end if;

  for e in select * from route_field_evidence x
            where x.route_id = new.route_id and (x.field = col or left(x.field, length(col) + 1) = col || '/')
            for update loop
    h := jsonb_build_object('value', e.value, 'method', e.method, 'level', e.level, 'evidence', e.evidence,
                            'expires_at', e.expires_at, 'batch', e.batch,
                            'replaced_at', now(), 'overturned_by', new.id);
    if written and e.field = col then
      update route_field_evidence
         set value = cur, method = 'owner',
             level = case when e.level in ('locked', 'locked-1src') then 'locked' else e.level end,
             evidence = jsonb_build_array(jsonb_build_object('owner', true, 'contribution', new.id,
                          'fact', 'Approved on the Review desk', 'approved_at', now())),
             expires_at = null, history = e.history || jsonb_build_array(h), batch = 'owner-approval', set_at = now()
       where route_id = e.route_id and field = e.field;
    elsif e.level in ('locked', 'locked-1src') then
      update route_field_evidence
         set level = 'disputed', history = e.history || jsonb_build_array(h), set_at = now()
       where route_id = e.route_id and field = e.field;
    end if;
  end loop;
  return null;
end;
$$;
revoke all on function public._ledger_follow_approval() from public, anon, authenticated;

create or replace function public._ledger_follow_withdrawal() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  col text; e route_field_evidence; hist jsonb; h jsonb; n int; mine boolean; still boolean;
  rid uuid; rraw jsonb; val jsonb;
begin
  if old.kind <> 'field' or old.route_id is null or old.field is null then return null; end if;
  select cf.column_name into col from contribution_fields cf where cf.form_key = old.field;
  if col is null then return null; end if;
  -- another approved edit of a field that maps to this column is still on the page
  select exists (select 1 from contributions c join contribution_fields cf on cf.form_key = c.field
                  where c.id <> old.id and c.route_id = old.route_id and c.kind = 'field'
                    and c.status = 'approved' and cf.column_name = col) into still;

  for e in select * from route_field_evidence x
            where x.route_id = old.route_id and (x.field = col or left(x.field, length(col) + 1) = col || '/')
            for update loop
    n := jsonb_array_length(e.history);
    hist := e.history;

    if e.method = 'owner' and e.evidence -> 0 ->> 'contribution' = old.id::text then
      -- The row holds THIS approval's value. Earlier approvals' own states, stacked under it, are dropped:
      -- whichever approval still stands is re-derived just below. (An 'owner' state that names no
      -- contribution was set by hand and is a state to return to, so it is kept.)
      loop
        n := jsonb_array_length(hist);
        exit when n = 0;
        h := hist -> (n - 1);
        exit when not (h ->> 'overturned_by' is not null and h ->> 'method' = 'owner'
                       and h -> 'evidence' -> 0 ->> 'contribution' is not null);
        hist := hist - (n - 1);
      end loop;

      -- Another approved edit of this field still stands (an older approval, or the other rows of one
      -- approval call): the column is about to hold ITS value, so the ledger row becomes that approval's.
      select c.id, coalesce(c.applied_value, c.value) into rid, rraw
        from contributions c
       where c.id <> old.id and c.route_id = old.route_id and c.kind = 'field' and c.field = old.field
         and c.status = 'approved'
       order by c.reviewed_at desc nulls last, c.created_at desc limit 1;
      if found then
        val := case when old.field = 'grade' then rraw else _route_field_to_column(old.field, rraw) end;
        if val is not null then
          update route_field_evidence
             set value = val,
                 evidence = jsonb_build_array(jsonb_build_object('owner', true, 'contribution', rid,
                              'fact', 'Approved on the Review desk', 'approved_at', now())),
                 history = hist, set_at = now()
           where route_id = e.route_id and field = e.field;
          continue;
        end if;
      end if;
      mine := true;
    elsif e.level = 'disputed' and n > 0 and (e.history -> (n - 1)) ->> 'overturned_by' is not null then
      mine := not still;                                        -- disputed by an approval; none is left
    else
      mine := false;
    end if;
    continue when not mine;

    -- Return to the state this approval replaced, when the top of the history is one an approval pushed.
    n := jsonb_array_length(hist);
    continue when n = 0;
    h := hist -> (n - 1);
    continue when h ->> 'overturned_by' is null;                -- a research batch's own history: leave it
    update route_field_evidence
       set value = case when jsonb_typeof(h -> 'value') = 'null' then null else h -> 'value' end,
           method = h ->> 'method', level = h ->> 'level', evidence = h -> 'evidence',
           expires_at = (h ->> 'expires_at')::timestamptz, batch = h ->> 'batch',
           history = hist - (n - 1), set_at = now()
     where route_id = e.route_id and field = e.field;
  end loop;
  return null;
end;
$$;
revoke all on function public._ledger_follow_withdrawal() from public, anon, authenticated;

drop trigger if exists trg_contribution_overturns_ledger on public.contributions;
create trigger trg_contribution_overturns_ledger
  after update of status on public.contributions
  for each row when (new.status = 'approved' and old.status is distinct from 'approved')
  execute function public._ledger_follow_approval();

drop trigger if exists trg_contribution_restores_ledger on public.contributions;
create trigger trg_contribution_restores_ledger
  after update of status on public.contributions
  for each row when (old.status = 'approved' and new.status is distinct from 'approved')
  execute function public._ledger_follow_withdrawal();

-- A locked ledger row shows as High again when the owner-set row that hid its mirror is deleted.
create or replace function public._ledger_remirror_after_unlock() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare m text;
begin
  -- Only an OWNER-set row hid a mirror. Deleting the mirror row itself (set_by null) is the owner's
  -- Unlock of a research lock on the desk's Locks tab, and must stay deleted: re-mirroring it made Unlock
  -- a no-op that still said the field was back to its computed level.
  if old.set_by is null then return null; end if;
  select e.method into m
    from route_field_evidence e join contribution_fields cf on cf.column_name = split_part(e.field, '/', 1)
   where e.route_id = old.route_id and cf.form_key = old.field and e.level in ('locked', 'locked-1src')
   order by e.set_at desc limit 1;
  if m is not null then
    insert into route_field_confidence (route_id, field, level, reason, set_by, set_at)
    values (old.route_id, old.field, 'high', 'research: ' || m, null, now())
    on conflict (route_id, field) do nothing;
  end if;
  return null;
end;
$$;
revoke all on function public._ledger_remirror_after_unlock() from public, anon, authenticated;

drop trigger if exists trg_route_field_confidence_remirror on public.route_field_confidence;
create trigger trg_route_field_confidence_remirror
  after delete on public.route_field_confidence
  for each row execute function public._ledger_remirror_after_unlock();

commit;
