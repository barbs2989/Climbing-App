-- 0671: `alpine_grade` is the French alpine grade and `commitment` is the NCCS grade, each a value.
--
-- Owner note, 2026-12-23: do we have an alpine grade for the routes in our database? Two columns hold one.
-- 0006 made `alpine_grade` for the French scale (F, PD, AD, D, TD, ED), the overall grade used in the Alps;
-- `commitment` holds the North American one (NCCS, Grade I to VII). Research passes wrote the NCCS grade into
-- both. Of 504 rows with an `alpine_grade` (static snapshot, 2026-12-23), 168 held a French grade, 301 a Roman
-- numeral and 35 something else ("Class 2-3", "UIAA VII+", "D (Mazamas rating scale)", a sentence). So the grade
-- panel printed one fact twice ("Commitment III", "Alpine III"), and the 52 routes whose numeral was ONLY in
-- `alpine_grade` were missed by the Route finder's Commitment range, which reads `commitment` (0550).
--
-- 1. A mixed grade that only the misfiled text carried moves beside the ice grade, where the page reads it.
-- 2. A numeral in `alpine_grade` fills a blank `commitment`. A stored `commitment` is kept: where the two differ,
--    it is the one the page and the finder have been using.
-- 3. `alpine_grade` keeps French grades only. The rest repeats `grade`, `rock_grade` or `commitment`.
-- 4. `commitment` keeps its numeral; the eight rows holding a trip length instead ("2-4 day backpack") go blank.
-- 5. A CHECK on each, so no pass can mix them again.
--
-- Every statement is a no-op on an empty or already clean table.

update public.routes set ice_grade = v.ice
from (values
  ('wa_south_gully_south_spur', 'AI1-2', 'AI1-2 M2+'),
  ('wa_lane_peak_r1', 'WI2', 'WI2 M2'),
  ('wa_early_winter_couloir', 'AI2-AI3', 'AI2-AI3 M4+')
) as v(id, was, ice)
where routes.id = v.id and routes.ice_grade = v.was;

update public.routes
set commitment = regexp_replace(regexp_replace(btrim(alpine_grade), '^(alpine|grade)\s+', '', 'i'), '\s*[-–/]\s*', '-', 'g')
where nullif(btrim(commitment), '') is null
  and alpine_grade ~* '^\s*((alpine|grade)\s+)?(VII|VI|IV|V|III|II|I)[+-]?(\s*[-–/]\s*(VII|VI|IV|V|III|II|I)[+-]?)?\s*$';

update public.routes set alpine_grade = null
where alpine_grade is not null and alpine_grade !~ '^((F|PD|AD|D|TD|ED)[+-]?|ED[1-9])$';

update public.routes
set commitment = (regexp_match(commitment, '^\s*grade\s+((VII|VI|IV|V|III|II|I)\M[+-]?)', 'i'))[1]
where commitment ~* '^\s*grade\s+(VII|VI|IV|V|III|II|I)\M';

update public.routes set commitment = null
where commitment is not null
  and commitment !~ '^(VII|VI|IV|V|III|II|I)[+-]?([-/](VII|VI|IV|V|III|II|I)[+-]?)?$';

-- The research ledger follows the value: 12 rows had verified a Roman numeral as `alpine_grade`. Two had no
-- `commitment` entry beside it, so their evidence moves there; the other ten already did. An alpine_grade entry
-- for a column that is now blank would refuse every later French grade.
insert into public.route_field_evidence (route_id, field, value, method, level, evidence, expires_at, history, batch, set_at)
select e.route_id, 'commitment', to_jsonb(r.commitment), e.method, e.level, e.evidence, e.expires_at, e.history, e.batch, e.set_at
from public.route_field_evidence e join public.routes r on r.id = e.route_id
where e.field = 'alpine_grade' and r.alpine_grade is null and r.commitment is not null
  and regexp_replace(e.value #>> '{}', '^Grade\s+', '', 'i') = r.commitment
on conflict (route_id, field) do nothing;
delete from public.route_field_confidence c using public.route_field_evidence e, public.routes r
where e.field = 'alpine_grade' and e.route_id = c.route_id and r.id = e.route_id and r.alpine_grade is null
  and c.field = 'alpineGrade' and c.set_by is null;
delete from public.route_field_evidence e using public.routes r
where r.id = e.route_id and e.field = 'alpine_grade' and r.alpine_grade is null;

-- Seven stored grades that two independent published sources contradict (read 2026-12-23).
update public.routes set commitment = v.now
from (values
  ('co_russian_arete_2', 'III', 'IV'),
  ('co_southern_arete', 'IV', 'V'),
  ('me_06_all_winter_ice_routes_chimney_pond_other_sub_areas_chauvin_cole', 'II', 'III'),
  ('wa_buckner_mountain_north_face', 'II', 'III'),
  ('wa_early_morning_spire_southwest_face', 'III+', 'IV'),
  ('wa_mount_rainier_nisqually_icefall', 'III-IV', 'III'),
  ('wa_mount_rainier_sunset_ridge', 'IV+', 'IV')
) as v(id, was, now)
where routes.id = v.id and routes.commitment = v.was;

alter table public.routes drop constraint if exists routes_alpine_grade_is_french;
alter table public.routes add constraint routes_alpine_grade_is_french
  check (alpine_grade ~ '^((F|PD|AD|D|TD|ED)[+-]?|ED[1-9])$') not valid;
alter table public.routes validate constraint routes_alpine_grade_is_french;

alter table public.routes drop constraint if exists routes_commitment_is_nccs;
alter table public.routes add constraint routes_commitment_is_nccs
  check (commitment ~ '^(VII|VI|IV|V|III|II|I)[+-]?([-/](VII|VI|IV|V|III|II|I)[+-]?)?$') not valid;
alter table public.routes validate constraint routes_commitment_is_nccs;

comment on column public.routes.alpine_grade is
  'French alpine grade only: F, PD, AD, D, TD, ED, with + or - (0671). The I-VII grade goes in commitment.';
comment on column public.routes.commitment is
  'NCCS overall (commitment) grade, a Roman numeral I to VII or a range of two (0671). Read by commitment_num (0550).';
