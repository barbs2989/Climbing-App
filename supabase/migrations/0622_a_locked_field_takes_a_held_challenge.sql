-- 0622: a LOCKED field accepts a held edit (a "challenge"), with a reason.
--
-- Owner, 2026-12-09 (design review of route-field editing). Until now a field at high confidence refused
-- every edit ("This detail is locked at high confidence; flag it instead"), and a flag carries a note but no
-- value. The research ledger (0437) locks more fields with every batch, so a growing share of the catalog
-- could only be flagged: the climber who knows the right value had nowhere to put it, and the desk and the
-- AI checker had no specific claim to confirm or refute. The decisions:
--
--   1. A locked field takes a HELD edit. It is pending like every edit, shows nowhere, and needs a reason of
--      at least 10 characters (contributions.reason, as a removal has needed since 0351).
--   2. Name, discipline and rock style stay flag-only: a rename or a re-filing changes the row itself, and
--      discipline was locked on purpose (0406).
--   3. ONLY THE OWNER approves one: not a reviewer (0530) and not the review autopilot's account (0534),
--      the same rule a removal has had since 0553. Either may still turn one down.
--   4. A turned-down challenge is NOT a strike unless the reviewer says so. reject_field_contribution's
--      p_strike now defaults to "unset": an ordinary edit still strikes by default, a challenge does not.
--
-- contributions.challenges_lock marks the row. It is set by guard_field_contribution alone, at insert, from
-- the field's level at that moment; a value sent by the client is overwritten.
--
-- guard_field_contribution below is 0530's body and guard_contribution_status is 0553's, each with only the
-- marked block changed; reject_field_contribution is 0530's with the strike default.

begin;

alter table public.contributions add column if not exists challenges_lock boolean not null default false;
comment on column public.contributions.challenges_lock is
  '0622: this field edit was sent against a field locked at high confidence. Set by guard_field_contribution only. Only the owner approves one; turning it down is not a strike by default.';

create or replace function public.guard_field_contribution() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid   uuid := auth.uid();
  n     int;
  cap   int;
  young boolean;
  why   text;
