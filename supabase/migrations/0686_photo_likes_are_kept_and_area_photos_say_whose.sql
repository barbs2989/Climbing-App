-- 0686 (photos audit, 2026-12-25): two things the photo viewers said or left out.
--
--   1. LIKE ON A PHOTO WAS NEVER STORED. The route photo viewer drew Like, "Liked" and a count from React state
--      alone: nobody else saw it, and it was gone once the climber left the page. A like is now a row, one per
--      climber per photo, as a comment's like is (0564). A photo has no single table behind it (a trip report's
--      photo is a url inside climb_logs.photos, a Photos-tab one is a contributions row), so it is named the way
--      its comment thread already is: the climb and the photo's address.
--      WHO liked is nobody's business but theirs (0685's rule for votes): the rows are readable by their owner
--      alone, and photo_likes_for() answers counts. It answers ONLY for the addresses it is asked about, and never
--      lists any, so it cannot reveal a photo inside a report the caller may not read.
--   2. AN AREA PHOTO COULD NOT BE TAKEN DOWN OR REPORTED. A photo added on a crag or peak page (0411) shows on no
--      route page, and the area viewer had no control at all, so a climber could never remove their own. The viewer
--      needs to know which photos are the caller's: area_photos() now says `mine`. Never whose the others are.

begin;

create table if not exists public.photo_likes (
  route_id text not null references public.routes(id) on delete cascade,
  photo_url text not null check (photo_url like 'https://%' and length(photo_url) <= 1000),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (route_id, photo_url, user_id)
);
create index if not exists photo_likes_user_idx on public.photo_likes (user_id);

alter table public.photo_likes enable row level security;

drop policy if exists "photo likes read own" on public.photo_likes;
create policy "photo likes read own" on public.photo_likes for select
  using ((select auth.uid()) = user_id);

drop policy if exists "photo likes insert own" on public.photo_likes;
create policy "photo likes insert own" on public.photo_likes for insert
  with check ((select auth.uid()) = user_id);

-- A suspended or banned account cannot add one (0264).
drop policy if exists "restricted accounts cannot post" on public.photo_likes;
create policy "restricted accounts cannot post" on public.photo_likes as restrictive for insert
  with check (is_active_user((select auth.uid())));

-- Unliking is deleting your own row. No UPDATE policy: a like has nothing to change.
drop policy if exists "photo likes delete own" on public.photo_likes;
create policy "photo likes delete own" on public.photo_likes for delete
  using ((select auth.uid()) = user_id);

revoke all on public.photo_likes from anon, authenticated;
grant select, insert, delete on public.photo_likes to authenticated;

create or replace function public.photo_likes_for(p_route text, p_urls text[])
returns table (photo_url text, likes integer, mine boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select l.photo_url, count(*)::integer, coalesce(bool_or(l.user_id = auth.uid()), false)
    from photo_likes l
   where l.route_id = p_route and l.photo_url = any (p_urls[1:300])
   group by l.photo_url;
$$;
revoke all on function public.photo_likes_for(text, text[]) from public;
grant execute on function public.photo_likes_for(text, text[]) to anon, authenticated;
comment on function public.photo_likes_for(text, text[]) is
  'Like counts for the photos of one climb the caller already holds the addresses of, and whether the caller liked each. Never who, and never an address it was not given (0686).';

-- 0554's function verbatim, with `mine` added to both arms of the union.
create or replace function public.area_photos(p_area_id text, p_limit integer default 40)
returns jsonb
language sql
stable
set search_path = public
as $$
  with here as (select path from areas where id = p_area_id),
  ok as (select area_takes_photos(p_area_id) as place),
  pics as (
    select t.id::text as id, t.storage_path, null::text as url, t.alt, nullif(btrim(coalesce(t.caption, '')), '') as caption,
           t.route_id, r.name as route_name, t.area_id, a.name as area_name, t.created_at,
           coalesce(t.created_by = auth.uid(), false) as mine
      from topos t
      join areas a on a.id = t.area_id
      left join routes r on r.id = t.route_id
     where (select place from ok) and a.path <@ (select path from here)
       and (t.route_id is not null or t.area_photo)
    union all
    select c.id::text, null, c.value ->> 'url', nullif(c.value ->> 'alt', ''), nullif(btrim(coalesce(c.value ->> 'caption', '')), ''),
           c.route_id, r.name, r.area_id, a.name, c.created_at,
           coalesce(c.contributor = auth.uid()::text, false)
      from contributions c
      join routes r on r.id = c.route_id
      join areas a on a.id = r.area_id
     where (select place from ok) and c.kind = 'photo' and jsonb_typeof(c.value) = 'object'
       and coalesce(c.value ->> 'url', '') like 'https://%'
       and a.path <@ (select path from here)
  )
  select jsonb_build_object(
    'place', coalesce((select place from ok), false),
    'photos', coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at desc)
                          from (select * from pics order by created_at desc limit least(greatest(p_limit, 1), 100)) p), '[]'::jsonb))
$$;
grant execute on function public.area_photos(text, integer) to anon, authenticated;

commit;
