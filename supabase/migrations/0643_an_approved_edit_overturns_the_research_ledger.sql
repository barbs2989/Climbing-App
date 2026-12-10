-- 0643: an edit that is APPROVED overturns the research ledger's record of that field.
--
-- Owner, 2026-12-09 (design review of route-field editing): "your approval overturns the ledger, in the same
-- step": the ledger row takes the approved value with the old value and its evidence kept as history, it
-- stays locked, the routes column is written (0642), and taking the approval back restores all of it.
--
-- Why it is needed. route_field_evidence (0437) is what research batches read: enrich:apply refuses to change
-- a locked field, and checks a batch's value against what the column holds. An approval the ledger never
-- heard of left two records disagreeing: the page showed the climber's value, the ledger still held the old
-- one with its evidence, and the next research agent saw a locked field whose evidence contradicted the
-- page, which is the "next agent fixed it differently" problem the ledger was built to end. Since 0641 a
-- climber can correct a LOCKED field, so this is no longer rare.
--
-- ONE FUNCTION, _ledger_sync(route, field), RECOMPUTES the route's ledger rows for the column the field maps
-- to (contribution_fields) from three facts, so the result does not depend on the order approvals were made
-- and taken back in (three review rounds broke every order-dependent version of this):
--   BASE      the record underneath any approval: the deepest entry of the run of approval-pushed history
--             entries on top of the row's history (`overturned_by` set), or the row itself when there is no
--             such run, or when a research batch has re-recorded the row since (the row is then neither an
--             approval's own state nor a copy of that entry).
--   STANDING  the approved edits of fields that map to this column; LATEST = the latest of this field.
--   HOLDER    the latest standing approval of this field whose value is what the COLUMN holds now (0642
--             writes the latest one the column accepts; the grade likewise).
-- and writes:
--   * nothing standing            → BASE, as it was; history without the run.
--   * a HOLDER (a written field)  → value = the column, method 'owner', evidence naming the holder and who
--                                   approved it (owner / reviewer / ai). Level: BASE's own unless BASE was
--                                   locked, then 'locked' when the holder IS the latest approval, and
--                                   'disputed' when a later approval stands that the column refused (the
--                                   page overlays that one, so page and column disagree).
--   * standing, but no holder     → BASE's content (the column is unchanged: an overlay-only field such as
--                                   waypoints or the rappel table, a refused write, a per-pin row), marked
--                                   'disputed' if BASE was locked.
--   In the last two, BASE is kept as the ONE approval-pushed history entry, so the last take-back returns it.
-- It runs on approval (a trigger, after 0642 has written the column) and as withdraw_approval's last step.
--
-- One more case on take-back: a locked row a batch wrote AFTER the approval, agreeing with it, no longer
-- matches the column once the approval is gone; it is marked disputed.
--
-- A route with no ledger row for the field gets none: route_field_confidence's 'Approved by ClimbMatch' row
-- already locks it, and enrich:apply refuses to overwrite an approved fix (0642).
--
-- Last piece: a locked ledger row is mirrored into route_field_confidence only while no owner-set row is in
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

