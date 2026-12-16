-- 0662: a climber raises a TIME-LIMITED access or hazard WARNING on an area (owner-approved 2026-12-09,
-- theCrag audit item 4): a seasonal raptor closure, a loose block, a bad bolt, a locked gate, a washed-out road.
--
-- The owner's decision: the warning PUBLISHES AT ONCE, marked "Reported by a climber · <date>" and never with the
-- climber's name, and it ALSO reaches the owner's Review desk, which can keep it or take it down. An end date is
-- REQUIRED (default 30 days out in the app, at most 180 days after it starts), so a warning cannot go stale: it
-- stops showing after its end date. It shows on the area's page and on every climb and area under it, at any depth.
--
-- A warning is ONE contributions row of kind 'area_warning': area_id = the area, route_id null,
-- value = {kind, text, starts, ends}. The insert policy ('authed can contribute', 0165) already lets a signed-in
-- climber write a non-field kind under their own uid, and guard_contribution_status (0530) files every insert as
-- 'pending'. Nothing lists kinds in a CHECK, so the kind needs no registering. What this migration adds:
--
--   1. contributions_area_warning_shape_ck: the shape (coalesced to false as 0485 does: a CHECK passes on NULL).
--   2. guard_area_warning (BEFORE INSERT): a paused account cannot raise one, the warning starts TODAY (a day of
--      slack either way for time zones), the screening floor, and at most 5 per climber per rolling 24 hours.
--      Its own trigger, not a branch of guard_field_contribution: that function returns early for every kind but
--      'field', 'new_route' and 'new_area', and re-copying its 100-line body to add one branch invites drift.
--      Created_at cannot be back-dated around the cap: guard_field_contribution pins it to now() for every kind.
--   3. A RESTRICTIVE read policy: an area_warning row is read from the table only by its own raiser and a reviewer.
--      Once kept ('approved') the general policy would otherwise serve the row, contributor uid included, to anyone.
--      Everyone else reads warnings through area_warnings_at, which returns no contributor column.
--   4. area_warnings_at(area id): the ACTIVE warnings on the area and every ancestor (areas.path is an ltree of
--      ancestor ids, root included), newest first. Not rejected; ends >= yesterday and starts <= tomorrow in the
--      server's UTC, so a climber west of Greenwich still sees a warning through the last day of its end date (the
--      app then drops one whose end date has passed in the climber's own LOCAL date).
--   5. resolve_area_warning: admin only, pending rows only. 'approved' = keep it up, 'rejected' = take it down
--      (area_warnings_at stops returning it). The raiser gets a notice in the bell either way, as 0485 does.
--   6. contribution_points(): a warning scores only once KEPT. The rest of the function is 0559's, unchanged.

begin;

-- A YYYY-MM-DD string as a date, or null for anything else (an invalid day such as 2026-02-30 included), so the
-- CHECK below can refuse it rather than raise a cast error from inside the constraint.
create or replace function public._ymd_or_null(p text) returns date
language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if p is null or p !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return p::date;
exception when others then
  return null;
end $$;

-- ── 1. the shape ─────────────────────────────────────────────────────────────────────────────────
alter table contributions drop constraint if exists contributions_area_warning_shape_ck;
alter table contributions add constraint contributions_area_warning_shape_ck check (
  kind is distinct from 'area_warning'
  -- coalesce: a value with a missing key makes the test NULL, and a CHECK passes on NULL.
  or coalesce(
    area_id is not null
    and route_id is null
    and jsonb_typeof(value) = 'object'
    and value ->> 'kind' in ('closure', 'nesting', 'loose_rock', 'fixed_gear', 'road', 'other')
    and jsonb_typeof(value -> 'text') = 'string'
    and char_length(btrim(value ->> 'text')) between 10 and 400
    and (value ->> 'text') !~ '[\r\n]'
    and public._ymd_or_null(value ->> 'starts') is not null
    and public._ymd_or_null(value ->> 'ends') is not null
    and public._ymd_or_null(value ->> 'ends') >= public._ymd_or_null(value ->> 'starts')
    and public._ymd_or_null(value ->> 'ends') <= public._ymd_or_null(value ->> 'starts') + 180,
    false
  )
);

-- ── 2. who may raise one, when it starts, the screening floor, the rate limit ────────────────────────
create or replace function public.guard_area_warning() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  n   int;
  s   date;
