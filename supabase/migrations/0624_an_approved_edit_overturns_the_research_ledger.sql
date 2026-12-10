-- 0624: an edit that is APPROVED overturns the research ledger's record of that field.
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
-- ON APPROVAL (a trigger, after 0623 has written the column), for the route's ledger rows of the column the
-- edited field maps to (contribution_fields):
--   * only the row that WINS the column speaks (the latest approved; one approve call can approve several
--     climbers' rows, and 0622 stamps the one the reviewer picked last);
--   * the field is WRITTEN (0623's allow-list, or the grade) and the column now holds the approved value:
--     the row takes that value, method 'owner', evidence naming the contribution and who approved it
--     (owner / reviewer / ai). It is 'locked' if it was locked, or was only 'disputed' by an earlier
--     approval over a locked row; an unconfirmed row keeps its level (never-lock fields, paragraphs);
--   * the field is OVERLAY-ONLY (waypoints, the rappel table, the rack…) or the column refused the write:
--     the column still holds the old value, so the ledger's value stays and a locked row becomes
--     'disputed', which tells the next batch that the page and the column disagree here. Per-pin rows
--     ('waypoints/<pin>') follow their column;
--   * the previous state goes onto the row's history with `overturned_by` = the contribution.
--
-- ON TAKING AN APPROVAL BACK (_ledger_after_withdrawal, called by withdraw_approval as its LAST step, so it
-- reads the column as that function left it):
--   * the row holds this approval's value: if another approved edit of the field now sits in the column,
--     the row becomes that approval's; if one still stands but is not in the column, the row returns to
--     the record underneath, marked disputed; with none left it returns to that record as it was;
--   * the row was disputed by approvals and none is left: it returns to the record underneath;
--   * a locked row a batch wrote AFTER the approval, agreeing with it, no longer matches the column: it is
--     marked disputed.
--   An 'owner' state that names no contribution was set by hand and is a state to return to.
--
-- A route with no ledger row for the field gets none: route_field_confidence's 'Approved by ClimbMatch' row
-- already locks it, and enrich:apply refuses to overwrite an approved fix (0623).
--
-- Third piece: a locked ledger row is mirrored into route_field_confidence only while no owner-set row is in
-- the way (0437). When that OWNER row is later deleted (withdraw_approval, or Unlock of a hand-set level),
-- nothing put the mirror back, so a ledger-locked field silently read as unlocked. A delete trigger now
-- re-mirrors it. Deleting the mirror row itself is the owner's Unlock of a research lock and stays deleted.

begin;

-- A grade is compared as trimmed text ("5.10b" and " 5.10b " are one grade); everything else as JSON.
create or replace function public._ledger_same(p_field text, a jsonb, b jsonb) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select case when p_field = 'grade' and jsonb_typeof(a) = 'string' and jsonb_typeof(b) = 'string'
              then btrim(a #>> '{}') = btrim(b #>> '{}')
              else a is not distinct from b end;
$$;
revoke all on function public._ledger_same(text, jsonb, jsonb) from public, anon, authenticated;

-- What an approved value looks like in its column: null when the field is not written to one.
create or replace function public._ledger_expected(p_field text, raw jsonb) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select case when p_field = 'grade' then raw
              when _route_field_column(p_field) is null then null
              else _route_field_to_column(p_field, raw) end;
$$;
revoke all on function public._ledger_expected(text, jsonb) from public, anon, authenticated;

create or replace function public._ledger_follow_approval() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  col text; wcol text; expected jsonb; cur jsonb; written boolean := false;
  e route_field_evidence; h jsonb; top jsonb; n int; was_locked boolean; who text;
begin
  if new.kind <> 'field' or new.route_id is null or new.field is null then return null; end if;
  select cf.column_name into col from contribution_fields cf where cf.form_key = new.field;
  if col is null then return null; end if;

  -- Row triggers run once the whole UPDATE is done, so every row of one approve call is approved by now:
  -- only the row 0623 wrote to the column (the latest approved) speaks for the ledger.
  if new.id is distinct from (
       select c.id from contributions c
        where c.route_id = new.route_id and c.kind = 'field' and c.field = new.field and c.status = 'approved'
        order by c.reviewed_at desc nulls last, c.created_at desc limit 1) then
    return null;
  end if;

  wcol := case when new.field = 'grade' then 'grade' else _route_field_column(new.field) end;
  if wcol is not null and wcol = col then
    expected := _ledger_expected(new.field, coalesce(new.applied_value, new.value));
    cur      := _route_column_value(new.route_id, col);
    written  := expected is not null and _ledger_same(new.field, cur, expected);
  end if;
  who := case when new.reviewed_by is null then 'unknown'
              when _is_review_bot(new.reviewed_by) then 'ai'
              when is_admin(new.reviewed_by) then 'owner' else 'reviewer' end;

  for e in select * from route_field_evidence x
            where x.route_id = new.route_id and (x.field = col or left(x.field, length(col) + 1) = col || '/')
            for update loop
    n   := jsonb_array_length(e.history);
    top := case when n > 0 then e.history -> (n - 1) end;
    -- locked, or only disputed by an earlier approval that sat over a locked row
    was_locked := e.level in ('locked', 'locked-1src')
                  or (e.level = 'disputed' and top ->> 'overturned_by' is not null
                      and top ->> 'level' in ('locked', 'locked-1src'));
    h := jsonb_build_object('value', e.value, 'method', e.method, 'level', e.level, 'evidence', e.evidence,
                            'expires_at', e.expires_at, 'batch', e.batch,
                            'replaced_at', now(), 'overturned_by', new.id);
    if written and e.field = col then
      update route_field_evidence
         set value = cur, method = 'owner',
             level = case when was_locked then 'locked' else e.level end,
             evidence = jsonb_build_array(jsonb_build_object('owner', true, 'contribution', new.id, 'by', who,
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

drop trigger if exists trg_contribution_overturns_ledger on public.contributions;
create trigger trg_contribution_overturns_ledger
  after update of status on public.contributions
  for each row when (new.status = 'approved' and old.status is distinct from 'approved')
  execute function public._ledger_follow_approval();

-- Taking an approval back. Called by withdraw_approval (0623) once the column is settled.
create or replace function public._ledger_after_withdrawal(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  w contributions%rowtype;
  col text; wcol text; written_type boolean; cur jsonb; wexp jsonb;
  still boolean; rid uuid; rraw jsonb; rexp jsonb; rby uuid;
  e route_field_evidence; hist jsonb; h jsonb; n int;
begin
  select * into w from contributions where id = p_id;
  if not found or w.kind <> 'field' or w.route_id is null or w.field is null then return; end if;
  select cf.column_name into col from contribution_fields cf where cf.form_key = w.field;
  if col is null then return; end if;

  wcol := case when w.field = 'grade' then 'grade' else _route_field_column(w.field) end;
  written_type := wcol is not null and wcol = col;
  if written_type then
    cur  := _route_column_value(w.route_id, col);
    wexp := _ledger_expected(w.field, coalesce(w.applied_value, w.value));
  end if;

  -- any approved edit of a field that maps to this column still stands
  select exists (select 1 from contributions c join contribution_fields cf on cf.form_key = c.field
                  where c.id <> w.id and c.route_id = w.route_id and c.kind = 'field'
                    and c.status = 'approved' and cf.column_name = col) into still;
  -- the latest approved edit of THIS field, if one is left
  select c.id, coalesce(c.applied_value, c.value), c.reviewed_by into rid, rraw, rby
    from contributions c
   where c.id <> w.id and c.route_id = w.route_id and c.kind = 'field' and c.field = w.field and c.status = 'approved'
   order by c.reviewed_at desc nulls last, c.created_at desc limit 1;
  if found then rexp := _ledger_expected(w.field, rraw); else rid := null; end if;

  for e in select * from route_field_evidence x
            where x.route_id = w.route_id and (x.field = col or left(x.field, length(col) + 1) = col || '/')
            for update loop
    hist := e.history;
    n    := jsonb_array_length(hist);

    -- 1. The row holds THIS approval's value.
    if e.field = col and e.method = 'owner' and e.evidence -> 0 ->> 'contribution' = p_id::text then
      -- Earlier approvals' own states, stacked under it, are dropped: what stands now is re-derived.
      loop
        n := jsonb_array_length(hist);
        exit when n = 0;
        h := hist -> (n - 1);
        exit when not (h ->> 'overturned_by' is not null and h ->> 'method' = 'owner'
                       and h -> 'evidence' -> 0 ->> 'contribution' is not null);
        hist := hist - (n - 1);
      end loop;

      if rid is not null and written_type and rexp is not null and _ledger_same(w.field, cur, rexp) then
        -- another approval of this field is what the column holds now
        update route_field_evidence
           set value = cur,
               evidence = jsonb_build_array(jsonb_build_object('owner', true, 'contribution', rid,
                            'by', case when rby is null then 'unknown' when _is_review_bot(rby) then 'ai'
                                       when is_admin(rby) then 'owner' else 'reviewer' end,
                            'fact', 'Approved on the Review desk', 'approved_at', now())),
               history = hist, set_at = now()
         where route_id = e.route_id and field = e.field;
        continue;
      end if;

      loop
        n := jsonb_array_length(hist);
        exit when n = 0;
        h := hist -> (n - 1);
        exit when h ->> 'overturned_by' is null;                -- a research batch's own history: leave it
        if still and h ->> 'level' in ('locked', 'locked-1src') then
          -- an approved edit still stands but is not in the column: back to the record underneath, disputed.
          -- That record stays on the history so the last take-back can return to it as it was.
          update route_field_evidence
             set value = case when jsonb_typeof(h -> 'value') = 'null' then null else h -> 'value' end,
                 method = h ->> 'method', level = 'disputed', evidence = h -> 'evidence',
                 expires_at = (h ->> 'expires_at')::timestamptz, batch = h ->> 'batch',
                 history = hist, set_at = now()
           where route_id = e.route_id and field = e.field;
          exit;
        end if;
        hist := hist - (n - 1);
        -- A 'disputed' state was itself an approval's doing. With no approval left standing it is not a
        -- state to return to: keep going down to the record underneath it.
        continue when h ->> 'level' = 'disputed' and not still;
        update route_field_evidence
           set value = case when jsonb_typeof(h -> 'value') = 'null' then null else h -> 'value' end,
               method = h ->> 'method', level = h ->> 'level', evidence = h -> 'evidence',
               expires_at = (h ->> 'expires_at')::timestamptz, batch = h ->> 'batch',
               history = hist, set_at = now()
         where route_id = e.route_id and field = e.field;
        exit;
      end loop;
      continue;
    end if;

    -- 2. The row was disputed by approvals, and none is left: back to the record underneath.
    if e.level = 'disputed' and n > 0 and (hist -> (n - 1)) ->> 'overturned_by' is not null then
      continue when still;
      h := hist -> (n - 1);
      update route_field_evidence
         set value = case when jsonb_typeof(h -> 'value') = 'null' then null else h -> 'value' end,
             method = h ->> 'method', level = h ->> 'level', evidence = h -> 'evidence',
             expires_at = (h ->> 'expires_at')::timestamptz, batch = h ->> 'batch',
             history = hist - (n - 1), set_at = now()
       where route_id = e.route_id and field = e.field;
      continue;
    end if;

    -- 3. A locked row a batch wrote after the approval, agreeing with it: the column has gone back, so the
    --    row no longer describes it.
    if e.field = col and written_type and not still and e.level in ('locked', 'locked-1src')
       and wexp is not null and _ledger_same(w.field, e.value, wexp) and not _ledger_same(w.field, cur, e.value) then
      update route_field_evidence set level = 'disputed', set_at = now()
       where route_id = e.route_id and field = e.field;
    end if;
  end loop;
end;
$$;
revoke all on function public._ledger_after_withdrawal(uuid) from public, anon, authenticated;

-- (An earlier draft of this file did the take-back in a trigger; it ran before the column was put back.)
drop trigger if exists trg_contribution_restores_ledger on public.contributions;
drop function if exists public._ledger_follow_withdrawal();

-- A locked ledger row shows as High again when the OWNER-set row that hid its mirror is deleted.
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