create or replace function public._ledger_sync(p_route_id text, p_field text, p_withdrawn uuid default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  col text; wcol text; written_type boolean; cur jsonb; wexp jsonb;
  any_standing boolean; l_id uuid; h_id uuid; h_by uuid;
  e route_field_evidence; hist jsonb; rest jsonb; b jsonb; bval jsonb; n int; i int;
  derived boolean; from_row boolean; b_locked boolean; lvl text; who text; mark text;
begin
  if p_route_id is null or p_field is null then return; end if;
  select cf.column_name into col from contribution_fields cf where cf.form_key = p_field;
  if col is null then return; end if;
  if not exists (select 1 from route_field_evidence x
                  where x.route_id = p_route_id and (x.field = col or left(x.field, length(col) + 1) = col || '/')) then
    return;
  end if;

  wcol := case when p_field = 'grade' then 'grade' else _route_field_column(p_field) end;
  written_type := wcol is not null and wcol = col;
  if written_type then cur := _route_column_value(p_route_id, col); end if;

  select exists (select 1 from contributions c join contribution_fields cf on cf.form_key = c.field
                  where c.route_id = p_route_id and c.kind = 'field' and c.status = 'approved'
                    and cf.column_name = col) into any_standing;
  select c.id into l_id from contributions c
   where c.route_id = p_route_id and c.kind = 'field' and c.field = p_field and c.status = 'approved'
   order by c.reviewed_at desc nulls last, c.created_at desc limit 1;
  if written_type then
    select c.id, c.reviewed_by into h_id, h_by from contributions c
     where c.route_id = p_route_id and c.kind = 'field' and c.field = p_field and c.status = 'approved'
       and _ledger_same(p_field, cur, _ledger_expected(p_field, coalesce(c.applied_value, c.value)))
     order by c.reviewed_at desc nulls last, c.created_at desc limit 1;
    if p_withdrawn is not null then
      select _ledger_expected(p_field, coalesce(c.applied_value, c.value)) into wexp from contributions c where c.id = p_withdrawn;
    end if;
  end if;
  mark := coalesce(h_id::text, l_id::text, 'another-field');

  for e in select * from route_field_evidence x
            where x.route_id = p_route_id and (x.field = col or left(x.field, length(col) + 1) = col || '/')
            for update loop
    hist := e.history;
    n := jsonb_array_length(hist);
    -- the run of approval-pushed entries on top of the history: hist[i .. n-1]
    i := n;
    while i > 0 and (hist -> (i - 1)) ->> 'overturned_by' is not null loop i := i - 1; end loop;
    select coalesce(jsonb_agg(t.x order by t.ord), '[]'::jsonb) into rest
      from jsonb_array_elements(hist) with ordinality as t(x, ord) where t.ord <= i;

    from_row := true;
    derived := false;
    if i < n then
      b    := hist -> i;                                         -- the deepest entry of the run
      bval := case when jsonb_typeof(b -> 'value') = 'null' then null else b -> 'value' end;
      derived := (e.method = 'owner' and e.evidence -> 0 ->> 'contribution' is not null)
                 or (e.value is not distinct from bval and e.method = b ->> 'method'
                     and e.evidence is not distinct from b -> 'evidence');
      from_row := not derived;                                   -- a batch re-recorded the row: IT is the base
      if from_row then
        -- the run's entries stay on the history as ordinary past records, no longer as an approval's
        select coalesce(jsonb_agg(case when t.ord > i then t.x - 'overturned_by' else t.x end order by t.ord), '[]'::jsonb)
          into rest from jsonb_array_elements(hist) with ordinality as t(x, ord);
      end if;
    end if;
    if from_row then
      b := jsonb_build_object('value', e.value, 'method', e.method, 'level', e.level, 'evidence', e.evidence,
                              'expires_at', e.expires_at, 'batch', e.batch);
      bval := e.value;
    end if;
    b_locked := b ->> 'level' in ('locked', 'locked-1src');

    if not any_standing then
      lvl := b ->> 'level';
      -- a locked row a batch wrote after the approval, agreeing with it: the column has gone back
      if p_withdrawn is not null and from_row and e.field = col and written_type and b_locked
         and wexp is not null and _ledger_same(p_field, bval, wexp) and not _ledger_same(p_field, cur, bval) then
        lvl := 'disputed';
      end if;
      update route_field_evidence
         set value = bval, method = b ->> 'method', level = lvl, evidence = b -> 'evidence',
             expires_at = (b ->> 'expires_at')::timestamptz, batch = b ->> 'batch', history = rest, set_at = now()
       where route_id = e.route_id and field = e.field
         and (value is distinct from bval or method <> b ->> 'method' or level <> lvl
              or evidence is distinct from b -> 'evidence' or history is distinct from rest);
      continue;
    end if;

    -- BASE goes (back) onto the history as the one approval-pushed entry
    b := b || jsonb_build_object('replaced_at', coalesce(b -> 'replaced_at', to_jsonb(now())), 'overturned_by', mark);

    if e.field = col and written_type and h_id is not null then
      who := case when h_by is null then 'unknown' when _is_review_bot(h_by) then 'ai'
                  when is_admin(h_by) then 'owner' else 'reviewer' end;
      lvl := case when not b_locked then b ->> 'level' when h_id = l_id then 'locked' else 'disputed' end;
      update route_field_evidence
         set value = cur, method = 'owner', level = lvl,
             evidence = case when method = 'owner' and evidence -> 0 ->> 'contribution' = h_id::text then evidence
                             else jsonb_build_array(jsonb_build_object('owner', true, 'contribution', h_id, 'by', who,
                                    'fact', 'Approved on the Review desk', 'approved_at', now())) end,
             expires_at = null, batch = 'owner-approval', history = rest || jsonb_build_array(b), set_at = now()
       where route_id = e.route_id and field = e.field;
    else
      lvl := case when b_locked then 'disputed' else b ->> 'level' end;
      update route_field_evidence
         set value = bval, method = b ->> 'method', level = lvl, evidence = b -> 'evidence',
             expires_at = (b ->> 'expires_at')::timestamptz, batch = b ->> 'batch',
             history = rest || jsonb_build_array(b), set_at = now()
       where route_id = e.route_id and field = e.field;
    end if;
  end loop;
end;
$$;
revoke all on function public._ledger_sync(text, text, uuid) from public, anon, authenticated;

-- On approval: after 0642's triggers have written the column (same event; triggers fire in name order:
-- trg_contribution_applies_agreed_grade, trg_contribution_applies_approved_route_field, then this one).
create or replace function public._ledger_follow_approval() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.kind = 'field' and new.route_id is not null and new.field is not null then
    perform _ledger_sync(new.route_id, new.field, null);
  end if;
  return null;
end;
$$;
revoke all on function public._ledger_follow_approval() from public, anon, authenticated;

drop trigger if exists trg_contribution_overturns_ledger on public.contributions;
create trigger trg_contribution_overturns_ledger
  after update of status on public.contributions
  for each row when (new.status = 'approved' and old.status is distinct from 'approved')
  execute function public._ledger_follow_approval();

-- On take-back: called by withdraw_approval (0642) as its last step, once the column is settled.
create or replace function public._ledger_after_withdrawal(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare w contributions%rowtype;
begin
  select * into w from contributions where id = p_id;
  if not found or w.kind <> 'field' or w.route_id is null or w.field is null then return; end if;
  perform _ledger_sync(w.route_id, w.field, p_id);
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
