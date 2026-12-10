-- 0656 — researched PAIRS WELL WITH (owner's note: "Can you research pairs well with for me for all
-- WA routes?").
--
-- PAIRS WELL WITH (0223) showed only what climbers suggested (contributions of kind 'pair') and the
-- climbs they logged the same day, so on nearly every alpine page it was empty. This table holds the
-- researched half: two catalog climbs that parties combine on one trip (a second peak off the same
-- high camp, a neighbouring summit on the same day), with one or two sentences saying what they
-- share. A row renders on BOTH climbs' pages.
--
-- It is its own table, not more 'pair' contributions, because a contribution is counted as a
-- climber's suggestion ("Suggested by 1 climber") and earns contribution points; a researched
-- pairing is neither. The section prints these cards with their note and no attribution.
--
--   route_a, route_b  the two climbs, stored with route_a < route_b so a pair has one row.
--                     Deleting either climb removes the pairing with it.
--   note              why they pair, in our own words (research-data/pairs-well-with/).
--
-- Written by the service key only (scripts/oneoff/pairs-well-with/apply.mjs); public read.

create table if not exists public.route_pairs (
  route_a text not null references public.routes(id) on delete cascade,
  route_b text not null references public.routes(id) on delete cascade,
  note text not null check (char_length(note) between 20 and 280),
  checked_at date not null default current_date,
  created_at timestamptz not null default now(),
  primary key (route_a, route_b),
  constraint route_pairs_ordered check (route_a < route_b)
);
create index if not exists route_pairs_route_b_idx on public.route_pairs (route_b);

alter table public.route_pairs enable row level security;
drop policy if exists route_pairs_read on public.route_pairs;
create policy route_pairs_read on public.route_pairs for select to anon, authenticated using (true);
-- No write policy: only the service key writes. Take the default write privileges away too, so a
-- future permissive policy cannot open the table by accident.
revoke insert, update, delete, truncate, references, trigger on public.route_pairs from anon, authenticated;
grant select on public.route_pairs to anon, authenticated;
