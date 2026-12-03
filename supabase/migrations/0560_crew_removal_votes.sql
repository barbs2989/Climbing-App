-- 0560 — removing someone from a crew is a VOTE of the crew, and only for someone who is IN (owner, 2026-12-02).
--
-- Owner: "When people have been invited but haven't declared they are in ... only offer the withdraw invite.
-- Once they have declared they are in, then that is where you can vote to remove. Once they are in, the
-- withdraw invite button should not show up."
--
-- Before this:
--   * there was no vote anywhere in the database. "Remove" on a real crew let the organizer delete any
--     crew_members row outright (review 2026-11-23); the "Removal proposed" vote lived on one device, on
--     example crews only;
--   * the 0036 delete policy "self or organizer can remove membership" ignored status, so the organizer
--     could delete a CONFIRMED member directly, and the only thing stopping "Withdraw invite" from doing
--     that was the client's own `.eq('status','invited')`.
--
-- Now:
--   * crew_removal_votes holds one row per (crew, member proposed for removal, member who agrees). The
--     crew's confirmed members read it; nobody writes it except through the two functions below.
--   * crew_vote_remove(crew, target): a confirmed member agrees that another confirmed member should go.
--     The organizer cannot be voted out (they hand the crew over, 0474, or leave). When the agreeing votes
--     reach a MAJORITY of the confirmed members other than the target, the target's row is deleted and
--     the call answers removed = true. The organizer's vote counts like anyone's. The first vote is the
--     proposal.
--   * crew_unvote_remove(crew, target): take back your own vote (and so a proposal you made).
--   * a member who stops being confirmed (leaves, is removed, or is no longer confirmed) takes their votes
--     with them, both those about them and those they cast.
--   * the delete policy now lets the ORGANIZER delete only a row that is not yet in: `invited` (withdraw an
--     invite) or `pending` (decline a request to join). Everyone may still delete their own row (leave).
--     A confirmed member leaves a crew by their own hand or by the crew's vote, never by one person.
--
-- A removal by vote is not a "departure" (0519 records only a member leaving by their own hand), the same
-- as the organizer's removal was.

begin;

create table if not exists public.crew_removal_votes (
  crew_id    uuid not null references public.crews(id) on delete cascade,
  target_id  uuid not null references public.profiles(id) on delete cascade,
  voter_id   uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (crew_id, target_id, voter_id),
  check (target_id <> voter_id)
);
create index if not exists crew_removal_votes_crew_idx on public.crew_removal_votes(crew_id);
comment on table public.crew_removal_votes is
  'One row per confirmed member agreeing that another confirmed member should leave the crew (0560). Written only by crew_vote_remove / crew_unvote_remove; read by the crew''s confirmed members.';

alter table public.crew_removal_votes enable row level security;
revoke all on table public.crew_removal_votes from anon, authenticated;
grant select on table public.crew_removal_votes to authenticated;

drop policy if exists "confirmed members read their crew's removal votes" on public.crew_removal_votes;
create policy "confirmed members read their crew's removal votes" on public.crew_removal_votes
  for select to authenticated using (
    -- ...but not the votes about themselves: the member being voted on is not shown a tally of who wants them gone.
    crew_removal_votes.target_id <> (select auth.uid())
    and exists (select 1 from public.crew_members m
            where m.crew_id = crew_removal_votes.crew_id and m.user_id = (select auth.uid()) and m.status = 'confirmed')
  );