begin
  if new.kind is distinct from 'area_warning' then return new; end if;
  if uid is null or is_admin(uid) then return new; end if;     -- the service key and the owner
  if not coalesce(can_contribute_fields(uid), false) then
    raise exception 'Raising warnings is paused on your account. You can appeal from the edit sheet.';
  end if;
  s := _ymd_or_null(new.value ->> 'starts');
  if s is null or s < current_date - 1 or s > current_date + 1 then
    raise exception 'A warning starts today.';
  end if;
  if screening_match(coalesce(new.value ->> 'text', '')) is not null then
    raise exception 'That wording can''t go on a page. Please rephrase it.';
  end if;
  select count(*) into n from contributions
   where contributor = uid::text and kind = 'area_warning' and created_at > now() - interval '24 hours';
  if n >= 5 then
    raise exception 'You’ve raised a lot of warnings today — try again tomorrow.';
  end if;
  return new;
end $$;
revoke all on function public.guard_area_warning() from public, anon, authenticated;

drop trigger if exists trg_contribution_area_warning on public.contributions;
create trigger trg_contribution_area_warning
  before insert on public.contributions
  for each row
  when (new.kind = 'area_warning')
  execute function public.guard_area_warning();

-- ── 3. the table serves a warning only to its raiser and a reviewer ──────────────────────────────────
drop policy if exists "area warnings are read through area_warnings_at" on public.contributions;
create policy "area warnings are read through area_warnings_at" on public.contributions as restrictive for select using (
  kind is distinct from 'area_warning'
  or contributor = ((select auth.uid()))::text
  or can_review((select auth.uid()))
);