begin
  new.challenges_lock := false;                                -- 0622: never the submitter's to set
  if new.kind in ('new_route', 'new_area') then
    if uid is null or is_admin(uid) then return new; end if;
    if not coalesce(can_contribute_fields(uid), false) then
      raise exception 'Adding climbs and areas is paused on your account. You can appeal from the form.';
    end if;
    select created_at > now() - interval '7 days' into young from profiles where id = uid;
    cap := case when coalesce(young, true) then 2 else 5 end;
    select count(*) into n from contributions
     where contributor = uid::text and kind in ('new_route', 'new_area') and created_at > now() - interval '24 hours';
    if n >= cap then
      raise exception 'You’ve added a lot of climbs and areas today — try again tomorrow.';
    end if;
    -- 0530: the proposal's text passes the same screening floor.
    if screening_match(coalesce(new.value::text, '')) is not null then
      raise exception 'That wording can''t go on a route page. Please rephrase it.';
    end if;
    return new;
  end if;

  if new.kind <> 'field' then return new; end if;
  new.applied_value := null;

  if uid is not null and not is_admin(uid) and not coalesce(can_contribute_fields(uid), false) then
    raise exception 'Editing is paused on your account. You can still flag something that looks wrong, and you can appeal from the edit sheet.';
  end if;

  -- 0622: a locked field takes a held challenge with a reason; identity fields stay flag-only.
  -- The review autopilot's account is an admin, and it files its own edit to fix a flag: without this it
  -- walked through the lock unmarked and approved itself, renaming a route in the independent review's
  -- test. It is held to the climber's rule here, so its edit to a locked field is refused or marked.
  if new.route_id is not null and new.field is not null
     and (not is_admin(uid) or _is_review_bot(uid))
     and route_field_level(new.route_id, new.field) = 'high' then
    if new.field in ('name', 'discipline', 'rockStyle') then
      raise exception 'This detail is locked; flag it instead if it is wrong.';
    end if;
    if char_length(btrim(coalesce(new.reason, ''))) < 10 then
      raise exception 'This detail is locked. Say why it is wrong (at least 10 characters) to send a correction.';
    end if;
    if screening_match(new.reason) is not null then
      raise exception 'That wording can''t go on a route page. Please rephrase it.';
    end if;
    new.challenges_lock := true;
  end if;

  -- 0530: the value itself (admins included — a typo in the owner's own value is still a typo).
  why := _field_value_problem(new.route_id, new.area_id, new.field, new.value);
  if why is not null then raise exception '%', why using errcode = 'P0001'; end if;

  if not is_admin(uid) then
    select created_at > now() - interval '7 days' into young from profiles where id = uid;
    cap := case when coalesce(young, true) then 5 else 20 end;
    select count(*) into n from contributions
     where contributor = uid::text and kind = 'field' and created_at > now() - interval '24 hours';
    if n >= cap then
      raise exception 'You’ve suggested a lot of edits today — try again tomorrow.';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_field_contribution() from public, anon, authenticated;

create or replace function public.guard_contribution_status() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare page jsonb;
begin
  if tg_op = 'INSERT' then
    new.status      := 'pending';
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.review_note := null;
    new.prior_value := null;                                   -- 0530: never the submitter's to set
    return new;
  end if;
  -- 0622: the mark is set once, at insert.
  new.challenges_lock := old.challenges_lock;
  -- 0530: a reviewer moves field edits; everything else still needs an admin.
  if new.status is distinct from old.status
     and not (is_admin(auth.uid()) or (old.kind = 'field' and can_review(auth.uid()))) then
    raise exception 'only an admin can change a contribution''s review status (% -> %)',
      old.status, new.status;
  end if;
  -- 0622: a challenge to a locked field is the owner's alone to approve.
  -- (An edit sent while the field was open is not marked; whether the field is locked NOW is asked once per
  -- approval call, in approve_field_contribution below. Asked here, per row, the second row of one call saw
  -- the first already approved and read an empty field as locked.)
  if new.kind = 'field' and old.challenges_lock
     and new.status = 'approved' and old.status is distinct from 'approved'
     and (not is_admin(auth.uid()) or _is_review_bot(auth.uid())) then
    raise exception 'this edit corrects a detail that was locked; only the owner approves one'
      using errcode = '42501';
  end if;
  -- 0622: what the owner approved, only the owner takes back. Without this a reviewer (or the autopilot's
  -- account) undid the owner's approval of a correction, which put the old value back on a locked field
  -- and dropped the lock, and could then approve a different waiting value in its place.
  if new.kind = 'field' and old.status = 'approved' and new.status is distinct from 'approved'
     and (not is_admin(auth.uid()) or _is_review_bot(auth.uid()))
     and (old.challenges_lock
          or (old.reviewed_by is not null and is_admin(old.reviewed_by) and not _is_review_bot(old.reviewed_by))) then
    raise exception 'the owner approved this edit; only the owner takes it back'
      using errcode = '42501';
  end if;
  -- 0553: an approval that would take something off the page AS IT IS NOW is the owner's alone.
  if new.kind = 'field' and new.field is not null
     and new.status = 'approved' and old.status is distinct from 'approved'
     and (not is_admin(auth.uid()) or _is_review_bot(auth.uid())) then
    if new.route_id is not null then
      page := route_field_page_value(new.route_id, new.field);
    elsif new.area_id is not null then
      page := _area_field_value(new.area_id, new.field);
    end if;
    if _edit_removes(page, coalesce(new.applied_value, new.value)) then
      raise exception 'this edit would take something off the page as it is now (a field cleared, fewer rows or fewer map pins); only the owner approves a removal'
        using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

-- p_strike: true / false as the reviewer chose; NULL (the default) = an ordinary edit strikes, a challenge
-- does not. Same signature, so every caller keeps working.
create or replace function public.reject_field_contribution(p_id uuid, p_reason text, p_also uuid[] default '{}', p_strike boolean default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  c   contributions%rowtype;
  ids uuid[];
  who uuid;
  r   record;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  is_area boolean;
  place text;
  flabel text;
  strike boolean;
begin
  if not can_review(uid) then raise exception 'only ClimbMatch Safety can turn down a route edit' using errcode = '42501'; end if;  -- 0530: a reviewer too
  if v_reason is null or length(v_reason) < 10 then raise exception 'give the reason the climber will be shown (at least 10 characters)'; end if;
  select * into c from contributions where id = p_id for update;
  if not found then raise exception 'no contribution with id %', p_id; end if;
  if c.kind <> 'field' then raise exception 'contribution % is not a field edit', p_id; end if;
  if c.status <> 'pending' then raise exception 'contribution % is already %', p_id, c.status; end if;
  is_area := c.area_id is not null and c.route_id is null;

  select coalesce(array_agg(x.id), '{}') into ids
    from contributions x
   where x.id = any (coalesce(p_also, '{}')) and x.id <> c.id and x.status = 'pending'
     and x.kind = 'field' and x.route_id is not distinct from c.route_id and x.area_id is not distinct from c.area_id and x.field is not distinct from c.field;
  ids := array_prepend(c.id, ids);
  -- 0622: with no choice made, a strike only when NO row of the call corrects a locked detail (one call
  -- strikes every author alike, so a marked row among them makes the whole call strike-free).
  strike := coalesce(p_strike, not exists (select 1 from contributions x where x.id = any (ids) and x.challenges_lock));

  update contributions
     set status = 'rejected', reviewed_by = uid, reviewed_at = now(), review_note = left(v_reason, 2000)
   where id = any (ids);

  place  := case when is_area then coalesce((select name from areas where id = c.area_id), 'an area')
                 else coalesce((select name from routes where id = c.route_id), 'a route') end;
  flabel := case when is_area then area_field_label(c.field)
                 else coalesce((select label from contribution_fields where form_key = c.field), c.field) end;

  for r in select x.id, x.contributor from contributions x where x.id = any (ids) loop
    insert into moderation_actions (actor, action, target_kind, target_id, target_owner, note)
    values (uid, 'reject_contribution', 'contribution', r.id::text, _contributor_uuid(r.contributor),
            coalesce(c.route_id, c.area_id, '') || '/' || coalesce(c.field, '') || ': ' || v_reason);
  end loop;
  for who in select distinct _contributor_uuid(x.contributor) from contributions x where x.id = any (ids) loop
    perform _notify(who, 'contribution_rejected', case when is_area then 'An area edit of yours was turned down' else 'A route edit of yours was turned down' end,
      'Your edit to ' || flabel || ' on ' || place || ' was checked and not applied.' ||
      case when strike then '' else ' This is not a strike.' end || ' Reason: ' || v_reason,
      case when is_area then jsonb_build_object('area', c.area_id, 'field', c.field, 'contribution', c.id)
           else jsonb_build_object('route', c.route_id, 'field', c.field, 'contribution', c.id) end);
    if strike then perform _add_contribution_strike(who, v_reason, c.id); end if;
  end loop;
end;
$$;
revoke all on function public.reject_field_contribution(uuid, text, uuid[], boolean) from public, anon;
grant execute on function public.reject_field_contribution(uuid, text, uuid[], boolean) to authenticated;

-- approve_field_contribution: 0536's body (the latest) with two marked changes.
--   (a) THE LOCK IS ASKED HERE, ONCE PER CALL, against the field as it is before anything is approved: a
--       field that is locked now, or any marked row in the call, is the owner's alone. It is the only
--       function that approves a field edit (contributions has no UPDATE policy).
--   (b) THE ROW THE REVIEWER PICKED WINS. One call approves p_id and its p_also siblings in one UPDATE, and
--       the desk groups values that are close, not identical. Every reader (the page's overlay, the column
--       write in 0623, the ledger in 0624) takes "the latest approved" by reviewed_at; with one shared
--       timestamp the newest-CREATED sibling won, so approving the "4" row wrote 5. p_id is stamped last.
create or replace function public.approve_field_contribution(p_id uuid, p_value jsonb default null, p_also uuid[] default '{}')
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  c   contributions%rowtype;
  ids uuid[];
  who uuid;
  r   record;
  is_area boolean;
  place text;
  flabel text;
begin
  if not can_review(uid) then raise exception 'only ClimbMatch Safety can approve a route edit' using errcode = '42501'; end if;  -- 0530: a reviewer too
  select * into c from contributions where id = p_id for update;
  if not found then raise exception 'no contribution with id %', p_id; end if;
  is_area := c.area_id is not null and c.route_id is null;
  if c.kind <> 'field' or c.field is null or (c.route_id is null and not is_area) then raise exception 'contribution % is not a field edit', p_id; end if;
  if c.status <> 'pending' then raise exception 'contribution % is already %', p_id, c.status; end if;
  if is_area then
    if c.field not in ('blurb','approach','approach_min','parking_note','parking_pin','rock','aspect','season_months','elevation_ft') then raise exception 'unknown area field: %', c.field; end if;
  else
    if not exists (select 1 from contribution_fields where form_key = c.field) then raise exception 'unknown field: %', c.field; end if;
  end if;
  if p_value is not null and length(p_value::text) > 20000 then raise exception 'the approved value is too long'; end if;

  select coalesce(array_agg(x.id), '{}') into ids
    from contributions x
   where x.id = any (coalesce(p_also, '{}')) and x.id <> c.id and x.status = 'pending'
     and x.kind = 'field' and x.route_id is not distinct from c.route_id and x.area_id is not distinct from c.area_id and x.field = c.field;
  ids := array_prepend(c.id, ids);

  -- (a) 0622
  if (not is_admin(uid) or _is_review_bot(uid))
     and (exists (select 1 from contributions x where x.id = any (ids) and x.challenges_lock)
          or (not is_area and route_field_level(c.route_id, c.field) = 'high')) then
    raise exception 'this edit corrects a detail that is locked; only the owner approves one'
      using errcode = '42501';
  end if;

  update contributions
     set status = 'approved', reviewed_by = uid,
         reviewed_at = case when id = c.id then now() else now() - interval '1 millisecond' end,   -- (b) 0622
         review_note = null,
         applied_value = case when p_value is not null and p_value is distinct from value then p_value end
   where id = any (ids);

  if not is_area then
    insert into route_field_confidence (route_id, field, level, reason, set_by, set_at)
    values (c.route_id, c.field, 'high', 'Approved by ClimbMatch', uid, now())
    on conflict (route_id, field) do update
      set level = 'high', reason = excluded.reason, set_by = excluded.set_by, set_at = excluded.set_at;
  end if;

  place  := case when is_area then coalesce((select name from areas where id = c.area_id), 'an area')
                 else coalesce((select name from routes where id = c.route_id), 'a route') end;
  flabel := case when is_area then area_field_label(c.field)
                 else coalesce((select label from contribution_fields where form_key = c.field), c.field) end;

  for r in select x.id, x.contributor from contributions x where x.id = any (ids) loop
    who := _contributor_uuid(r.contributor);
    insert into moderation_actions (actor, action, target_kind, target_id, target_owner, note)
    values (uid, 'approve_contribution', 'contribution', r.id::text, who,
            coalesce(c.route_id, c.area_id) || '/' || c.field || case when p_value is not null then ' (edited)' else '' end);
  end loop;
  for who in select distinct _contributor_uuid(x.contributor) from contributions x where x.id = any (ids) loop
    perform _notify(who, 'contribution_approved', case when is_area then 'Your area edit is live' else 'Your route edit is live' end,
      'Thanks — your edit to ' || flabel || ' on ' || place ||
      case when p_value is not null then ' was applied with a small adjustment.' else ' was checked and applied.' end,
      case when is_area then jsonb_build_object('area', c.area_id, 'field', c.field)
           else jsonb_build_object('route', c.route_id, 'field', c.field) end);
  end loop;
end;
$$;
revoke all on function public.approve_field_contribution(uuid, jsonb, uuid[]) from public, anon;
grant execute on function public.approve_field_contribution(uuid, jsonb, uuid[]) to authenticated;

-- set_route_field_confidence: 0309's body; the autopilot's account may not move a lock. It is an admin, so
-- it could lower a lock (or delete the ledger's mirror row with p_level null), then file and approve its own
-- unmarked edit: the second review renamed a locked route that way. Locks are the owner's.
create or replace function public.set_route_field_confidence(p_route_id text, p_field text, p_level text, p_reason text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if not is_admin(uid) or _is_review_bot(uid) then raise exception 'only ClimbMatch Safety can set a confidence level' using errcode = '42501'; end if;
  if not exists (select 1 from routes where id = p_route_id) then raise exception 'no route with id %', p_route_id; end if;
  if not exists (select 1 from contribution_fields where form_key = p_field) then raise exception 'unknown field: %', p_field; end if;
  if p_level is null then
    delete from route_field_confidence where route_id = p_route_id and field = p_field;
  else
    if p_level not in ('high', 'medium', 'low') then raise exception 'unknown level: %', p_level; end if;
    insert into route_field_confidence (route_id, field, level, reason, set_by, set_at)
    values (p_route_id, p_field, p_level, nullif(btrim(coalesce(p_reason, '')), ''), uid, now())
    on conflict (route_id, field) do update
      set level = excluded.level, reason = excluded.reason, set_by = excluded.set_by, set_at = excluded.set_at;
  end if;
  insert into moderation_actions (actor, action, target_kind, target_id, note)
  values (uid, case when p_level = 'high' then 'lock_field' else 'unlock_field' end, 'route_field',
          p_route_id || '/' || p_field, coalesce(p_level, 'computed') || coalesce(': ' || nullif(btrim(p_reason), ''), ''));
end;
$$;
revoke all on function public.set_route_field_confidence(text, text, text, text) from public, anon;
grant execute on function public.set_route_field_confidence(text, text, text, text) to authenticated;

-- 0611's replace trigger, corrected: ONE insert carrying two edits to the same field deleted BOTH (each
-- row's trigger removed the other). Only an OLDER waiting row is replaced; of two made in the same
-- instant the lower id goes, so exactly one is left.
create or replace function public.contribution_replaces_own_waiting() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from public.contributions c
   where c.id <> new.id
     and c.kind = 'field' and c.status = 'pending'
     and c.contributor = new.contributor
     and c.field = new.field
     and c.route_id is not distinct from new.route_id
     and c.area_id  is not distinct from new.area_id
     and (c.created_at < new.created_at or (c.created_at = new.created_at and c.id < new.id));
  return null;
end;
$$;
revoke all on function public.contribution_replaces_own_waiting() from public, anon, authenticated;

commit;
