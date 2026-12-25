-- 0688 (photos, 2026-12-25): a photo you replace or take off a log, a group or a post leaves storage too.
--
-- The row stopped pointing at the old file and the file stayed in the public bucket, open to anyone still holding its
-- address. The app now removes it, and this function is what makes that safe: of the files the caller names, it
-- answers the ones NOTHING points at any more. It is a definer because the caller cannot see every row that might
-- (a group they left, a report's evidence).
--   * Only files under the caller's own {uid}/ prefix, which is also all storage lets them delete (0026).
--   * Only plain keys (what photoObjectPath makes): an escaped character would be spelled differently in the address,
--     read as unused, and take a photo in use with it.
--   * A file named in a report's evidence (user_reports.snapshot_media) is in use.
create or replace function public.my_unused_photos(p_keys text[])
returns setof text
language sql stable security definer set search_path = public, pg_temp as $$
  select k
    from (select distinct unnest(p_keys[1:100]) as k) named
   where auth.uid() is not null
     and k like auth.uid()::text || '/%'
     and k ~ '^[A-Za-z0-9/_.-]+$'
     and not exists (select 1 from profiles p where p.id = auth.uid()
                      and (strpos(coalesce(p.avatar, ''), k) > 0 or strpos(array_to_string(p.photos, ' '), k) > 0))
     and not exists (select 1 from climb_logs l where l.user_id = auth.uid() and strpos(coalesce(l.photos::text, ''), k) > 0)
     and not exists (select 1 from group_posts g where g.author = auth.uid() and strpos(g.photos::text, k) > 0)
     and not exists (select 1 from groups g where strpos(coalesce(g.avatar_url, ''), k) > 0 or strpos(coalesce(g.cover_url, ''), k) > 0)
     and not exists (select 1 from topos t where t.created_by = auth.uid() and t.storage_path = k)
     and not exists (select 1 from contributions c where c.contributor = auth.uid()::text and c.kind = 'photo' and strpos(coalesce(c.value::text, ''), k) > 0)
     and not exists (select 1 from messages m where m.sender_id = auth.uid() and m.image_url like 'https://%' and strpos(m.image_url, k) > 0)
     and not exists (select 1 from crews_messages m where m.user_id = auth.uid() and m.image_url like 'https://%' and strpos(m.image_url, k) > 0)
     and not exists (select 1 from user_reports r where strpos(coalesce(r.snapshot_media::text, ''), k) > 0);
$$;
revoke all on function public.my_unused_photos(text[]) from public, anon;
grant execute on function public.my_unused_photos(text[]) to authenticated;
comment on function public.my_unused_photos(text[]) is
  'Of the caller''s own photo files named, the ones no row points at any more, so the app may delete them (0688).';
