-- 0652: two hardening items left open by the route-edit reviews (owner, 2026-12-10: "do the rest").
--
-- 1. THE AI REVIEWER'S ACCOUNT IS RECOGNISED BY ITS ID, not only by its sign-in email.
--    _is_review_bot(uid) compared auth.users.email with review-bot@climbmatch.app. That account is an ADMIN,
--    and every "only the owner" rule since 0553 is "an admin who is not the review bot". An account can ask
--    Supabase Auth to change its own email; where the project applies that without confirmation, the account
--    would stop being recognised and every one of those rules would treat it as the owner. Its id cannot be
--    changed. review_bot_accounts lists the ids; it is seeded from the email as it stands today, and the email
--    test is kept as well, so an account created later by scripts/review-bot-setup.mjs is recognised at once
--    (that script now also adds its id here). RLS on, no policy: nobody reads or writes it through the API.
--
-- 2. THE DAILY EDIT CAP COUNTS SENDS. See the comment in the function below.

begin;

create table if not exists public.review_bot_accounts (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.review_bot_accounts enable row level security;
revoke all on public.review_bot_accounts from anon, authenticated;
comment on table public.review_bot_accounts is
  '0652: the ids of the AI reviewer account(s). _is_review_bot reads it, so the account is still recognised if its email changes. Service key only: RLS on, no policy.';
insert into public.review_bot_accounts (user_id)
select u.id from auth.users u where lower(u.email) = 'review-bot@climbmatch.app'
on conflict (user_id) do nothing;

create or replace function public._is_review_bot(uid uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select uid is not null and (
    exists (select 1 from review_bot_accounts b where b.user_id = uid)
    or exists (select 1 from auth.users u where u.id = uid and lower(u.email) = 'review-bot@climbmatch.app'));
$$;
revoke all on function public._is_review_bot(uuid) from public, anon, authenticated;

create table if not exists public.contribution_sends (
  id      bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  sent_at timestamptz not null default now()
);
create index if not exists contribution_sends_user_sent_idx on public.contribution_sends (user_id, sent_at);
alter table public.contribution_sends enable row level security;
revoke all on public.contribution_sends from anon, authenticated;
comment on table public.contribution_sends is
  '0652: one line per accepted field edit, kept two days, so the daily cap counts sends and not surviving rows. Written by guard_field_contribution only. Service key only: RLS on, no policy.';

-- guard_field_contribution: 0641's body with the marked block changed.
create or replace function public.guard_field_contribution() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid   uuid := auth.uid();
  n     int;
  cap   int;
  young boolean;
  why   text;
begin
  new.challenges_lock := false;                                -- 0641: never the submitter's to set
  -- Nor is WHEN it was sent. created_at was the sender's to write, and the replace rule (the older
  -- waiting row goes) and the daily cap both read it: a climber sent a 2099 date to keep three waiting
  -- rows on one field, and back-dated 26 edits past a cap of 20. The service key (imports) keeps its own.
  if uid is not null and not is_admin(uid) then
    new.created_at := now();
  end if;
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

  -- 0641: a locked field takes a held challenge with a reason; identity fields stay flag-only.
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
    -- 0652: the cap counts SENDS, not the rows that are left. Taking an edit back (0611) and replacing a waiting
    -- one both delete the row, so counting rows let one field be re-sent without limit (30 accepted against a cap
    -- of 20 in the first review). contribution_sends keeps one line per accepted field edit for two days. The
    -- larger of the two counts is used, so edits sent before this migration still count on the day it lands.
    select greatest(
             (select count(*) from contributions
               where contributor = uid::text and kind = 'field' and created_at > now() - interval '24 hours'),
             (select count(*) from contribution_sends s
               where s.user_id = uid and s.sent_at > now() - interval '24 hours')) into n;
    if n >= cap then
      raise exception 'You’ve suggested a lot of edits today — try again tomorrow.';
    end if;
    if uid is not null then                                    -- the service key has no account to count against
      delete from contribution_sends s where s.user_id = uid and s.sent_at < now() - interval '2 days';
      insert into contribution_sends (user_id) values (uid);
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_field_contribution() from public, anon, authenticated;

commit;