-- ── vote ───────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.crew_vote_remove(p_crew uuid, p_target uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_crew public.crews%rowtype;
  v_votes int;
  v_eligible int;
  v_needed int;
begin
  if v_uid is null then
    raise exception 'sign in to vote' using errcode = '42501';
  end if;
  -- One vote at a time per crew: the count and the delete below must see the same votes.
  select * into v_crew from public.crews where id = p_crew for update;
  if not found then
    raise exception 'crew not found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.crew_members m
                 where m.crew_id = p_crew and m.user_id = v_uid and m.status = 'confirmed') then
    raise exception 'only someone in the crew can vote on who is in it' using errcode = '42501';
  end if;
  if p_target is null or p_target = v_uid then
    raise exception 'to leave the crew, use Leave crew' using errcode = '22023';
  end if;
  if p_target = v_crew.created_by then
    raise exception 'the organizer can''t be voted out — they can hand the crew over or leave' using errcode = '22023';
  end if;
  -- THE OWNER'S RULE, held here too: someone who has not said they are in is not voted on. The organizer
  -- withdraws an invite, and declines a request to join.
  if not exists (select 1 from public.crew_members m
                 where m.crew_id = p_crew and m.user_id = p_target and m.status = 'confirmed') then
    raise exception 'they haven''t said they''re in yet — withdraw the invite instead' using errcode = '22023';
  end if;

  insert into public.crew_removal_votes (crew_id, target_id, voter_id)
  values (p_crew, p_target, v_uid)
  on conflict do nothing;

  select count(*) into v_eligible from public.crew_members m
   where m.crew_id = p_crew and m.status = 'confirmed' and m.user_id <> p_target;
  select count(*) into v_votes from public.crew_removal_votes v
    join public.crew_members m on m.crew_id = v.crew_id and m.user_id = v.voter_id and m.status = 'confirmed'
   where v.crew_id = p_crew and v.target_id = p_target;
  v_needed := v_eligible / 2 + 1;

  if v_votes >= v_needed then
    -- The member row goes; the stale-vote trigger below clears their votes, both ways.
    delete from public.crew_members where crew_id = p_crew and user_id = p_target;
    return jsonb_build_object('removed', true, 'votes', v_votes, 'needed', v_needed);
  end if;
  return jsonb_build_object('removed', false, 'votes', v_votes, 'needed', v_needed);
end;
$$;
comment on function public.crew_vote_remove(uuid, uuid) is
  'A confirmed member agrees that another confirmed member (not the organizer) should leave the crew; at a majority of the confirmed members other than them, they are removed. Returns {removed, votes, needed} (0560).';
revoke all on function public.crew_vote_remove(uuid, uuid) from public, anon;
grant execute on function public.crew_vote_remove(uuid, uuid) to authenticated;

-- ── take a vote back ─────────────────────────────────────────────────────────────────────────────────
create or replace function public.crew_unvote_remove(p_crew uuid, p_target uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'sign in to change your vote' using errcode = '42501';
  end if;
  delete from public.crew_removal_votes
   where crew_id = p_crew and target_id = p_target and voter_id = auth.uid();
end;
$$;
comment on function public.crew_unvote_remove(uuid, uuid) is
  'Takes back the caller''s own vote to remove a crew member (0560).';
revoke all on function public.crew_unvote_remove(uuid, uuid) from public, anon;
grant execute on function public.crew_unvote_remove(uuid, uuid) to authenticated;

-- ── votes go with the member ─────────────────────────────────────────────────────────────────────────
create or replace function public.crew_removal_votes_drop_stale()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.status is distinct from 'confirmed' then return null; end if;
  if tg_op = 'UPDATE' and new.status = 'confirmed' then return null; end if;
  delete from public.crew_removal_votes
   where crew_id = old.crew_id and (target_id = old.user_id or voter_id = old.user_id);
  return null;
end;
$$;
revoke all on function public.crew_removal_votes_drop_stale() from public, anon, authenticated;
drop trigger if exists crew_removal_votes_drop_stale on public.crew_members;
create trigger crew_removal_votes_drop_stale after delete or update of status on public.crew_members
  for each row execute function public.crew_removal_votes_drop_stale();

-- ── the organizer deletes only a row that is not yet in ──────────────────────────────────────────────
drop policy if exists "self or organizer can remove membership" on public.crew_members;
drop policy if exists "self, or organizer for an unanswered invite or request" on public.crew_members;
create policy "self, or organizer for an unanswered invite or request" on public.crew_members
  for delete using (
    (select auth.uid()) = user_id
    or (status in ('invited', 'pending')
        and (select auth.uid()) = (select c.created_by from public.crews c where c.id = crew_members.crew_id))
  );

-- Realtime, so a vote reaches an open Crews tab (as 0448 did for the other crew tables).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'crew_removal_votes') then
    alter publication supabase_realtime add table public.crew_removal_votes;
  end if;
end $$;

commit;