-- ── 4. the read ─────────────────────────────────────────────────────────────────────────────────
create or replace function public.area_warnings_at(p_area_id text)
returns table(id uuid, area_id text, area_name text, kind text, text text, starts date, ends date, created_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  with me as (
    select a.path from areas a where a.id = p_area_id
  ), scope as (
    select a.id, a.name from areas a, me where me.path is not null and a.path @> me.path
    union
    select a.id, a.name from areas a where a.id = p_area_id
  )
  select c.id, c.area_id, s.name, c.value ->> 'kind', c.value ->> 'text',
         _ymd_or_null(c.value ->> 'starts'), _ymd_or_null(c.value ->> 'ends'), c.created_at
    from contributions c
    join scope s on s.id = c.area_id
   where c.kind = 'area_warning'
     and c.route_id is null
     and c.status <> 'rejected'
     and _ymd_or_null(c.value ->> 'ends') >= current_date - 1
     and _ymd_or_null(c.value ->> 'starts') <= current_date + 1
   order by c.created_at desc
   limit 50;
$$;
revoke all on function public.area_warnings_at(text) from public;
grant execute on function public.area_warnings_at(text) to anon, authenticated;
comment on function public.area_warnings_at(text) is
  '0662: the active climber-raised access/hazard warnings on an area and its ancestors, newest first. Never the contributor.';

-- ── 5. the review ───────────────────────────────────────────────────────────────────────────────
create or replace function public.resolve_area_warning(p_contribution_id uuid, p_status text, p_note text default null)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c contributions;
  who uuid;
  aname text;
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not is_admin(auth.uid()) then
    raise exception 'only an admin can resolve an area warning';
  end if;
  if p_status not in ('approved', 'rejected') then
    raise exception 'an area warning resolves as approved (kept up) or rejected (taken down), not %', p_status;
  end if;
  select * into c from contributions where id = p_contribution_id for update;
  if c.id is null then
    raise exception 'no contribution with id %', p_contribution_id;
  end if;
  if c.kind <> 'area_warning' then
    raise exception 'contribution % is not an area warning', p_contribution_id;
  end if;
  if c.status <> 'pending' then
    raise exception 'contribution % is already %', p_contribution_id, c.status;
  end if;

  update contributions
     set status = p_status, reviewed_by = auth.uid(), reviewed_at = now(), review_note = note
   where id = p_contribution_id;

  -- Tell the raiser. contributor is text; an old anonymous row has no one to tell.
  who := _contributor_uuid(c.contributor);
  if who is not null and exists (select 1 from profiles where id = who) then
    select name into aname from areas where id = c.area_id;
    if p_status = 'approved' then
      perform _notify(who, 'contribution_approved',
        'Your warning stays up: ' || coalesce(aname, 'the area you warned about'),
        'It was reviewed and shows until its end date.',
        jsonb_build_object('area', c.area_id));
    else
      perform _notify(who, 'contribution_rejected',
        'Your warning was taken down: ' || coalesce(aname, 'that area'),
        case when note is null then null else 'Reason: ' || note end,
        jsonb_build_object('area', c.area_id));
    end if;
  end if;
end $$;
revoke all on function public.resolve_area_warning(uuid, text, text) from public, anon;
grant execute on function public.resolve_area_warning(uuid, text, text) to authenticated;

-- ── 6. scoring: a warning scores only once kept (0559's body, 'area_warning' added) ──────────────────
create or replace function contribution_points()
returns table(contributor text, k text, pts int, area_path ltree)
language sql stable security definer set search_path = public, pg_temp as $$
  select distinct on (x.contributor, x.k) x.contributor, x.k, x.pts, a.path
  from (
    select c.contributor, coalesce(c.area_id, r.area_id) as aid,
           case
             when c.kind = 'field' then 'f|' || coalesce(c.route_id, 'a:' || c.area_id, '') || '|' || coalesce(c.field, '')
             when c.kind = 'new_route' then 'n|' || c.id::text
             when c.kind = 'new_area' then 'na|' || c.id::text
             when c.kind = 'photo' then 'p|' || coalesce(c.route_id, 'a:' || c.area_id, '')
             when c.kind = 'pair' then 'pair|' || coalesce(c.route_id, '') || '|' || coalesce(c.value ->> 'with', c.id::text)
             else c.kind || '|' || coalesce(c.route_id, 'a:' || c.area_id, '')
           end as k,
           case c.kind when 'new_route' then 10 when 'photo' then 5 when 'field' then 2 when 'new_area' then 2 else 1 end as pts
      from contributions c
      left join routes r on r.id = c.route_id
     where c.contributor is not null and c.contributor not in ('anon', '')
       and case when c.kind in ('field', 'new_route', 'new_area', 'wall_order', 'area_warning') then c.status = 'approved'
                else c.status is distinct from 'rejected' end
    union all
    select t.created_by::text, t.area_id, 't|' || t.area_id, 5
      from topos t
     where t.created_by is not null and t.moderation = 'visible'
    union all
    select l.created_by::text, coalesce(r.area_id, t.area_id), 'l|' || coalesce(l.route_id, l.id::text), 2
      from topo_lines l
      join topos t on t.id = l.topo_id and t.moderation = 'visible'
      left join routes r on r.id = l.route_id
     where l.created_by is not null
    union all
    -- a trip report: once per route per month
    select cl.user_id::text, r.area_id,
           'rep|' || cl.route_id || '|' || to_char(coalesce(cl.date_climbed, cl.created_at::date), 'YYYY-MM'), 2
      from climb_logs cl
      join routes r on r.id = cl.route_id
     where cl.trip_report_visibility = 'public' and cl.moderation = 'visible'
       and (cl.tick_type = 'Conditions'
            or btrim(coalesce(cl.notes, '')) <> ''
            or cardinality(coalesce(cl.cond_tags, '{}')) > 0
            or btrim(coalesce(cl.beta, '')) <> '')
  ) x
  join areas a on a.id = x.aid
  order by x.contributor, x.k, x.pts desc;
$$;

commit;

-- ---------------------------------------------------------------- confirm (run SEPARATELY)
--
--   select proname from pg_proc where proname in ('area_warnings_at', 'resolve_area_warning', 'guard_area_warning', '_ymd_or_null');
--   -- expect 4 rows
--   select conname from pg_constraint where conname = 'contributions_area_warning_shape_ck';
--   -- expect 1 row
--   select tgname from pg_trigger where tgname = 'trg_contribution_area_warning';
--   -- expect 1 row
--   select polname from pg_policy where polname = 'area warnings are read through area_warnings_at';
--   -- expect 1 row
--   select position('area_warning' in prosrc) > 0 from pg_proc where proname = 'contribution_points';
--   -- expect true
--   select * from area_warnings_at('wa_mount_baker');
--   -- expect 0 rows until a climber raises one; no contributor column
